"use server";

import * as XLSX from "xlsx";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  canActOnInvoice,
  clearSessionCookie,
  hashPassword,
  requireUser,
  setSessionCookie,
  verifyPassword,
  type SessionUser,
} from "@/lib/auth";
import {
  CLAIM_CODES,
  DEPARTMENTS,
  detectTicketResto,
  WAIVER_ALLOWED_DEPTS,
  WAIVER_REASONS,
  type DeptKey,
} from "@/lib/constants";

type Result<T = undefined> = T extends undefined
  ? { ok: true; message?: string } | { ok: false; error: string }
  : { ok: true; message?: string; data: T } | { ok: false; error: string };

type Tx = Prisma.TransactionClient;
const refresh = () => { revalidatePath("/", "layout"); };
const fail = (e: unknown): { ok: false; error: string } => ({
  ok: false,
  error: e instanceof Error ? e.message : String(e),
});
const dec = (n: number) => new Prisma.Decimal(Number(n).toFixed(3));

async function logAudit(
  tx: Tx,
  user: SessionUser,
  invoiceNumber: string,
  action: string,
  opts?: { fromDept?: string | null; toDept?: string | null; fromStatus?: string | null; toStatus?: string | null; details?: string }
) {
  await tx.auditLog.create({
    data: {
      invoiceNumber,
      action,
      fromDept: opts?.fromDept ?? null,
      toDept: opts?.toDept ?? null,
      fromStatus: opts?.fromStatus ?? null,
      toStatus: opts?.toStatus ?? null,
      details: opts?.details ?? null,
      userName: user.fullName,
      userDept: user.department,
    },
  });
}

/* ============================================================================
 * 1. AUTHENTICATION (Username + Password per Department)
 * ========================================================================== */
export async function loginAction(
  _prev: { error?: string } | null,
  formData: FormData
): Promise<{ error?: string }> {
  const username = String(formData.get("username") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  if (!username || !password) return { error: "Veuillez saisir votre identifiant et mot de passe." };

  const user = await prisma.user.findUnique({ where: { username } });
  if (!user || !user.active || !verifyPassword(password, user.passwordHash)) {
    return { error: "Identifiant ou mot de passe incorrect." };
  }

  const dept = user.department as DeptKey;
  await setSessionCookie({
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    department: dept,
  });
  redirect(DEPARTMENTS[dept].home);
}

export async function logoutAction() {
  await clearSessionCookie();
  redirect("/login");
}

/* ============================================================================
 * 2. SAGE X3 14-COLUMN IMPORT & 5-PRIORITY SMART ROUTING ENGINE
 * ========================================================================== */
const norm = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

const COLS: Record<string, string[]> = {
  number: ["numfacture", "nfacture", "numerofacture", "facture"],
  date: ["datefacture", "datepiece", "date"],
  clientCode: ["codeclient", "codetiers", "tiers"],
  clientName: ["nomclient", "raisonsociale", "client"],
  driverCode: ["codechauffeur", "codelivreur"],
  driverName: ["nomchauffeur", "chauffeur", "livreur"],
  amount: ["montantttc", "ttc", "montant"],
  paymentMode: ["modereglementprevu", "modereglement", "modepaiement", "modedepaiement"],
  dueDate: ["dateecheance", "echeance"],
  physicalReturnStatus: ["statutretourphysique", "retourphysique", "statutretour"],
  decharge: ["decharge"],
  reception: ["reception", "brv"],
  reclamation: ["reclamation", "codereclamation"],
  remark: ["remarque", "note", "commentaire", "observation"],
};

function parseNum(v: unknown): number {
  if (typeof v === "number") return v;
  const s = String(v ?? "").replace(/[\s\u00a0\u202f]/g, "").replace(/TND/i, "");
  if (!s) return NaN;
  if (s.includes(",") && s.includes(".")) {
    return s.lastIndexOf(",") > s.lastIndexOf(".")
      ? Number(s.replace(/\./g, "").replace(",", "."))
      : Number(s.replace(/,/g, ""));
  }
  return Number(s.includes(",") ? s.replace(",", ".") : s);
}

function parseDate(v: unknown): Date | null {
  if (v instanceof Date && !isNaN(+v)) return v;
  if (typeof v === "number") return new Date(Math.round((v - 25569) * 864e5));
  const s = String(v ?? "").trim();
  if (!s) return null;
  const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3], 12);
  const fr = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (fr) return new Date(+(fr[3].length === 2 ? "20" + fr[3] : fr[3]), +fr[2] - 1, +fr[1], 12);
  const d = new Date(s);
  return isNaN(+d) ? null : d;
}

const isYes = (v: unknown) => ["OUI", "YES", "1", "TRUE", "X", "OK"].includes(String(v ?? "").trim().toUpperCase());

export type ImportSummary = {
  totalRows: number;
  created: number;
  updated: number;
  routedClaims: number;
  routedTicketResto: number;
  routedNonRecu: number;
  routedGms: number;
  routedMisc: number;
  errors: number;
};

export async function importSageX3V3(formData: FormData): Promise<{ ok: boolean; error?: string; report?: ImportSummary }> {
  try {
    const user = await requireUser();
    if (!["DISPATCH", "CONTROLLING"].includes(user.department)) {
      throw new Error("L'import Sage X3 est réservé aux départements Dispatch & Controlling.");
    }
    const file = formData.get("file") as File | null;
    if (!file || !file.size) throw new Error("Aucun fichier reçu.");

    const buf = Buffer.from(await file.arrayBuffer());
    const wb = XLSX.read(buf, { type: "buffer", cellDates: true, raw: true, codepage: 65001 });
    const sheetName = wb.SheetNames.find((n) => norm(n).includes("export")) ?? wb.SheetNames[0];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheetName], { defval: "", raw: true });
    if (!rows.length) throw new Error("Le fichier est vide.");

    const headers = Object.keys(rows[0]);
    const map: Record<string, string> = {};
    for (const [field, aliases] of Object.entries(COLS)) {
      for (const a of aliases) {
        const h = headers.find((x) => norm(x) === a) ?? headers.find((x) => norm(x).startsWith(a));
        if (h && !Object.values(map).includes(h)) { map[field] = h; break; }
      }
    }
    if (!map.number) throw new Error("Colonne obligatoire « NUM_FACTURE » introuvable.");
    if (!map.amount) throw new Error("Colonne obligatoire « MONTANT_TTC » introuvable.");

    const gmsList = await prisma.gmsCustomer.findMany();
    const gmsCodes = new Set(gmsList.map((g) => g.code.trim().toUpperCase()));
    const gmsNames = new Set(gmsList.map((g) => g.name.trim().toUpperCase()));

    let created = 0, updated = 0, routedClaims = 0, routedTicketResto = 0, routedNonRecu = 0, routedGms = 0, routedMisc = 0, errors = 0;

    await prisma.$transaction(async (tx) => {
      const now = new Date();
      for (const r of rows) {
        const number = String(r[map.number] ?? "").trim();
        if (!number) continue;
        const amount = parseNum(r[map.amount]);
        if (!Number.isFinite(amount)) { errors++; continue; }

        const date = (map.date ? parseDate(r[map.date]) : null) ?? now;
        const dueDate = map.dueDate ? parseDate(r[map.dueDate]) : null;
        const clientCode = String(map.clientCode ? r[map.clientCode] : "").trim().toUpperCase();
        const clientName = String(map.clientName ? r[map.clientName] : "").trim();
        const driverCode = String(map.driverCode ? r[map.driverCode] : "").trim();
        const driverName = String(map.driverName ? r[map.driverName] : "").trim();
        const paymentMode = String(map.paymentMode ? r[map.paymentMode] : "").trim().toUpperCase();
        const rawPhys = String(map.physicalReturnStatus ? r[map.physicalReturnStatus] : "RECU").trim().toUpperCase();
        const physicalReturnStatus = rawPhys.includes("NON") ? "NON_RECU" : "RECU";
        const dechargeChecked = map.decharge ? isYes(r[map.decharge]) : false;
        const receptionChecked = map.reception ? isYes(r[map.reception]) : false;
        const claimCodeRaw = String(map.reclamation ? r[map.reclamation] : "").trim().toUpperCase();
        const claimDef = claimCodeRaw in CLAIM_CODES ? CLAIM_CODES[claimCodeRaw] : null;
        const remark = String(map.remark ? r[map.remark] : "").trim();

        const isGms = gmsCodes.has(clientCode) || gmsNames.has(clientName.toUpperCase());
        const customerType = isGms ? "GMS" : "MISC";
        const isTicketResto = detectTicketResto(remark);

        // Rule 0 — Anti-Duplicate: if NUM_FACTURE already exists, ONLY update modified fields, preserve history
        const existing = await tx.invoice.findUnique({ where: { number } });
        if (existing) {
          const changes: string[] = [];
          const patch: Prisma.InvoiceUpdateInput = {};
          if (Math.abs(Number(existing.amount) - amount) > 0.0005) { patch.amount = dec(amount); changes.push(`Montant ${Number(existing.amount).toFixed(3)}→${amount.toFixed(3)}`); }
          if (remark && remark !== existing.remark) { patch.remark = remark; changes.push("Remarque MAJ"); }
          if (driverName && driverName !== existing.driverName) { patch.driverName = driverName; patch.driverCode = driverCode; changes.push(`Chauffeur→${driverName}`); }
          if (paymentMode && paymentMode !== existing.paymentMode) { patch.paymentMode = paymentMode; changes.push(`Mode→${paymentMode}`); }
          if (existing.status !== "PAID_SETTLED") {
            if (isTicketResto && !existing.isTicketResto) { patch.isTicketResto = true; changes.push("Tag Ticket Resto (TR)"); }
            if (claimDef && !existing.claimCode) {
              patch.claimCode = claimDef.code;
              patch.claimLabel = claimDef.label;
              patch.department = "CLAIMS";
              patch.status = "CLAIM_OPEN";
              patch.deptEnteredAt = now;
              changes.push(`Réclamation ${claimDef.code} → Service Réclamations`);
            }
          }
          if (changes.length > 0) {
            await tx.invoice.update({ where: { number }, data: patch });
            await logAudit(tx, user, number, "IMPORT_UPDATE", { details: `${file.name} · ${changes.join(" | ")}` });
          }
          updated++;
          continue;
        }

        // 5-Priority Smart Routing Algorithm
        let department: DeptKey;
        let status: string;
        let driverAlert = false;
        let routeReason: string;

        if (claimDef) {
          // Priority 1 — Sage X3 Claim (CA, DP, M, RT, RV)
          department = "CLAIMS";
          status = "CLAIM_OPEN";
          routedClaims++;
          routeReason = `Priorité 1 · Réclamation Sage X3 (${claimDef.code} - ${claimDef.label})`;
        } else if (isTicketResto) {
          // Priority 2 — Ticket Resto (TR, MN, TK, TIKE RESTO, TICKET RESTO) -> Suivi Classement (Ticket Resto)
          department = "FILING";
          status = "FILING_CHECK";
          routedTicketResto++;
          routeReason = "Priorité 2 · Détection Ticket Resto (TR) → Suivi Ticket Resto (Attente passation)";
        } else if (physicalReturnStatus === "NON_RECU") {
          // Priority 3 — Unreturned Physical Invoice (NON_RECU)
          department = "COLLECTION";
          status = "COLLECTION_FOLLOWUP";
          driverAlert = true;
          routedNonRecu++;
          routeReason = `Priorité 3 · Facture NON_RECU → Alerte Chauffeur (${driverName || driverCode})`;
        } else if (isGms) {
          // Priority 4 — GMS Customers → Filing Follow-up with DECHARGE & RECEPTION pre-checked
          department = "FILING";
          status = "FILING_CHECK";
          routedGms++;
          routeReason = `Priorité 4 · Client GMS → Suivi Classement (Décharge: ${dechargeChecked ? "OUI" : "NON"}, Réception: ${receptionChecked ? "OUI" : "NON"})`;
        } else {
          // Priority 5 — Miscellaneous Customers → Collection (Direct link to Cashier)
          department = "COLLECTION";
          status = "COLLECTION_FOLLOWUP";
          routedMisc++;
          routeReason = "Priorité 5 · Client Divers → Service Recouvrement (Lien direct Caisse)";
        }

        await tx.invoice.create({
          data: {
            number, date, dueDate, clientCode, clientName, driverCode, driverName,
            amount: dec(amount), paymentMode, physicalReturnStatus, dechargeChecked, receptionChecked, remark,
            customerType, isTicketResto, driverAlert, department, status, deptEnteredAt: now,
            claimCode: claimDef?.code ?? null,
            claimLabel: claimDef?.label ?? null,
            ...(isTicketResto && !claimDef
              ? {
                  tkHandoverStatus: "PENDING",
                  tkReliquat: dec(amount),
                  tkDiscountRate: new Prisma.Decimal("12.00"),
                }
              : {}),
          },
        });
        await logAudit(tx, user, number, "IMPORT_SAGE_X3", {
          fromDept: "DISPATCH",
          toDept: department,
          toStatus: status,
          details: `${file.name} · ${routeReason}`,
        });
        created++;
      }

      await tx.importReport.create({
        data: {
          fileName: file.name, userName: user.fullName,
          totalRows: rows.length, created, updated,
          routedClaims, routedTicketResto, routedNonRecu, routedGms, routedMisc, errors,
        },
      });
    }, { timeout: 120_000, maxWait: 20_000 });

    refresh();
    return {
      ok: true,
      report: { totalRows: rows.length, created, updated, routedClaims, routedTicketResto, routedNonRecu, routedGms, routedMisc, errors },
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/* ============================================================================
 * 3. STEP 1: DISPATCH & FLOW CONTROL — Manual Bulk Dispatch
 * ========================================================================== */
export async function manualDispatchInvoices(numbers: string[], targetDept: DeptKey, note?: string): Promise<Result> {
  try {
    const user = await requireUser();
    if (!["DISPATCH", "CONTROLLING"].includes(user.department)) {
      throw new Error("Action réservée à Dispatch & Controlling.");
    }
    if (!numbers.length) throw new Error("Aucune facture sélectionnée.");

    const statusByDept: Record<string, string> = {
      DISPATCH: "IMPORTED",
      FILING: "FILING_CHECK",
      COLLECTION: "COLLECTION_FOLLOWUP",
      CLAIMS: "CLAIM_OPEN",
      PROCESSING: "PROCESSING_AUDIT",
      PAYMENT_PREP: "CONSOLIDATED",
      POSTING: "POSTING_PENDING",
    };
    const nextStatus = statusByDept[targetDept] ?? "IMPORTED";

    await prisma.$transaction(async (tx) => {
      const now = new Date();
      for (const n of numbers) {
        const inv = await tx.invoice.findUnique({ where: { number: n } });
        if (!inv) continue;
        const isTk = inv.isTicketResto || detectTicketResto(inv.remark);
        await tx.invoice.update({
          where: { number: n },
          data: {
            department: targetDept,
            status: nextStatus,
            deptEnteredAt: now,
            ...(targetDept === "FILING"
              ? {
                  filingArchivedToCollection: false,
                  ...(isTk
                    ? {
                        isTicketResto: true,
                        tkHandoverStatus: inv.tkHandoverStatus === "ACCEPTED" ? "ACCEPTED" : "PENDING",
                        tkReliquat: inv.tkReliquat ?? inv.amount,
                        tkArchived: false,
                      }
                    : {}),
                }
              : {}),
          },
        });
        await logAudit(tx, user, n, "DISPATCH_MANUAL", {
          fromDept: inv.department,
          toDept: targetDept,
          fromStatus: inv.status,
          toStatus: nextStatus,
          details: note?.trim() || `Dispatch manuel vers ${DEPARTMENTS[targetDept].short}`,
        });
      }
    });
    refresh();
    return { ok: true, message: `${numbers.length} facture(s) transférée(s) → ${DEPARTMENTS[targetDept].short}` };
  } catch (e) { return fail(e); }
}

/* ============================================================================
 * 4. STEP 2: FILING FOLLOW-UP (GMS Only — 2 Checkboxes + Archive + Routing)
 * ========================================================================== */
export async function updateFilingCheckboxes(
  number: string,
  dechargeChecked: boolean,
  receptionChecked: boolean
): Promise<Result> {
  try {
    const user = await requireUser();
    const inv = await prisma.invoice.findUnique({ where: { number } });
    if (!inv) throw new Error("Facture introuvable.");
    if (!canActOnInvoice(user, inv.department)) throw new Error("Accès refusé à ce département.");

    await prisma.$transaction(async (tx) => {
      await tx.invoice.update({
        where: { number },
        data: { dechargeChecked, receptionChecked },
      });
      await logAudit(tx, user, number, "FILING_CHECKBOX", {
        fromDept: inv.department,
        toDept: inv.department,
        details: `Décharge (cachet): ${dechargeChecked ? "OUI" : "NON"} · Réception (BRV): ${receptionChecked ? "OUI" : "NON"}`,
      });
    });
    refresh();
    return { ok: true, message: "Cases Décharge / Réception mises à jour." };
  } catch (e) { return fail(e); }
}

export async function filingAction(number: string, action: "TO_PROCESSING" | "TO_COLLECTION" | "ARCHIVE_HOLD", note?: string): Promise<Result> {
  if (action === "TO_PROCESSING") {
    return filingTransferToProcessing([number], note);
  }
  try {
    const user = await requireUser();
    const inv = await prisma.invoice.findUnique({ where: { number } });
    if (!inv) throw new Error("Facture introuvable.");
    if (!canActOnInvoice(user, inv.department)) throw new Error("Accès refusé à ce département.");

    await prisma.$transaction(async (tx) => {
      const now = new Date();
      if (action === "TO_COLLECTION") {
        await tx.invoice.update({
          where: { number },
          data: {
            department: "COLLECTION",
            status: "COLLECTION_FOLLOWUP",
            driverAlert: true,
            deptEnteredAt: now,
            filingArchivedToCollection: true,
            filingArchivedToCollectionAt: now,
          },
        });
        await logAudit(tx, user, number, "FILING_TO_COLLECTION", {
          fromDept: "FILING", toDept: "COLLECTION", fromStatus: inv.status, toStatus: "COLLECTION_FOLLOWUP",
          details: note || `Case non cochée (Décharge: ${inv.dechargeChecked ? "OUI" : "NON"}, BRV: ${inv.receptionChecked ? "OUI" : "NON"}) → Recouvrement (Archivée dans Incomplets)`,
        });
      } else {
        await tx.invoice.update({
          where: { number },
          data: { status: "ARCHIVED_HOLD" },
        });
        await logAudit(tx, user, number, "FILING_ARCHIVE", {
          fromDept: "FILING", toDept: "FILING", fromStatus: inv.status, toStatus: "ARCHIVED_HOLD",
          details: note || "Dossier incomplet archivé en attente",
        });
      }
    });
    refresh();
    return {
      ok: true,
      message: action === "TO_COLLECTION" ? "Facture transférée au Recouvrement et archivée dans Incomplets." : "Dossier archivé en attente.",
    };
  } catch (e) { return fail(e); }
}

/** Dual Action V3.1 : Transfert groupé (ou unitaire) vers Service Traitement + copie lecture seule dans Archive GMS */
export async function filingTransferToProcessing(numbers: string[], note?: string): Promise<Result> {
  try {
    const user = await requireUser();
    if (!["FILING", "CONTROLLING"].includes(user.department)) {
      throw new Error("Action réservée au Suivi Classement ou Controlling.");
    }
    const unique = [...new Set(numbers.map((n) => n.trim()).filter(Boolean))];
    if (!unique.length) throw new Error("Aucune facture sélectionnée.");

    await prisma.$transaction(async (tx) => {
      const now = new Date();
      for (const number of unique) {
        const inv = await tx.invoice.findUnique({ where: { number } });
        if (!inv) throw new Error(`Facture ${number} introuvable.`);
        if (!canActOnInvoice(user, inv.department)) throw new Error(`Accès refusé pour ${number}.`);
        if (!inv.dechargeChecked || !inv.receptionChecked) {
          if (!(inv.waiverStatus === "APPROVED" && inv.waiverReason === "NO_STAMP_AUTH")) {
            throw new Error(`${number} : les 2 cases (Décharge + Réception BRV) doivent être cochées avant transfert.`);
          }
        }
        const atts = await tx.attachment.findMany({
          where: { invoiceNumber: number },
          select: { id: true, fileName: true, mimeType: true, sizeBytes: true, category: true },
          orderBy: { createdAt: "desc" },
        });
        await tx.invoice.update({
          where: { number },
          data: {
            department: "PROCESSING",
            status: "PROCESSING_AUDIT",
            deptEnteredAt: now,
            filingArchivedToCollection: false,
          },
        });
        await tx.filingGmsArchive.create({
          data: {
            invoiceNumber: inv.number,
            date: inv.date,
            dueDate: inv.dueDate,
            clientCode: inv.clientCode,
            clientName: inv.clientName,
            driverCode: inv.driverCode,
            driverName: inv.driverName,
            amount: inv.amount,
            paymentMode: inv.paymentMode,
            dechargeChecked: inv.dechargeChecked,
            receptionChecked: inv.receptionChecked,
            remark: inv.remark,
            status: "Transférée Traitement",
            transferredAt: now,
            transferredBy: user.fullName,
            transferredByUser: user.username,
            attachmentCount: atts.length,
            attachmentsJson: JSON.stringify(atts),
          },
        });
        await logAudit(tx, user, number, "FILING_BATCH_TRANSFER", {
          fromDept: "FILING",
          toDept: "PROCESSING",
          fromStatus: inv.status,
          toStatus: "PROCESSING_AUDIT",
          details: note || `Regroupement (${unique.length} facture(s)) → Service Traitement`,
        });
        await logAudit(tx, user, number, "ARCHIVE_GMS_COPY", {
          fromDept: "FILING",
          toDept: "ARCHIVE_GMS",
          details: `Copie lecture seule enregistrée dans Archive GMS (${atts.length} pièce(s) jointe(s))`,
        });
      }
    });
    refresh();
    return {
      ok: true,
      message: `${unique.length} facture(s) transférée(s) vers Service Traitement et copiée(s) dans Archive GMS.`,
    };
  } catch (e) { return fail(e); }
}

/** V3.1 : Enregistrement de la Remarque / Note interne persistante */
export async function saveInvoiceRemark(number: string, remark: string): Promise<Result> {
  try {
    const user = await requireUser();
    const inv = await prisma.invoice.findUnique({ where: { number } });
    if (!inv) throw new Error("Facture introuvable.");
    if (!canActOnInvoice(user, inv.department) && user.department !== "CONTROLLING") {
      throw new Error("Accès refusé à cette facture.");
    }
    const clean = remark.trim();
    await prisma.$transaction(async (tx) => {
      await tx.invoice.update({
        where: { number },
        data: { remark: clean },
      });
      await logAudit(tx, user, number, "REMARK_UPDATE", {
        fromDept: inv.department,
        toDept: inv.department,
        details: clean ? `Note : « ${clean} »` : "Note effacée",
      });
    });
    refresh();
    return { ok: true, message: "Remarque / Note enregistrée." };
  } catch (e) { return fail(e); }
}

/* ============================================================================
 * 4b. V3.1 SUIVI TICKET RESTO (Passation, Remise 12%, DIFF. TK & Archivage)
 * ========================================================================== */
const round3 = (n: number) => Math.round(n * 1000) / 1000;

export async function acceptTicketRestoHandover(number: string): Promise<Result> {
  try {
    const user = await requireUser();
    if (!["FILING", "CONTROLLING"].includes(user.department)) {
      throw new Error("Action réservée au Suivi Classement ou Controlling.");
    }
    const inv = await prisma.invoice.findUnique({ where: { number } });
    if (!inv) throw new Error("Facture introuvable.");
    if (!inv.isTicketResto) throw new Error("Cette facture n'est pas marquée Ticket Resto.");

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.invoice.update({
        where: { number },
        data: {
          tkHandoverStatus: "ACCEPTED",
          tkHandoverAcceptedAt: now,
          tkHandoverAcceptedBy: user.fullName,
          tkReliquat: inv.tkReliquat ?? inv.amount,
          tkDiscountRate: inv.tkDiscountRate ?? new Prisma.Decimal("12.00"),
        },
      });
      await logAudit(tx, user, number, "TK_HANDOVER_ACCEPT", {
        fromDept: "DISPATCH",
        toDept: "FILING",
        details: `Passation Ticket Resto acceptée par ${user.fullName} (@${user.username})`,
      });
    });
    refresh();
    return { ok: true, message: `Passation de ${number} acceptée. Les champs Ticket Resto sont déverrouillés.` };
  } catch (e) { return fail(e); }
}

export async function saveTicketRestoCalculation(
  number: string,
  input: { reliquat: number; grossAmount: number; discountRate?: number }
): Promise<Result> {
  try {
    const user = await requireUser();
    if (!["FILING", "CONTROLLING"].includes(user.department)) {
      throw new Error("Action réservée au Suivi Classement ou Controlling.");
    }
    const inv = await prisma.invoice.findUnique({ where: { number } });
    if (!inv) throw new Error("Facture introuvable.");
    if (inv.tkHandoverStatus !== "ACCEPTED") {
      throw new Error("Veuillez d'abord accepter la passation pour déverrouiller les montants Ticket Resto.");
    }
    const reliquat = Number(input.reliquat);
    const gross = Number(input.grossAmount);
    const rate = input.discountRate != null && Number.isFinite(Number(input.discountRate)) ? Number(input.discountRate) : 12;
    if (!Number.isFinite(reliquat) || reliquat < 0) throw new Error("Reliquat invalide.");
    if (!Number.isFinite(gross) || gross < 0) throw new Error("Montant TK Brut invalide.");
    if (rate < 0 || rate > 100) throw new Error("Taux de remise invalide (0–100%).");

    const discountAmount = round3((gross * rate) / 100);
    const netAmount = round3(gross - discountAmount);
    const diffAmount = round3(netAmount - reliquat);

    await prisma.$transaction(async (tx) => {
      await tx.invoice.update({
        where: { number },
        data: {
          tkReliquat: dec(reliquat),
          tkGrossAmount: dec(gross),
          tkDiscountRate: new Prisma.Decimal(rate.toFixed(2)),
          tkDiscountAmount: dec(discountAmount),
          tkNetAmount: dec(netAmount),
          tkDiffAmount: dec(diffAmount),
        },
      });
      await logAudit(tx, user, number, "TK_UPDATE", {
        fromDept: "FILING",
        toDept: "FILING",
        details: `Reliquat: ${reliquat.toFixed(3)} · TK Brut: ${gross.toFixed(3)} · Remise ${rate}%: ${discountAmount.toFixed(3)} · TK Net: ${netAmount.toFixed(3)} · DIFF. TK: ${diffAmount > 0 ? "+" : ""}${diffAmount.toFixed(3)} TND`,
      });
    });
    refresh();
    return { ok: true, message: `Calcul Ticket Resto enregistré (DIFF. TK : ${diffAmount > 0 ? "+" : ""}${diffAmount.toFixed(3)} TND).` };
  } catch (e) { return fail(e); }
}

export async function ticketRestoRouteNext(
  number: string,
  input?: { reliquat: number; grossAmount: number; discountRate?: number }
): Promise<Result> {
  try {
    const user = await requireUser();
    if (!["FILING", "CONTROLLING"].includes(user.department)) {
      throw new Error("Action réservée au Suivi Classement ou Controlling.");
    }
    const inv = await prisma.invoice.findUnique({ where: { number } });
    if (!inv) throw new Error("Facture introuvable.");
    if (inv.tkHandoverStatus !== "ACCEPTED") {
      throw new Error("Veuillez d'abord accepter la passation.");
    }

    const reliquat = input ? Number(input.reliquat) : Number(inv.tkReliquat ?? inv.amount);
    const gross = input ? Number(input.grossAmount) : Number(inv.tkGrossAmount ?? 0);
    const rate = input?.discountRate != null ? Number(input.discountRate) : Number(inv.tkDiscountRate ?? 12);
    const discountAmount = round3((gross * rate) / 100);
    const netAmount = round3(gross - discountAmount);
    const diffAmount = round3(netAmount - reliquat);

    if (diffAmount >= 0) {
      throw new Error("Le transfert automatique vers le service suivant s'applique lorsque DIFF. TK < 0,000 TND.");
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.invoice.update({
        where: { number },
        data: {
          tkReliquat: dec(reliquat),
          tkGrossAmount: dec(gross),
          tkDiscountRate: new Prisma.Decimal(rate.toFixed(2)),
          tkDiscountAmount: dec(discountAmount),
          tkNetAmount: dec(netAmount),
          tkDiffAmount: dec(diffAmount),
          department: "COLLECTION",
          status: "COLLECTION_FOLLOWUP",
          deptEnteredAt: now,
        },
      });
      await logAudit(tx, user, number, "TK_TRANSFER_NEXT", {
        fromDept: "FILING",
        toDept: "COLLECTION",
        fromStatus: inv.status,
        toStatus: "COLLECTION_FOLLOWUP",
        details: `DIFF. TK négatif (${diffAmount.toFixed(3)} TND) · TK Net ${netAmount.toFixed(3)} / Reliquat ${reliquat.toFixed(3)} → Service Recouvrement`,
      });
    });
    refresh();
    return { ok: true, message: `Facture ${number} transférée au service suivant (DIFF. TK : ${diffAmount.toFixed(3)} TND).` };
  } catch (e) { return fail(e); }
}

export async function archiveTicketResto(
  number: string,
  input?: { reliquat: number; grossAmount: number; discountRate?: number }
): Promise<Result> {
  try {
    const user = await requireUser();
    if (!["FILING", "CONTROLLING"].includes(user.department)) {
      throw new Error("Action réservée au Suivi Classement ou Controlling.");
    }
    const inv = await prisma.invoice.findUnique({ where: { number } });
    if (!inv) throw new Error("Facture introuvable.");
    if (inv.tkHandoverStatus !== "ACCEPTED") {
      throw new Error("Veuillez d'abord accepter la passation.");
    }

    const reliquat = input ? Number(input.reliquat) : Number(inv.tkReliquat ?? inv.amount);
    const gross = input ? Number(input.grossAmount) : Number(inv.tkGrossAmount ?? 0);
    const rate = input?.discountRate != null ? Number(input.discountRate) : Number(inv.tkDiscountRate ?? 12);
    const discountAmount = round3((gross * rate) / 100);
    const netAmount = round3(gross - discountAmount);
    const diffAmount = round3(netAmount - reliquat);

    if (Math.abs(diffAmount) >= 0.0005) {
      throw new Error("L'archivage Ticket Resto exige un solde soldé (DIFF. TK == 0,000 TND).");
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.invoice.update({
        where: { number },
        data: {
          tkReliquat: dec(reliquat),
          tkGrossAmount: dec(gross),
          tkDiscountRate: new Prisma.Decimal(rate.toFixed(2)),
          tkDiscountAmount: dec(discountAmount),
          tkNetAmount: dec(netAmount),
          tkDiffAmount: dec(0),
          tkArchived: true,
          tkArchivedAt: now,
          tkArchivedBy: user.fullName,
          status: "TK_ARCHIVED",
          paymentInstrument: "TICKET_RESTO",
          netAmountReceived: dec(netAmount),
          settledBy: "FILING_TK",
          settledAt: now,
        },
      });
      await logAudit(tx, user, number, "TK_ARCHIVE", {
        fromDept: "FILING",
        toDept: "ARCHIVE_TK",
        fromStatus: inv.status,
        toStatus: "TK_ARCHIVED",
        details: `Solde Ticket Resto vérifié (DIFF. TK = 0,000 TND) · TK Net ${netAmount.toFixed(3)} TND archivé dans Archive Ticket Resto`,
      });
    });
    refresh();
    return { ok: true, message: `Facture ${number} archivée dans Archive Ticket Resto (0,000 TND).` };
  } catch (e) { return fail(e); }
}

/* ============================================================================
 * 5. STEP 3: COLLECTION (Driver Follow-up, GMS Regularization, Direct Cashier)
 * ========================================================================== */
export async function saveDriverFollowUp(number: string, note: string, markPhysicalReceived?: boolean): Promise<Result> {
  try {
    const user = await requireUser();
    const inv = await prisma.invoice.findUnique({ where: { number } });
    if (!inv) throw new Error("Facture introuvable.");
    if (!canActOnInvoice(user, inv.department)) throw new Error("Accès refusé.");

    await prisma.$transaction(async (tx) => {
      await tx.invoice.update({
        where: { number },
        data: {
          driverFollowUpNote: note.trim(),
          ...(markPhysicalReceived ? { physicalReturnStatus: "RECU", driverAlert: false } : {}),
        },
      });
      await logAudit(tx, user, number, "DRIVER_FOLLOWUP", {
        fromDept: inv.department, toDept: inv.department,
        details: `Chauffeur ${inv.driverName} (${inv.driverCode}) : ${note.trim()}${markPhysicalReceived ? " · Copie physique REÇUE" : ""}`,
      });
    });
    refresh();
    return { ok: true, message: "Relance chauffeur enregistrée." };
  } catch (e) { return fail(e); }
}

export async function collectionTransfer(number: string, target: "FILING" | "PROCESSING" | "CLAIMS", claimCode?: string, note?: string): Promise<Result> {
  try {
    const user = await requireUser();
    const inv = await prisma.invoice.findUnique({ where: { number } });
    if (!inv) throw new Error("Facture introuvable.");
    if (!canActOnInvoice(user, inv.department)) throw new Error("Accès refusé.");

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      if (target === "CLAIMS") {
        const def = claimCode && claimCode in CLAIM_CODES ? CLAIM_CODES[claimCode] : null;
        await tx.invoice.update({
          where: { number },
          data: {
            department: "CLAIMS", status: "CLAIM_OPEN", deptEnteredAt: now,
            claimCode: def?.code ?? inv.claimCode, claimLabel: def?.label ?? inv.claimLabel,
          },
        });
        await logAudit(tx, user, number, "TRANSFER", {
          fromDept: inv.department, toDept: "CLAIMS", fromStatus: inv.status, toStatus: "CLAIM_OPEN",
          details: note || `Litige transféré aux Réclamations${def ? ` (${def.code} - ${def.label})` : ""}`,
        });
      } else if (target === "FILING") {
        await tx.invoice.update({
          where: { number },
          data: {
            department: "FILING",
            status: "FILING_CHECK",
            physicalReturnStatus: "RECU",
            driverAlert: false,
            deptEnteredAt: now,
            filingArchivedToCollection: false,
          },
        });
        await logAudit(tx, user, number, "TRANSFER", {
          fromDept: inv.department, toDept: "FILING", fromStatus: inv.status, toStatus: "FILING_CHECK",
          details: note || "Dossier GMS régularisé → Retour Suivi Classement",
        });
      } else {
        await tx.invoice.update({
          where: { number },
          data: { department: "PROCESSING", status: "PROCESSING_AUDIT", physicalReturnStatus: "RECU", driverAlert: false, dechargeChecked: true, receptionChecked: true, deptEnteredAt: now },
        });
        await logAudit(tx, user, number, "TRANSFER", {
          fromDept: inv.department, toDept: "PROCESSING", fromStatus: inv.status, toStatus: "PROCESSING_AUDIT",
          details: note || "Dossier GMS régularisé complet → Traitement",
        });
      }
    });
    refresh();
    return { ok: true, message: `Transférée vers ${DEPARTMENTS[target].short}.` };
  } catch (e) { return fail(e); }
}

/** Lien Direct Caisse (Clients Divers — SANS passer par l'Étape 7 Imputation Sage X3) */
export async function settleMiscAtCashier(
  number: string,
  payload: {
    paymentInstrument: string;
    paymentReference: string;
    rsAmount: number;
    rsCertificateReceived: boolean;
    creditNoteNumber?: string;
    creditNoteAmount: number;
    netAmountReceived: number;
  }
): Promise<Result> {
  try {
    const user = await requireUser();
    const inv = await prisma.invoice.findUnique({ where: { number } });
    if (!inv) throw new Error("Facture introuvable.");
    if (!["COLLECTION", "CLAIMS", "DISPATCH", "CONTROLLING"].includes(user.department)) {
      throw new Error("Accès refusé pour l'encaissement direct Caisse.");
    }
    if (inv.customerType === "GMS") {
      throw new Error("Les factures GMS suivent l'étape 7 (Imputation Sage X3), pas la Caisse directe.");
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.invoice.update({
        where: { number },
        data: {
          department: "CASHIER_DONE",
          status: "PAID_SETTLED",
          paymentInstrument: payload.paymentInstrument,
          paymentReference: payload.paymentReference.trim() || null,
          rsAmount: dec(payload.rsAmount || 0),
          rsCertificateReceived: !!payload.rsCertificateReceived,
          creditNoteNumber: payload.creditNoteNumber?.trim() || inv.creditNoteNumber,
          creditNoteAmount: dec(payload.creditNoteAmount || 0),
          netAmountReceived: dec(payload.netAmountReceived),
          settledBy: "CASHIER",
          settledAt: now,
          driverAlert: false,
        },
      });
      await logAudit(tx, user, number, "CASHIER_SETTLE", {
        fromDept: inv.department,
        toDept: "CASHIER_DONE",
        fromStatus: inv.status,
        toStatus: "PAID_SETTLED",
        details: `Caisse Directe (${payload.paymentInstrument}) · Net ${payload.netAmountReceived.toFixed(3)} TND · RS ${(payload.rsAmount || 0).toFixed(3)} TND · Avoir ${(payload.creditNoteAmount || 0).toFixed(3)} TND${payload.paymentReference ? ` · Réf ${payload.paymentReference}` : ""}`,
      });
    });
    refresh();
    return { ok: true, message: `Facture ${number} encaissée en Caisse → Payée / Soldée.` };
  } catch (e) { return fail(e); }
}

/* ============================================================================
 * 6. STEP 4: CLAIMS DEPARTMENT (2 Checkboxes, CA/DP/M/RT/RV, Close Anomaly)
 * ========================================================================== */
export async function updateClaimDetails(
  number: string,
  payload: {
    claimCode: string;
    claimFormReceived: boolean;
    signedInvoiceCopyReceived: boolean;
    creditNoteNumber: string;
    creditNoteAmount: number;
    claimResolutionNote: string;
  }
): Promise<Result> {
  try {
    const user = await requireUser();
    const inv = await prisma.invoice.findUnique({ where: { number } });
    if (!inv) throw new Error("Facture introuvable.");
    if (!canActOnInvoice(user, inv.department)) throw new Error("Accès refusé.");

    const def = CLAIM_CODES[payload.claimCode];
    if (!def) throw new Error("Code réclamation Sage X3 invalide (CA, DP, M, RT, RV).");

    await prisma.$transaction(async (tx) => {
      await tx.invoice.update({
        where: { number },
        data: {
          claimCode: def.code,
          claimLabel: def.label,
          claimFormReceived: payload.claimFormReceived,
          signedInvoiceCopyReceived: payload.signedInvoiceCopyReceived,
          creditNoteNumber: payload.creditNoteNumber.trim() || null,
          creditNoteAmount: dec(payload.creditNoteAmount || 0),
          claimResolutionNote: payload.claimResolutionNote.trim(),
        },
      });
      await logAudit(tx, user, number, "CLAIM_UPDATE", {
        fromDept: inv.department, toDept: inv.department,
        details: `Code ${def.code} (${def.label}) · Fiche: ${payload.claimFormReceived ? "OUI" : "NON"} · Facture cachetée: ${payload.signedInvoiceCopyReceived ? "OUI" : "NON"}${payload.creditNoteNumber ? ` · Avoir ${payload.creditNoteNumber} (${payload.creditNoteAmount.toFixed(3)} TND)` : ""}`,
      });
    });
    refresh();
    return { ok: true, message: "Dossier réclamation enregistré." };
  } catch (e) { return fail(e); }
}

export async function closeClaimAnomaly(
  number: string,
  destination: "PROCESSING" | "PAYMENT_PREP" | "CASHIER"
): Promise<Result> {
  try {
    const user = await requireUser();
    const inv = await prisma.invoice.findUnique({ where: { number } });
    if (!inv) throw new Error("Facture introuvable.");
    if (!canActOnInvoice(user, inv.department)) throw new Error("Accès refusé.");
    if (!inv.claimFormReceived || !inv.signedInvoiceCopyReceived) {
      throw new Error("Les 2 cases obligatoires (Fiche de réclamation + Copie facture signée et cachetée) doivent être cochées avant de clôturer l'anomalie.");
    }
    if (!inv.claimCode) throw new Error("Sélectionnez un code réclamation Sage X3 (CA, DP, M, RT, RV).");

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      if (destination === "CASHIER") {
        const net = Math.max(0, Number(inv.amount) - Number(inv.creditNoteAmount));
        await tx.invoice.update({
          where: { number },
          data: {
            claimClosedAt: now,
            department: "CASHIER_DONE",
            status: "PAID_SETTLED",
            netAmountReceived: dec(net),
            settledBy: "CASHIER",
            settledAt: now,
          },
        });
        await logAudit(tx, user, number, "CLAIM_CLOSE", {
          fromDept: "CLAIMS", toDept: "CASHIER_DONE", fromStatus: inv.status, toStatus: "PAID_SETTLED",
          details: `Anomalie ${inv.claimCode} clôturée → Règlement direct Caisse (${net.toFixed(3)} TND)`,
        });
      } else {
        const nextStatus = destination === "PROCESSING" ? "PROCESSING_AUDIT" : "CONSOLIDATED";
        await tx.invoice.update({
          where: { number },
          data: { claimClosedAt: now, department: destination, status: nextStatus, deptEnteredAt: now },
        });
        await logAudit(tx, user, number, "CLAIM_CLOSE", {
          fromDept: "CLAIMS", toDept: destination, fromStatus: inv.status, toStatus: nextStatus,
          details: `Anomalie ${inv.claimCode} clôturée → ${DEPARTMENTS[destination].short}`,
        });
      }
    });
    refresh();
    return { ok: true, message: "Anomalie clôturée et facture transférée." };
  } catch (e) { return fail(e); }
}

/* ============================================================================
 * 7. STEP 5: PROCESSING (GMS Audit Facture vs BRV + Consolidated Invoice)
 * ========================================================================== */
export async function saveProcessingAudit(
  number: string,
  brvAmount: number,
  lineAuditDone: boolean,
  discrepancyTarget?: "CLAIMS" | "COLLECTION",
  claimCode?: string,
  note?: string
): Promise<Result> {
  try {
    const user = await requireUser();
    const inv = await prisma.invoice.findUnique({ where: { number } });
    if (!inv) throw new Error("Facture introuvable.");
    if (!canActOnInvoice(user, inv.department)) throw new Error("Accès refusé.");
    if (!Number.isFinite(brvAmount) || brvAmount < 0) throw new Error("Montant BRV invalide.");

    const effectiveAmount = inv.waiverStatus === "APPROVED" && inv.waiverAmount != null ? Number(inv.waiverAmount) : Number(inv.amount);
    const ecart = Math.round((effectiveAmount - brvAmount) * 1000) / 1000;
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      if (discrepancyTarget) {
        const def = claimCode && claimCode in CLAIM_CODES ? CLAIM_CODES[claimCode] : null;
        await tx.invoice.update({
          where: { number },
          data: {
            brvAmount: dec(brvAmount),
            lineAuditDone,
            department: discrepancyTarget,
            status: discrepancyTarget === "CLAIMS" ? "CLAIM_OPEN" : "COLLECTION_FOLLOWUP",
            driverAlert: discrepancyTarget === "COLLECTION",
            claimCode: discrepancyTarget === "CLAIMS" ? (def?.code ?? "DP") : inv.claimCode,
            claimLabel: discrepancyTarget === "CLAIMS" ? (def?.label ?? "Différence de prix") : inv.claimLabel,
            deptEnteredAt: now,
          },
        });
        await logAudit(tx, user, number, "PROCESSING_AUDIT", {
          fromDept: "PROCESSING",
          toDept: discrepancyTarget,
          fromStatus: inv.status,
          toStatus: discrepancyTarget === "CLAIMS" ? "CLAIM_OPEN" : "COLLECTION_FOLLOWUP",
          details: `Écart ${ecart.toFixed(3)} TND (BRV ${brvAmount.toFixed(3)}) → ${DEPARTMENTS[discrepancyTarget].short}${note ? ` · ${note}` : ""}`,
        });
      } else {
        await tx.invoice.update({
          where: { number },
          data: { brvAmount: dec(brvAmount), lineAuditDone },
        });
        await logAudit(tx, user, number, "PROCESSING_AUDIT", {
          fromDept: "PROCESSING", toDept: "PROCESSING",
          details: `Audit BRV ${brvAmount.toFixed(3)} TND · Écart ${ecart.toFixed(3)} TND · Contrôle ligne par ligne: ${lineAuditDone ? "Validé" : "En cours"}`,
        });
      }
    });
    refresh();
    return {
      ok: true,
      message: discrepancyTarget ? `Écart signalé → ${DEPARTMENTS[discrepancyTarget].short}.` : "Audit BRV enregistré.",
    };
  } catch (e) { return fail(e); }
}

export async function createConsolidatedInvoice(numbers: string[]): Promise<Result> {
  try {
    const user = await requireUser();
    if (!["PROCESSING", "CONTROLLING"].includes(user.department)) {
      throw new Error("Action réservée au Traitement & Controlling.");
    }
    if (!numbers.length) throw new Error("Sélectionnez au moins une facture validée.");

    const stmt = await prisma.$transaction(async (tx) => {
      const invs = await tx.invoice.findMany({ where: { number: { in: numbers } } });
      if (invs.some((i) => i.department !== "PROCESSING")) {
        throw new Error("Toutes les factures doivent être au département Traitement.");
      }
      const clients = new Set(invs.map((i) => i.clientCode || i.clientName));
      if (clients.size > 1) throw new Error("Une Facture Consolidée ne peut regrouper qu'un seul client GMS.");

      const year = new Date().getFullYear();
      const count = await tx.consolidatedStatement.count({ where: { number: { startsWith: `CONS-${year}-` } } });
      const st = await tx.consolidatedStatement.create({
        data: {
          number: `CONS-${year}-${String(count + 1).padStart(4, "0")}`,
          clientCode: invs[0].clientCode,
          clientName: invs[0].clientName,
          status: "CONSOLIDATED",
          createdBy: user.fullName,
        },
      });
      const now = new Date();
      for (const inv of invs) {
        await tx.invoice.update({
          where: { number: inv.number },
          data: {
            statementId: st.id,
            department: "PAYMENT_PREP",
            status: "CONSOLIDATED",
            lineAuditDone: true,
            deptEnteredAt: now,
          },
        });
        await logAudit(tx, user, inv.number, "CONSOLIDATE", {
          fromDept: "PROCESSING",
          toDept: "PAYMENT_PREP",
          fromStatus: inv.status,
          toStatus: "CONSOLIDATED",
          details: `Facture Consolidée ${st.number} envoyée à Préparation Règlement`,
        });
      }
      return st;
    });
    refresh();
    return { ok: true, message: `Facture Consolidée ${stmt.number} créée et envoyée à Préparation Règlement.` };
  } catch (e) { return fail(e); }
}

/* ============================================================================
 * 8. STEP 6: PAYMENT PREPARATION (General Statement, 15-Day Countdown, Collect)
 * ========================================================================== */
export async function dispatchGeneralStatement(statementId: string, countdownDays = 15): Promise<Result> {
  try {
    const user = await requireUser();
    if (!["PAYMENT_PREP", "CONTROLLING"].includes(user.department)) throw new Error("Réservé à Préparation Règlement.");

    await prisma.$transaction(async (tx) => {
      const st = await tx.consolidatedStatement.findUnique({ where: { id: statementId }, include: { invoices: true } });
      if (!st) throw new Error("Dossier introuvable.");
      const now = new Date();
      const due = new Date(now.getTime() + countdownDays * 864e5);

      await tx.consolidatedStatement.update({
        where: { id: statementId },
        data: { status: "DISPATCHED", dispatchedAt: now, dueDate: due },
      });
      for (const inv of st.invoices) {
        await tx.invoice.update({
          where: { number: inv.number },
          data: { status: "PAYMENT_SENT", countdownStart: now, countdownDays },
        });
        await logAudit(tx, user, inv.number, "STATEMENT_DISPATCH", {
          fromDept: "PAYMENT_PREP", toDept: "PAYMENT_PREP", fromStatus: inv.status, toStatus: "PAYMENT_SENT",
          details: `Relevé Général ${st.number} envoyé au client · Compte à rebours ${countdownDays}j démarré`,
        });
      }
    });
    refresh();
    return { ok: true, message: `Relevé Général envoyé — compte à rebours ${countdownDays}j démarré.` };
  } catch (e) { return fail(e); }
}

export async function reportStatementIssue(number: string, targetDept: "CLAIMS" | "COLLECTION" | "PROCESSING", note: string): Promise<Result> {
  try {
    const user = await requireUser();
    if (!["PAYMENT_PREP", "CONTROLLING"].includes(user.department)) throw new Error("Accès refusé.");
    if (!note.trim()) throw new Error("Décrivez l'incident signalé par le client.");

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      const inv = await tx.invoice.findUnique({ where: { number } });
      if (!inv) throw new Error("Facture introuvable.");
      const nextStatus = targetDept === "CLAIMS" ? "CLAIM_OPEN" : targetDept === "COLLECTION" ? "COLLECTION_FOLLOWUP" : "PROCESSING_AUDIT";
      await tx.invoice.update({
        where: { number },
        data: { department: targetDept, status: nextStatus, statementId: null, deptEnteredAt: now },
      });
      await logAudit(tx, user, number, "STATEMENT_ISSUE", {
        fromDept: "PAYMENT_PREP", toDept: targetDept, fromStatus: inv.status, toStatus: nextStatus,
        details: `Incident client : ${note.trim()}`,
      });
    });
    refresh();
    return { ok: true, message: `Incident transmis immédiatement → ${DEPARTMENTS[targetDept].short}.` };
  } catch (e) { return fail(e); }
}

export async function collectStatementPayment(statementId: string, paymentMode: string, paymentRef: string): Promise<Result> {
  try {
    const user = await requireUser();
    if (!["PAYMENT_PREP", "CONTROLLING"].includes(user.department)) throw new Error("Réservé à Préparation Règlement.");

    await prisma.$transaction(async (tx) => {
      const st = await tx.consolidatedStatement.findUnique({ where: { id: statementId }, include: { invoices: true } });
      if (!st) throw new Error("Relevé introuvable.");
      const now = new Date();
      await tx.consolidatedStatement.update({
        where: { id: statementId },
        data: { status: "PAYMENT_COLLECTED", collectedAt: now, paymentMode, paymentRef: paymentRef.trim() || null },
      });
      for (const inv of st.invoices) {
        if (inv.status === "PAID_SETTLED") continue;
        await tx.invoice.update({
          where: { number: inv.number },
          data: {
            department: "POSTING",
            status: "POSTING_PENDING",
            paymentInstrument: paymentMode,
            paymentReference: paymentRef.trim() || null,
            deptEnteredAt: now,
          },
        });
        await logAudit(tx, user, inv.number, "PAYMENT_COLLECTED", {
          fromDept: "PAYMENT_PREP", toDept: "POSTING", fromStatus: inv.status, toStatus: "POSTING_PENDING",
          details: `${paymentMode} collecté(e) (${paymentRef.trim() || "sans réf."}) → Transfert Imputation Sage X3`,
        });
      }
    });
    refresh();
    return { ok: true, message: "Paiement collecté — dossier transféré à l'Imputation Sage X3 (Étape 7)." };
  } catch (e) { return fail(e); }
}

/* ============================================================================
 * 9. STEP 7: SAGE X3 POSTING (RS, Credit Notes, Net Amount, RS Cert → PAID)
 * ========================================================================== */
export async function postInvoiceInSageX3(
  number: string,
  payload: {
    rsAmount: number;
    rsCertificateReceived: boolean;
    creditNoteNumber?: string;
    creditNoteAmount: number;
    netAmountReceived: number;
    paymentReference?: string;
  }
): Promise<Result> {
  try {
    const user = await requireUser();
    if (!["POSTING", "CONTROLLING"].includes(user.department)) throw new Error("Réservé à l'Imputation Sage X3.");

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      const inv = await tx.invoice.findUnique({ where: { number } });
      if (!inv) throw new Error("Facture introuvable.");

      await tx.invoice.update({
        where: { number },
        data: {
          rsAmount: dec(payload.rsAmount || 0),
          rsCertificateReceived: !!payload.rsCertificateReceived,
          creditNoteNumber: payload.creditNoteNumber?.trim() || inv.creditNoteNumber,
          creditNoteAmount: dec(payload.creditNoteAmount || 0),
          netAmountReceived: dec(payload.netAmountReceived),
          paymentReference: payload.paymentReference?.trim() || inv.paymentReference,
          status: "PAID_SETTLED",
          settledBy: "POSTING",
          settledAt: now,
        },
      });
      await logAudit(tx, user, number, "POSTING_SAGE_X3", {
        fromDept: "POSTING", toDept: "POSTING", fromStatus: inv.status, toStatus: "PAID_SETTLED",
        details: `Imputation Sage X3 · Brut ${Number(inv.amount).toFixed(3)} · RS ${(payload.rsAmount || 0).toFixed(3)} (Attest.: ${payload.rsCertificateReceived ? "OUI" : "NON"}) · Avoir ${(payload.creditNoteAmount || 0).toFixed(3)} · Net ${payload.netAmountReceived.toFixed(3)} TND`,
      });

      // If all invoices in statement are PAID_SETTLED, mark statement POSTED
      if (inv.statementId) {
        const remaining = await tx.invoice.count({
          where: { statementId: inv.statementId, status: { not: "PAID_SETTLED" } },
        });
        if (remaining === 0) {
          await tx.consolidatedStatement.update({
            where: { id: inv.statementId },
            data: { status: "POSTED", postedAt: now },
          });
        }
      }
    });
    refresh();
    return { ok: true, message: `Facture ${number} imputée dans Sage X3 → Payée / Soldée.` };
  } catch (e) { return fail(e); }
}

export async function postStatementInSageX3(statementId: string): Promise<Result> {
  try {
    const user = await requireUser();
    if (!["POSTING", "CONTROLLING"].includes(user.department)) throw new Error("Réservé à l'Imputation Sage X3.");
    const now = new Date();
    await prisma.$transaction(async (tx) => {
      const st = await tx.consolidatedStatement.findUnique({ where: { id: statementId }, include: { invoices: true } });
      if (!st) throw new Error("Relevé introuvable.");
      for (const inv of st.invoices) {
        if (inv.status === "PAID_SETTLED") continue;
        const net = inv.netAmountReceived != null
          ? Number(inv.netAmountReceived)
          : Math.max(0, Number(inv.amount) - Number(inv.rsAmount) - Number(inv.creditNoteAmount));
        await tx.invoice.update({
          where: { number: inv.number },
          data: { status: "PAID_SETTLED", netAmountReceived: dec(net), settledBy: "POSTING", settledAt: now },
        });
        await logAudit(tx, user, inv.number, "POSTING_SAGE_X3", {
          fromDept: "POSTING", toDept: "POSTING", fromStatus: inv.status, toStatus: "PAID_SETTLED",
          details: `Imputation lot ${st.number} · Net ${net.toFixed(3)} TND · RS ${Number(inv.rsAmount).toFixed(3)} TND`,
        });
      }
      await tx.consolidatedStatement.update({ where: { id: statementId }, data: { status: "POSTED", postedAt: now } });
    });
    refresh();
    return { ok: true, message: "Relevé entièrement imputé → Payée / Soldée." };
  } catch (e) { return fail(e); }
}

/* ============================================================================
 * 10. COMMERCIAL WAIVERS (Dérogation Commerciale — Cross-Department)
 * ========================================================================== */
export async function requestCommercialWaiver(
  number: string,
  payload: {
    reason: string;
    manager: string;
    newDueDate?: string;
    approvedAmount?: number | null;
    note: string;
  }
): Promise<Result> {
  try {
    const user = await requireUser();
    if (!WAIVER_ALLOWED_DEPTS.has(user.department)) {
      throw new Error("Votre département n'est pas autorisé à activer une dérogation commerciale.");
    }
    if (!(payload.reason in WAIVER_REASONS)) throw new Error("Motif de dérogation obligatoire.");
    if (!payload.manager.trim()) throw new Error("Nom du Responsable Commercial obligatoire.");
    if (!payload.note.trim()) throw new Error("Note justificative obligatoire.");

    const inv = await prisma.invoice.findUnique({ where: { number } });
    if (!inv) throw new Error("Facture introuvable.");

    const parsedDue = payload.newDueDate ? new Date(payload.newDueDate + "T12:00:00") : null;
    const isAutoApproved = user.department === "CONTROLLING";
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.invoice.update({
        where: { number },
        data: {
          waiverStatus: isAutoApproved ? "APPROVED" : "PENDING",
          waiverReason: payload.reason,
          waiverManager: payload.manager.trim(),
          waiverDueDate: parsedDue,
          waiverAmount: payload.approvedAmount != null && Number.isFinite(payload.approvedAmount) ? dec(payload.approvedAmount) : null,
          waiverNote: payload.note.trim(),
          waiverRequestedBy: user.fullName,
          waiverApprovedBy: isAutoApproved ? user.fullName : null,
          waiverApprovedAt: isAutoApproved ? now : null,
        },
      });
      await logAudit(tx, user, number, isAutoApproved ? "WAIVER_APPROVE" : "WAIVER_REQUEST", {
        fromDept: inv.department, toDept: inv.department,
        details: `${WAIVER_REASONS[payload.reason]} · Dir. Com.: ${payload.manager.trim()}${payload.newDueDate ? ` · Nouv. éch.: ${payload.newDueDate}` : ""}${payload.approvedAmount != null ? ` · Montant: ${payload.approvedAmount.toFixed(3)} TND` : ""} · ${payload.note.trim()}`,
      });
    });
    refresh();
    return {
      ok: true,
      message: isAutoApproved ? "Dérogation commerciale activée et approuvée." : "Dérogation soumise (en attente d'approbation Controlling).",
    };
  } catch (e) { return fail(e); }
}

export async function decideCommercialWaiver(number: string, decision: "APPROVED" | "REJECTED", note?: string): Promise<Result> {
  try {
    const user = await requireUser();
    if (user.department !== "CONTROLLING") throw new Error("Seul le Controlling peut approuver ou refuser une dérogation.");
    const inv = await prisma.invoice.findUnique({ where: { number } });
    if (!inv) throw new Error("Facture introuvable.");
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.invoice.update({
        where: { number },
        data: {
          waiverStatus: decision,
          waiverApprovedBy: user.fullName,
          waiverApprovedAt: now,
          ...(note?.trim() ? { waiverNote: `${inv.waiverNote ? inv.waiverNote + " | " : ""}Controlling: ${note.trim()}` } : {}),
        },
      });
      await logAudit(tx, user, number, decision === "APPROVED" ? "WAIVER_APPROVE" : "WAIVER_REJECT", {
        fromDept: inv.department, toDept: inv.department,
        details: `${decision === "APPROVED" ? "Dérogation approuvée (alertes retard désactivées)" : "Dérogation refusée"}${note?.trim() ? ` · ${note.trim()}` : ""}`,
      });
    });
    refresh();
    return { ok: true, message: decision === "APPROVED" ? "Dérogation approuvée — facture débloquée." : "Dérogation refusée." };
  } catch (e) { return fail(e); }
}

/* ============================================================================
 * 11. DIRECT ATTACHMENTS (PDF / Photo upload per invoice) & AUDIT FETCH
 * ========================================================================== */
export async function uploadAttachment(formData: FormData): Promise<Result> {
  try {
    const user = await requireUser();
    const invoiceNumber = String(formData.get("invoiceNumber") || "").trim();
    const category = String(formData.get("category") || "COPY");
    const file = formData.get("file") as File | null;
    if (!invoiceNumber || !file || !file.size) throw new Error("Fichier manquant.");
    if (file.size > 4 * 1024 * 1024) throw new Error("Taille maximale autorisée : 4 Mo par fichier.");

    const buf = Buffer.from(await file.arrayBuffer());
    const mimeType = file.type || "application/octet-stream";
    const dataUrl = `data:${mimeType};base64,${buf.toString("base64")}`;

    await prisma.$transaction(async (tx) => {
      await tx.attachment.create({
        data: {
          invoiceNumber,
          fileName: file.name,
          mimeType,
          sizeBytes: file.size,
          category,
          dataUrl,
          uploadedBy: user.fullName,
          department: user.department,
        },
      });
      await logAudit(tx, user, invoiceNumber, "ATTACHMENT_ADD", {
        details: `${file.name} (${category}, ${(file.size / 1024).toFixed(0)} Ko)`,
      });
    });
    refresh();
    return { ok: true, message: `Pièce jointe « ${file.name} » ajoutée.` };
  } catch (e) { return fail(e); }
}

export async function deleteAttachment(id: string): Promise<Result> {
  try {
    const user = await requireUser();
    const att = await prisma.attachment.findUnique({ where: { id } });
    if (!att) throw new Error("Pièce jointe introuvable.");
    if (user.department !== "CONTROLLING" && att.department !== user.department) throw new Error("Accès refusé.");
    await prisma.$transaction(async (tx) => {
      await tx.attachment.delete({ where: { id } });
      await logAudit(tx, user, att.invoiceNumber, "ATTACHMENT_DELETE", { details: att.fileName });
    });
    refresh();
    return { ok: true, message: "Pièce jointe supprimée." };
  } catch (e) { return fail(e); }
}

export async function getInvoiceDetailExtras(number: string) {
  await requireUser();
  const [logs, attachments] = await Promise.all([
    prisma.auditLog.findMany({ where: { invoiceNumber: number }, orderBy: { createdAt: "desc" } }),
    prisma.attachment.findMany({ where: { invoiceNumber: number }, orderBy: { createdAt: "desc" } }),
  ]);
  return {
    logs: logs.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() })),
    attachments: attachments.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() })),
  };
}
export type InvoiceExtrasDTO = Awaited<ReturnType<typeof getInvoiceDetailExtras>>;

export async function searchAuditByNumber(number: string) {
  await requireUser();
  const inv = await prisma.invoice.findUnique({
    where: { number: number.trim() },
    include: { logs: { orderBy: { createdAt: "asc" } } },
  });
  if (!inv) return null;
  return {
    number: inv.number,
    clientName: inv.clientName,
    customerType: inv.customerType,
    department: inv.department,
    status: inv.status,
    amount: Number(inv.amount),
    waiverStatus: inv.waiverStatus,
    logs: inv.logs.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() })),
  };
}
export type AuditSearchDTO = NonNullable<Awaited<ReturnType<typeof searchAuditByNumber>>>;

/* ============================================================================
 * 12. CONTROLLING ADMINISTRATION (SLA, GMS Customers, Users, DB Backup)
 * ========================================================================== */
export async function saveSlaRule(key: string, slaDays: number, capacity: number): Promise<Result> {
  try {
    const user = await requireUser();
    if (user.department !== "CONTROLLING") throw new Error("Réservé au Controlling.");
    await prisma.slaRule.update({ where: { key }, data: { slaDays: Math.max(1, Math.round(slaDays)), capacity: Math.max(1, Math.round(capacity)) } });
    refresh();
    return { ok: true, message: "Règle SLA mise à jour." };
  } catch (e) { return fail(e); }
}

export async function upsertGmsCustomer(code: string, name: string, termDays: number): Promise<Result> {
  try {
    const user = await requireUser();
    if (user.department !== "CONTROLLING") throw new Error("Réservé au Controlling.");
    const c = code.trim().toUpperCase();
    if (!c || !name.trim()) throw new Error("Code et nom client obligatoires.");
    await prisma.gmsCustomer.upsert({
      where: { code: c },
      update: { name: name.trim().toUpperCase(), termDays: Math.max(1, Math.round(termDays || 15)) },
      create: { code: c, name: name.trim().toUpperCase(), termDays: Math.max(1, Math.round(termDays || 15)) },
    });
    refresh();
    return { ok: true, message: `Client GMS ${c} enregistré.` };
  } catch (e) { return fail(e); }
}

export async function deleteGmsCustomer(code: string): Promise<Result> {
  try {
    const user = await requireUser();
    if (user.department !== "CONTROLLING") throw new Error("Réservé au Controlling.");
    await prisma.gmsCustomer.delete({ where: { code } });
    refresh();
    return { ok: true, message: `Client GMS ${code} supprimé.` };
  } catch (e) { return fail(e); }
}

export async function createDepartmentUser(username: string, fullName: string, department: DeptKey, password: string): Promise<Result> {
  try {
    const user = await requireUser();
    if (user.department !== "CONTROLLING") throw new Error("Réservé au Controlling.");
    const u = username.trim().toLowerCase();
    if (!u || !fullName.trim() || password.length < 6) throw new Error("Identifiant, nom complet et mot de passe (min 6 car.) requis.");
    await prisma.user.create({
      data: { username: u, fullName: fullName.trim(), department, passwordHash: hashPassword(password) },
    });
    refresh();
    return { ok: true, message: `Compte « ${u} » créé (${DEPARTMENTS[department].short}).` };
  } catch (e) { return fail(e); }
}

export async function toggleUserActive(id: string): Promise<Result> {
  try {
    const user = await requireUser();
    if (user.department !== "CONTROLLING") throw new Error("Réservé au Controlling.");
    if (id === user.id) throw new Error("Vous ne pouvez pas désactiver votre propre compte.");
    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) throw new Error("Utilisateur introuvable.");
    await prisma.user.update({ where: { id }, data: { active: !target.active } });
    refresh();
    return { ok: true, message: `Compte ${target.username} ${target.active ? "désactivé" : "activé"}.` };
  } catch (e) { return fail(e); }
}

export async function resetDepartmentUserPassword(id: string, newPassword: string): Promise<Result> {
  try {
    const user = await requireUser();
    if (user.department !== "CONTROLLING") throw new Error("Réservé au Controlling.");
    if (newPassword.length < 6) throw new Error("Le mot de passe doit contenir au moins 6 caractères.");
    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) throw new Error("Utilisateur introuvable.");
    await prisma.user.update({ where: { id }, data: { passwordHash: hashPassword(newPassword) } });
    refresh();
    return { ok: true, message: `Mot de passe de « ${target.username} » modifié.` };
  } catch (e) { return fail(e); }
}

export async function deleteDepartmentUser(id: string): Promise<Result> {
  try {
    const user = await requireUser();
    if (user.department !== "CONTROLLING") throw new Error("Réservé au Controlling.");
    if (id === user.id) throw new Error("Vous ne pouvez pas supprimer votre propre compte.");
    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) throw new Error("Utilisateur introuvable.");
    await prisma.user.delete({ where: { id } });
    refresh();
    return { ok: true, message: `Compte « ${target.username} » supprimé.` };
  } catch (e) { return fail(e); }
}

export async function exportDatabaseBackupJson(): Promise<Result<string>> {
  try {
    const user = await requireUser();
    if (user.department !== "CONTROLLING") throw new Error("Réservé au Controlling.");
    const [invoices, statements, gmsCustomers, rules, logs, reports] = await Promise.all([
      prisma.invoice.findMany(),
      prisma.consolidatedStatement.findMany(),
      prisma.gmsCustomer.findMany(),
      prisma.slaRule.findMany(),
      prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 5000 }),
      prisma.importReport.findMany({ orderBy: { createdAt: "desc" } }),
    ]);
    const snapshot = JSON.stringify(
      { exportedAt: new Date().toISOString(), exportedBy: user.fullName, invoices, statements, gmsCustomers, rules, logs, reports },
      null,
      2
    );
    return { ok: true, data: snapshot, message: "Sauvegarde JSON générée." };
  } catch (e) { return fail(e); }
}
