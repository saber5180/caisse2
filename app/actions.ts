"use server";

import * as XLSX from "xlsx";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Prisma, type Invoice } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser, type SessionUser } from "@/lib/auth";
import { AUTO_STAGES, SERVICES, STAGES, type ServiceKey } from "@/lib/constants";

type Result = { ok: true; message?: string } | { ok: false; error: string };
type Tx = Prisma.TransactionClient;

const refresh = () => { revalidatePath("/", "layout"); };
const fail = (e: unknown): Result => ({ ok: false, error: e instanceof Error ? e.message : String(e) });

/* ------------------------------------------------------------------ AUTH */
export async function login(formData: FormData) {
  const name = String(formData.get("name") || "").trim();
  const service = String(formData.get("service") || "") as ServiceKey;
  if (!name || !(service in SERVICES)) return;
  (await cookies()).set("session", Buffer.from(JSON.stringify({ name, service })).toString("base64"), {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 12,
  });
  redirect(SERVICES[service].home);
}

export async function logout() {
  (await cookies()).delete("session");
  redirect("/login");
}

/* ------------------------------------------------------------- WORKFLOW */
const can = (u: SessionUser, service: string | null) => u.service === "CONTROLLING" || u.service === service;

async function applyMove(tx: Tx, inv: Invoice, toStage: string, user: SessionUser, reason?: string) {
  const target = STAGES[toStage];
  if (!target) throw new Error("Étape inconnue");
  if (target.module !== inv.module) throw new Error("Étape incompatible avec le module");
  const now = new Date();
  const durationMs = BigInt(now.getTime() - inv.slaStart.getTime());
  const sameService = target.service === inv.responsible;
  if (sameService || AUTO_STAGES.has(toStage)) {
    const stageRule = ["SANS_DOC", "ARCHIVE_DECHARGE", "LOT_ENVOYE"].includes(toStage);
    const resetSla = !sameService || stageRule || ["SANS_DOC", "ARCHIVE_DECHARGE", "LOT_ENVOYE"].includes(inv.stage);
    await tx.invoice.update({
      where: { number: inv.number },
      data: { stage: toStage, responsible: target.service, pendingService: null, pendingStage: null, slaStart: resetSla ? now : inv.slaStart },
    });
    await tx.auditLog.create({
      data: {
        invoiceNumber: inv.number, action: sameService ? "MOVE" : "AUTO_TRANSFER", fromService: inv.responsible,
        toService: target.service, fromStage: inv.stage, toStage, reason, userName: user.name, durationMs: resetSla ? durationMs : null,
      },
    });
  } else {
    await tx.invoice.update({ where: { number: inv.number }, data: { pendingService: target.service, pendingStage: toStage } });
    await tx.auditLog.create({
      data: {
        invoiceNumber: inv.number, action: "TRANSFER_REQUEST", fromService: inv.responsible, toService: target.service,
        fromStage: inv.stage, toStage, reason, userName: user.name,
      },
    });
  }
}

export async function moveInvoices(numbers: string[], toStage: string, reason?: string): Promise<Result> {
  try {
    const user = await requireUser();
    await prisma.$transaction(async (tx) => {
      for (const n of numbers) {
        const inv = await tx.invoice.findUnique({ where: { number: n } });
        if (!inv) throw new Error(`Facture ${n} introuvable (peut-être réglée)`);
        if (!can(user, inv.responsible)) throw new Error(`Vous n'êtes pas responsable de ${n}`);
        if (inv.pendingService) throw new Error(`${n} est déjà en attente d'acceptation`);
        await applyMove(tx, inv, toStage, user, reason);
      }
    });
    refresh();
    const t = STAGES[toStage];
    return { ok: true, message: `${numbers.length} facture(s) → ${t.label}` };
  } catch (e) { return fail(e); }
}

export async function acceptInvoices(numbers: string[]): Promise<Result> {
  try {
    const user = await requireUser();
    await prisma.$transaction(async (tx) => {
      for (const n of numbers) {
        const inv = await tx.invoice.findUnique({ where: { number: n } });
        if (!inv?.pendingService || !inv.pendingStage) continue;
        if (!can(user, inv.pendingService)) throw new Error(`Seul le service ${inv.pendingService} peut accepter ${n}`);
        const now = new Date();
        await tx.invoice.update({
          where: { number: n },
          data: { stage: inv.pendingStage, responsible: inv.pendingService, pendingService: null, pendingStage: null, slaStart: now },
        });
        await tx.auditLog.create({
          data: {
            invoiceNumber: n, action: "ACCEPT", fromService: inv.responsible, toService: inv.pendingService,
            fromStage: inv.stage, toStage: inv.pendingStage, userName: user.name,
            durationMs: BigInt(now.getTime() - inv.slaStart.getTime()),
          },
        });
      }
    });
    refresh();
    return { ok: true, message: `${numbers.length} facture(s) acceptée(s) — chrono SLA démarré` };
  } catch (e) { return fail(e); }
}

export async function refuseInvoice(number: string, reason: string): Promise<Result> {
  try {
    const user = await requireUser();
    if (!reason?.trim()) throw new Error("Le motif de refus est obligatoire");
    const inv = await prisma.invoice.findUnique({ where: { number } });
    if (!inv?.pendingService) throw new Error("Aucun transfert en attente");
    if (!can(user, inv.pendingService)) throw new Error("Vous ne pouvez pas refuser ce transfert");
    await prisma.$transaction([
      prisma.invoice.update({ where: { number }, data: { pendingService: null, pendingStage: null } }),
      prisma.auditLog.create({
        data: {
          invoiceNumber: number, action: "REFUSE", fromService: inv.pendingService, toService: inv.responsible,
          fromStage: inv.pendingStage, toStage: inv.stage, reason: reason.trim(), userName: user.name,
        },
      }),
    ]);
    refresh();
    return { ok: true, message: `Transfert refusé — ${number} reste chez ${SERVICES[inv.responsible as ServiceKey]?.short}` };
  } catch (e) { return fail(e); }
}

export async function saveBrv(number: string, brv: number, route?: "COMMERCIAL" | "RECOUVREMENT"): Promise<Result> {
  try {
    const user = await requireUser();
    if (!Number.isFinite(brv) || brv < 0) throw new Error("Montant BRV invalide");
    await prisma.$transaction(async (tx) => {
      const inv = await tx.invoice.findUnique({ where: { number } });
      if (!inv || inv.stage !== "TRAITEMENT") throw new Error("La facture n'est pas au Traitement");
      if (!can(user, inv.responsible)) throw new Error("Vous n'êtes pas responsable de cette facture");
      const ecart = Math.round((Number(inv.amount) - brv) * 1000) / 1000;
      const upd = await tx.invoice.update({ where: { number }, data: { brvAmount: new Prisma.Decimal(brv.toFixed(3)) } });
      await tx.auditLog.create({
        data: { invoiceNumber: number, action: "BRV", reason: `BRV ${brv.toFixed(3)} TND · Écart ${ecart.toFixed(3)} TND`, userName: user.name, fromStage: inv.stage, toStage: inv.stage },
      });
      if (ecart === 0) await applyMove(tx, upd, "PREPARATION", user, "Facture conforme (écart 0,000)");
      else {
        if (!route) throw new Error("Écart détecté : choisissez Commercial ou Recouvrement");
        await applyMove(tx, upd, route === "COMMERCIAL" ? "ECART_COMMERCIAL" : "ECART_RECOUVREMENT", user, `Écart ${ecart.toFixed(3)} TND`);
      }
    });
    refresh();
    return { ok: true, message: "Contrôle enregistré et transfert initié" };
  } catch (e) { return fail(e); }
}

/* ------------------------------------------------------------------ LOTS */
export async function createLot(numbers: string[]): Promise<Result> {
  try {
    const user = await requireUser();
    if (!numbers.length) throw new Error("Sélectionnez au moins une facture");
    const lot = await prisma.$transaction(async (tx) => {
      const invs = await tx.invoice.findMany({ where: { number: { in: numbers } } });
      if (invs.some((i) => i.stage !== "PREPARATION" || i.pendingService)) throw new Error("Toutes les factures doivent être en Préparation (acceptées)");
      const clients = new Set(invs.map((i) => i.clientName));
      if (clients.size > 1) throw new Error("Un Dossier Global ne peut contenir qu'un seul client GMS");
      if (!can(user, "PREPARATION")) throw new Error("Réservé au service Préparation Règlement");
      const year = new Date().getFullYear();
      const count = await tx.lot.count({ where: { number: { startsWith: `LOT-${year}-` } } });
      const lot = await tx.lot.create({
        data: { number: `LOT-${year}-${String(count + 1).padStart(4, "0")}`, client: invs[0].clientName, createdBy: user.name },
      });
      for (const inv of invs) {
        await tx.invoice.update({ where: { number: inv.number }, data: { lotId: lot.id } });
        await applyMove(tx, { ...inv, lotId: lot.id }, "LOT_ENVOYE", user, `Dossier global ${lot.number}`);
      }
      return lot;
    });
    refresh();
    return { ok: true, message: `Dossier global ${lot.number} créé` };
  } catch (e) { return fail(e); }
}

export async function markLotPaid(lotId: string): Promise<Result> {
  try {
    const user = await requireUser();
    if (!can(user, "PREPARATION")) throw new Error("Réservé au service Préparation Règlement");
    await prisma.$transaction(async (tx) => {
      const lot = await tx.lot.findUnique({ where: { id: lotId }, include: { invoices: true } });
      if (!lot || lot.status !== "ENVOYE") throw new Error("Lot introuvable ou déjà réglé");
      for (const inv of lot.invoices) if (inv.stage === "LOT_ENVOYE" && !inv.pendingService) await applyMove(tx, inv, "IMPUTATION", user, `Règlement reçu · ${lot.number}`);
      await tx.lot.update({ where: { id: lotId }, data: { status: "REGLE", paidAt: new Date() } });
    });
    refresh();
    return { ok: true, message: "Règlement reçu — lot transmis à l'Imputation" };
  } catch (e) { return fail(e); }
}

export async function acceptLot(lotId: string): Promise<Result> {
  const invs = await prisma.invoice.findMany({ where: { lotId, pendingService: { not: null } }, select: { number: true } });
  return acceptInvoices(invs.map((i) => i.number));
}

export async function confirmImputation(lotId: string): Promise<Result> {
  try {
    const user = await requireUser();
    if (!can(user, "IMPUTATION")) throw new Error("Réservé au service Imputation");
    await prisma.$transaction(async (tx) => {
      const lot = await tx.lot.findUnique({ where: { id: lotId }, include: { invoices: true } });
      if (!lot || lot.status !== "REGLE") throw new Error("Lot non réglé");
      if (lot.invoices.some((i) => i.pendingService)) throw new Error("Acceptez d'abord toutes les factures du lot");
      for (const inv of lot.invoices) if (inv.stage === "IMPUTATION") await applyMove(tx, inv, "IMPUTE", user, `Imputé dans Sage X3 · ${lot.number}`);
      await tx.lot.update({ where: { id: lotId }, data: { status: "IMPUTE", imputedAt: new Date() } });
    });
    refresh();
    return { ok: true, message: "Imputation confirmée — clôture au prochain import Sage X3" };
  } catch (e) { return fail(e); }
}

/* ------------------------------------------------------------- AUDIT */
export async function getAudit(number: string) {
  const inv = await prisma.invoice.findUnique({ where: { number: number.trim() }, include: { logs: { orderBy: { createdAt: "asc" } } } });
  if (!inv) return null;
  return {
    number: inv.number, clientName: inv.clientName, stage: inv.stage, responsible: inv.responsible, pendingService: inv.pendingService,
    balance: Number(inv.balance), createdAt: inv.createdAt.toISOString(), slaStart: inv.slaStart.toISOString(),
    logs: inv.logs.map((l) => ({ ...l, durationMs: l.durationMs == null ? null : Number(l.durationMs), createdAt: l.createdAt.toISOString() })),
  };
}
export type AuditDTO = NonNullable<Awaited<ReturnType<typeof getAudit>>>;

/* ------------------------------------------------------------- SETTINGS */
export async function saveRule(key: string, slaHours: number, capacity: number): Promise<Result> {
  try {
    const user = await requireUser();
    if (user.service !== "CONTROLLING") throw new Error("Réservé au Controlling");
    await prisma.slaRule.update({ where: { key }, data: { slaHours: Math.max(0, Math.round(slaHours)), capacity: Math.max(0, Math.round(capacity)) } });
    refresh();
    return { ok: true, message: "Règle enregistrée" };
  } catch (e) { return fail(e); }
}

export async function savePaymentMode(code: string, label: string, module: string): Promise<Result> {
  try {
    const user = await requireUser();
    if (user.service !== "CONTROLLING") throw new Error("Réservé au Controlling");
    const c = code.trim().toUpperCase();
    if (!c) throw new Error("Code requis");
    await prisma.paymentMode.upsert({ where: { code: c }, update: { label, module }, create: { code: c, label, module } });
    refresh();
    return { ok: true, message: `Mode ${c} → ${module}` };
  } catch (e) { return fail(e); }
}

export async function deletePaymentMode(code: string): Promise<Result> {
  try {
    const user = await requireUser();
    if (user.service !== "CONTROLLING") throw new Error("Réservé au Controlling");
    await prisma.paymentMode.delete({ where: { code } });
    refresh();
    return { ok: true, message: `Mode ${code} supprimé` };
  } catch (e) { return fail(e); }
}

/* ------------------------------------------------------------- IMPORT SAGE X3 */
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const COLS: Record<string, string[]> = {
  number: ["nfacture", "numfacture", "numerofacture", "nofacture", "facture", "npiece", "piece", "document"],
  date: ["datefacture", "datepiece", "date", "datecomptable"],
  dueDate: ["dateecheance", "echeance", "dateech"],
  clientCode: ["codeclient", "codetiers", "tiers", "clientcode"],
  clientName: ["raisonsociale", "nomclient", "intitule", "libelleclient", "client"],
  driver: ["chauffeur", "livreur", "tournee"],
  paymentMode: ["modedepaiement", "modepaiement", "modedereglement", "modereglement", "paiement"],
  amount: ["montantttc", "ttc", "montantfacture", "montant"],
  balance: ["solderestant", "resteapayer", "montantrestant", "solde", "reste", "nonregle"],
};

function num(v: unknown): number {
  if (typeof v === "number") return v;
  const s = String(v ?? "").replace(/[\s\u00a0\u202f]/g, "").replace(/TND/i, "");
  if (!s) return NaN;
  return Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
}
function toDate(v: unknown): Date | null {
  if (v instanceof Date && !isNaN(+v)) return v;
  if (typeof v === "number") return new Date(Math.round((v - 25569) * 864e5));
  const s = String(v ?? "").trim();
  const m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) return new Date(+(m[3].length === 2 ? "20" + m[3] : m[3]), +m[2] - 1, +m[1], 12);
  const d = new Date(s);
  return isNaN(+d) ? null : d;
}

export type ImportResult = { ok: boolean; error?: string; report?: { totalRows: number; added: number; removed: number; updated: number; duplicates: number; gms: number; divers: number; errors: number; removedAmount: number; unknownModes: string[] } };

export async function importSage(formData: FormData): Promise<ImportResult> {
  try {
    const user = await requireUser();
    if (!["CAISSE", "CONTROLLING"].includes(user.service)) throw new Error("L'import est réservé à la Caisse et au Controlling");
    const file = formData.get("file") as File | null;
    if (!file || !file.size) throw new Error("Aucun fichier reçu");
    const buf = Buffer.from(await file.arrayBuffer());
    const wb = XLSX.read(buf, { type: "buffer", cellDates: true, raw: false, codepage: 65001 });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "", raw: true });
    if (!rows.length) throw new Error("Le fichier est vide");

    const headers = Object.keys(rows[0]);
    const map: Record<string, string> = {};
    for (const [field, aliases] of Object.entries(COLS)) {
      for (const a of aliases) {
        const h = headers.find((h) => norm(h) === a) ?? headers.find((h) => norm(h).startsWith(a));
        if (h && !Object.values(map).includes(h)) { map[field] = h; break; }
      }
    }
    if (!map.number) throw new Error("Colonne « N° Facture » introuvable dans le fichier");
    if (!map.paymentMode) throw new Error("Colonne « Mode de paiement » introuvable");
    if (!map.amount && !map.balance) throw new Error("Colonne « Montant TTC » ou « Solde » introuvable");

    const modes = Object.fromEntries((await prisma.paymentMode.findMany()).map((m) => [m.code.toUpperCase(), m.module]));
    const unknownModes = new Set<string>();
    let errors = 0;
    const parsed = new Map<string, { date: Date; dueDate: Date | null; clientCode: string; clientName: string; driver: string; paymentMode: string; amount: number; balance: number }>();
    for (const r of rows) {
      const number = String(r[map.number] ?? "").trim();
      if (!number) continue;
      const amount = num(map.amount ? r[map.amount] : r[map.balance]);
      const balance = num(map.balance ? r[map.balance] : r[map.amount]);
      if (!Number.isFinite(amount) || !Number.isFinite(balance)) { errors++; continue; }
      const paymentMode = String(r[map.paymentMode] ?? "").trim().toUpperCase();
      if (!(paymentMode in modes)) unknownModes.add(paymentMode || "(vide)");
      parsed.set(number, {
        date: toDate(map.date ? r[map.date] : null) ?? new Date(),
        dueDate: map.dueDate ? toDate(r[map.dueDate]) : null,
        clientCode: String(map.clientCode ? r[map.clientCode] : "").trim(),
        clientName: String(map.clientName ? r[map.clientName] : "").trim(),
        driver: String(map.driver ? r[map.driver] : "").trim(),
        paymentMode, amount, balance,
      });
    }

    const report = await prisma.$transaction(async (tx) => {
      const existing = await tx.invoice.findMany({ select: { number: true, balance: true } });
      const existingMap = new Map(existing.map((e) => [e.number, Number(e.balance)]));
      // Règle 2 : suppression automatique des factures payées (zéro historique)
      const toRemove = existing.filter((e) => !parsed.has(e.number));
      const removedAmount = toRemove.reduce((s, e) => s + Number(e.balance), 0);
      if (toRemove.length) await tx.invoice.deleteMany({ where: { number: { in: toRemove.map((e) => e.number) } } });
      let added = 0, updated = 0, duplicates = 0, gms = 0, divers = 0;
      const now = new Date();
      for (const [number, p] of parsed) {
        if (existingMap.has(number)) {
          // Règle 3 : anti-doublon · Règle 4 : MAJ solde si paiement partiel
          duplicates++;
          const old = existingMap.get(number)!;
          if (p.balance < old - 0.0005) {
            updated++;
            await tx.invoice.update({ where: { number }, data: { balance: new Prisma.Decimal(p.balance.toFixed(3)) } });
            await tx.auditLog.create({ data: { invoiceNumber: number, action: "BALANCE_UPDATE", reason: `Solde ${old.toFixed(3)} → ${p.balance.toFixed(3)} TND`, userName: "Sage X3" } });
          }
          continue;
        }
        // Règle 1 : séparation par mode de paiement
        const module = modes[p.paymentMode] === "GMS" ? "GMS" : "DIVERS";
        module === "GMS" ? gms++ : divers++;
        added++;
        await tx.invoice.create({
          data: {
            number, date: p.date, dueDate: p.dueDate, clientCode: p.clientCode, clientName: p.clientName, driver: p.driver,
            paymentMode: p.paymentMode, amount: new Prisma.Decimal(p.amount.toFixed(3)), balance: new Prisma.Decimal(p.balance.toFixed(3)),
            module, stage: module === "GMS" ? "CAISSE_GMS" : "SHEET1", responsible: "CAISSE", slaStart: now,
            pendingService: module === "GMS" ? "CLASSEMENT" : null, pendingStage: module === "GMS" ? "CLASSEMENT" : null,
            logs: {
              create: [
                { action: "IMPORT", toService: "CAISSE", toStage: module === "GMS" ? "CAISSE_GMS" : "SHEET1", userName: user.name, reason: file.name },
                ...(module === "GMS" ? [{ action: "TRANSFER_REQUEST", fromService: "CAISSE", toService: "CLASSEMENT", fromStage: "CAISSE_GMS", toStage: "CLASSEMENT", userName: "Système", reason: "Transfert auto GMS" }] : []),
              ],
            },
          },
        });
      }
      const rep = { totalRows: parsed.size, added, removed: toRemove.length, updated, duplicates, gms, divers, errors, removedAmount };
      await tx.importReport.create({ data: { fileName: file.name, userName: user.name, ...rep, removedAmount: new Prisma.Decimal(removedAmount.toFixed(3)) } });
      return rep;
    }, { timeout: 120_000, maxWait: 20_000 });

    refresh();
    return { ok: true, report: { ...report, unknownModes: [...unknownModes] } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

