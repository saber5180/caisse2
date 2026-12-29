"use client";
import { useMemo, useState, useTransition } from "react";
import { useTheme } from "next-themes";
import clsx from "clsx";
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getPaginationRowModel,
  flexRender, type ColumnDef, type SortingState, type VisibilityState,
} from "@tanstack/react-table";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell, CartesianGrid } from "recharts";
import {
  Search, UploadCloud, FileSpreadsheet, FileText, Check, ArrowUpDown, ArrowUp, ArrowDown,
  Columns3, BarChart3, Boxes, Package, Download, Rows3, Rows4, Printer, Paperclip, Send, Truck, AlertTriangle,
} from "lucide-react";
import type { InvoiceDTO, StatementDTO } from "@/lib/data";
import type { SessionUser } from "@/lib/auth";
import { CLAIM_CODES, DEPARTMENTS, DEPT_ORDER, type DeptKey } from "@/lib/constants";
import { date, formatAxisTnd, int, tnd } from "@/lib/format";
import {
  collectStatementPayment, createConsolidatedInvoice, dispatchGeneralStatement,
  filingAction, manualDispatchInvoices, postStatementInSageX3, saveProcessingAudit,
  updateFilingCheckboxes,
} from "@/app/actions";
import {
  exportGeneralStatementPdf, exportGeneralStatementXlsx, exportHandoverSlipPdf,
  exportInvoicesPdf, exportUpdatedGlobalSheetXlsx,
} from "@/lib/exporters";
import { ClaimCodeBadge, CustomerBadge, DeptBadge, Empty, Modal, SlaPill, StatusBadge, WaiverBadge } from "./ui";
import InvoiceDrawer from "./InvoiceDrawer";
import ImportModal from "./ImportModal";
import { useToast } from "./Toast";

type Props = {
  dept: DeptKey;
  invoices: InvoiceDTO[];
  statements: StatementDTO[];
  user: SessionUser;
};

export default function DepartmentWorkspace({ dept, invoices, statements, user }: Props) {
  const [q, setQ] = useState("");
  const [subTab, setSubTab] = useState("all");
  const [openNo, setOpenNo] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [showCharts, setShowCharts] = useState(true);
  const [dense, setDense] = useState(true);
  const [colMenu, setColMenu] = useState(false);
  const [sorting, setSorting] = useState<SortingState>([{ id: "date", desc: true }]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({ paymentMode: false });
  const [dispatchTo, setDispatchTo] = useState<DeptKey>("FILING");
  const [brvDraft, setBrvDraft] = useState<Record<string, string>>({});
  const [collectModal, setCollectModal] = useState<StatementDTO | null>(null);
  const [collectMode, setCollectMode] = useState("TRAITE");
  const [collectRef, setCollectRef] = useState("");
  const [pending, start] = useTransition();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const toast = useToast();

  const meta = DEPARTMENTS[dept];
  const open = invoices.find((i) => i.number === openNo) ?? null;
  const sum = (a: InvoiceDTO[]) => a.reduce((s, i) => s + i.amount, 0);

  // Active department invoices (for DISPATCH, show all imported/routed flow so Dispatch supervises routing)
  const baseRows = useMemo(() => {
    if (dept === "DISPATCH") return invoices;
    return invoices.filter((i) => i.department === dept);
  }, [invoices, dept]);

  // Sub-tabs tailored per department
  const tabs = useMemo(() => {
    if (dept === "DISPATCH") {
      return [
        { k: "all", label: "Flux global", n: baseRows.length },
        { k: "IMPORTED", label: "En attente dispatch", n: baseRows.filter((i) => i.department === "DISPATCH").length },
        { k: "GMS", label: "Circuit GMS", n: baseRows.filter((i) => i.customerType === "GMS" && i.status !== "PAID_SETTLED").length },
        { k: "MISC", label: "Clients Divers", n: baseRows.filter((i) => i.customerType === "MISC" && i.status !== "PAID_SETTLED").length },
        { k: "PAID", label: "Payées / Soldées", n: baseRows.filter((i) => i.status === "PAID_SETTLED").length },
      ];
    }
    if (dept === "FILING") {
      return [
        { k: "all", label: "Tous GMS", n: baseRows.length },
        { k: "COMPLETE", label: "Complets (2/2)", n: baseRows.filter((i) => i.dechargeChecked && i.receptionChecked).length },
        { k: "INCOMPLETE", label: "Incomplets", n: baseRows.filter((i) => !i.dechargeChecked || !i.receptionChecked).length },
        { k: "ARCHIVED_HOLD", label: "Archivés (Attente)", n: baseRows.filter((i) => i.status === "ARCHIVED_HOLD").length },
      ];
    }
    if (dept === "COLLECTION") {
      return [
        { k: "all", label: "Tous Recouvrement", n: baseRows.length },
        { k: "MISC", label: "Clients Divers", n: baseRows.filter((i) => i.customerType === "MISC" && !i.isTicketResto).length },
        { k: "TR", label: "Ticket Resto (TR)", n: baseRows.filter((i) => i.isTicketResto).length },
        { k: "GMS", label: "GMS (Écarts / Non reçues)", n: baseRows.filter((i) => i.customerType === "GMS").length },
        { k: "NON_RECU", label: "Alertes Chauffeur", n: baseRows.filter((i) => i.driverAlert || i.physicalReturnStatus === "NON_RECU").length },
        { k: "WAIVER", label: "Dérogations", n: baseRows.filter((i) => i.waiverStatus !== "NONE").length },
      ];
    }
    if (dept === "CLAIMS") {
      return [
        { k: "all", label: "Toutes réclamations", n: baseRows.length },
        ...Object.keys(CLAIM_CODES).map((c) => ({ k: c, label: `${c} · ${CLAIM_CODES[c].label}`, n: baseRows.filter((i) => i.claimCode === c).length })),
      ];
    }
    if (dept === "PROCESSING") {
      return [
        { k: "all", label: "À auditer", n: baseRows.length },
        { k: "READY", label: "Prêtes à consolider", n: baseRows.filter((i) => i.lineAuditDone).length },
        { k: "PENDING_AUDIT", label: "Audit en cours", n: baseRows.filter((i) => !i.lineAuditDone).length },
        { k: "WAIVER", label: "Avec dérogation", n: baseRows.filter((i) => i.waiverStatus !== "NONE").length },
      ];
    }
    if (dept === "PAYMENT_PREP") {
      return [
        { k: "all", label: "Toutes GMS", n: baseRows.length },
        { k: "CONSOLIDATED", label: "À envoyer (Relevé)", n: baseRows.filter((i) => i.status === "CONSOLIDATED").length },
        { k: "PAYMENT_SENT", label: "Relevé envoyé (15j)", n: baseRows.filter((i) => i.status === "PAYMENT_SENT").length },
        { k: "LATE", label: "Délai dépassé", n: baseRows.filter((i) => i.sla.status === "late").length },
      ];
    }
    if (dept === "POSTING") {
      return [
        { k: "PENDING", label: "À imputer Sage X3", n: baseRows.filter((i) => i.status !== "PAID_SETTLED").length },
        { k: "PAID", label: "Imputées (Payées)", n: baseRows.filter((i) => i.status === "PAID_SETTLED").length },
        { k: "NO_RS_CERT", label: "Attest. RS manquante", n: baseRows.filter((i) => i.rsAmount > 0 && !i.rsCertificateReceived).length },
        { k: "all", label: "Tout historique", n: baseRows.length },
      ];
    }
    return [{ k: "all", label: "Toutes", n: baseRows.length }];
  }, [dept, baseRows]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return baseRows.filter((i) => {
      if (subTab !== "all") {
        if (dept === "DISPATCH") {
          if (subTab === "IMPORTED" && i.department !== "DISPATCH") return false;
          if (subTab === "GMS" && (i.customerType !== "GMS" || i.status === "PAID_SETTLED")) return false;
          if (subTab === "MISC" && (i.customerType !== "MISC" || i.status === "PAID_SETTLED")) return false;
          if (subTab === "PAID" && i.status !== "PAID_SETTLED") return false;
        } else if (dept === "FILING") {
          if (subTab === "COMPLETE" && !(i.dechargeChecked && i.receptionChecked)) return false;
          if (subTab === "INCOMPLETE" && (i.dechargeChecked && i.receptionChecked)) return false;
          if (subTab === "ARCHIVED_HOLD" && i.status !== "ARCHIVED_HOLD") return false;
        } else if (dept === "COLLECTION") {
          if (subTab === "MISC" && (i.customerType !== "MISC" || i.isTicketResto)) return false;
          if (subTab === "TR" && !i.isTicketResto) return false;
          if (subTab === "GMS" && i.customerType !== "GMS") return false;
          if (subTab === "NON_RECU" && !(i.driverAlert || i.physicalReturnStatus === "NON_RECU")) return false;
          if (subTab === "WAIVER" && i.waiverStatus === "NONE") return false;
        } else if (dept === "CLAIMS") {
          if (i.claimCode !== subTab) return false;
        } else if (dept === "PROCESSING") {
          if (subTab === "READY" && !i.lineAuditDone) return false;
          if (subTab === "PENDING_AUDIT" && i.lineAuditDone) return false;
          if (subTab === "WAIVER" && i.waiverStatus === "NONE") return false;
        } else if (dept === "PAYMENT_PREP") {
          if (subTab === "CONSOLIDATED" && i.status !== "CONSOLIDATED") return false;
          if (subTab === "PAYMENT_SENT" && i.status !== "PAYMENT_SENT") return false;
          if (subTab === "LATE" && i.sla.status !== "late") return false;
        } else if (dept === "POSTING") {
          if (subTab === "PENDING" && i.status === "PAID_SETTLED") return false;
          if (subTab === "PAID" && i.status !== "PAID_SETTLED") return false;
          if (subTab === "NO_RS_CERT" && !(i.rsAmount > 0 && !i.rsCertificateReceived)) return false;
        }
      }
      if (!s) return true;
      return [i.number, i.clientCode, i.clientName, i.driverName, i.driverCode, i.claimCode ?? "", i.statementNumber ?? "", i.remark]
        .some((v) => v.toLowerCase().includes(s));
    });
  }, [baseRows, subTab, dept, q]);

  const selected = filtered.filter((i) => sel.has(i.number));
  const toggle = (n: string) => setSel((s) => { const x = new Set(s); x.has(n) ? x.delete(n) : x.add(n); return x; });

  const act = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) =>
    start(async () => {
      const r = await fn();
      if (r.ok) { toast("success", r.message ?? "Enregistré"); setSel(new Set()); }
      else toast("error", r.error ?? "Erreur");
    });

  // 4 Department KPIs
  const kpis = useMemo(() => {
    const active = baseRows.filter((i) => i.status !== "PAID_SETTLED");
    const late = active.filter((i) => i.sla.status === "late");
    const waivers = active.filter((i) => i.waiverStatus === "PENDING" || i.waiverStatus === "APPROVED");

    if (dept === "DISPATCH") {
      const pendingDisp = baseRows.filter((i) => i.department === "DISPATCH");
      const paid = baseRows.filter((i) => i.status === "PAID_SETTLED");
      return [
        { label: "Total Portefeuille Actif", value: `${tnd(sum(active))} TND`, sub: `${int(active.length)} factures en cours`, tone: "blue" as const },
        { label: "En attente Dispatch", value: `${int(pendingDisp.length)} factures`, sub: `${tnd(sum(pendingDisp))} TND`, tone: pendingDisp.length ? "orange" as const : "slate" as const },
        { label: "Alertes / Retards SLA", value: `${int(late.length)} factures`, sub: `${tnd(sum(late))} TND`, tone: late.length ? "red" as const : "slate" as const },
        { label: "Payées / Soldées", value: `${tnd(sum(paid))} TND`, sub: `${int(paid.length)} factures clôturées`, tone: "green" as const },
      ];
    }
    if (dept === "FILING") {
      const ready = active.filter((i) => i.dechargeChecked && i.receptionChecked);
      const incomplete = active.filter((i) => !i.dechargeChecked || !i.receptionChecked);
      return [
        { label: "File Classement GMS", value: `${tnd(sum(active))} TND`, sub: `${int(active.length)} dossiers GMS`, tone: "blue" as const },
        { label: "Complets (Décharge + BRV)", value: `${int(ready.length)} dossiers`, sub: "Prêts → Traitement (Étape 5)", tone: "green" as const },
        { label: "Incomplets / Cachet manquant", value: `${int(incomplete.length)} dossiers`, sub: `${tnd(sum(incomplete))} TND`, tone: incomplete.length ? "orange" as const : "slate" as const },
        { label: "En retard SLA", value: `${int(late.length)} dossiers`, sub: `${tnd(sum(late))} TND`, tone: late.length ? "red" as const : "slate" as const },
      ];
    }
    if (dept === "COLLECTION") {
      const tr = active.filter((i) => i.isTicketResto);
      const drvAlerts = active.filter((i) => i.driverAlert || i.physicalReturnStatus === "NON_RECU");
      return [
        { label: "Encours Recouvrement", value: `${tnd(sum(active))} TND`, sub: `${int(active.length)} factures (GMS & Divers)`, tone: "blue" as const },
        { label: "Alertes Chauffeurs (NON_RECU)", value: `${int(drvAlerts.length)} factures`, sub: `${tnd(sum(drvAlerts))} TND`, tone: drvAlerts.length ? "red" as const : "slate" as const },
        { label: "File Ticket Resto (TR)", value: `${tnd(sum(tr))} TND`, sub: `${int(tr.length)} dossiers TR`, tone: "purple" as const },
        { label: "Dérogations Commerciales", value: `${int(waivers.length)} dossiers`, sub: `${active.filter((i) => i.waiverStatus === "PENDING").length} en attente Controlling`, tone: "orange" as const },
      ];
    }
    if (dept === "CLAIMS") {
      const readyToClose = active.filter((i) => i.claimFormReceived && i.signedInvoiceCopyReceived);
      const totalCn = active.reduce((s, i) => s + i.creditNoteAmount, 0);
      return [
        { label: "Réclamations ouvertes", value: `${tnd(sum(active))} TND`, sub: `${int(active.length)} anomalies actives`, tone: "red" as const },
        { label: "Dossiers complets (2/2 pièces)", value: `${int(readyToClose.length)} prêts`, sub: "Fiche + Facture signée & cachetée", tone: "green" as const },
        { label: "Avoirs saisis", value: `${tnd(totalCn)} TND`, sub: `${active.filter((i) => i.creditNoteAmount > 0).length} avoirs`, tone: "purple" as const },
        { label: "Retards SLA", value: `${int(late.length)} dossiers`, sub: `${tnd(sum(late))} TND`, tone: late.length ? "orange" as const : "slate" as const },
      ];
    }
    if (dept === "PROCESSING") {
      const ready = active.filter((i) => i.lineAuditDone);
      return [
        { label: "Encours Traitement GMS", value: `${tnd(sum(active))} TND`, sub: `${int(active.length)} factures à auditer`, tone: "blue" as const },
        { label: "Auditées (Prêtes à consolider)", value: `${int(ready.length)} factures`, sub: `${tnd(sum(ready))} TND`, tone: "green" as const },
        { label: "Dérogations actives", value: `${int(waivers.length)} factures`, sub: "Montant / délai aménagé", tone: "purple" as const },
        { label: "Retards SLA", value: `${int(late.length)} factures`, sub: `${tnd(sum(late))} TND`, tone: late.length ? "red" as const : "slate" as const },
      ];
    }
    if (dept === "PAYMENT_PREP") {
      const sent = active.filter((i) => i.status === "PAYMENT_SENT");
      const activeSt = statements.filter((s) => s.status === "CONSOLIDATED" || s.status === "DISPATCHED");
      return [
        { label: "Encours Préparation Règlement", value: `${tnd(sum(active))} TND`, sub: `${int(active.length)} factures GMS`, tone: "blue" as const },
        { label: "Relevés Généraux actifs", value: `${int(activeSt.length)} dossiers`, sub: `${activeSt.filter((s) => s.status === "DISPATCHED").length} en compte à rebours 15j`, tone: "purple" as const },
        { label: "En attente Traite / Chèque", value: `${tnd(sum(sent))} TND`, sub: `${int(sent.length)} factures envoyées`, tone: "orange" as const },
        { label: "Échéance 15j dépassée", value: `${int(late.length)} factures`, sub: `${tnd(sum(late))} TND`, tone: late.length ? "red" as const : "slate" as const },
      ];
    }
    // POSTING
    const pendingPost = baseRows.filter((i) => i.status !== "PAID_SETTLED");
    const posted = baseRows.filter((i) => i.status === "PAID_SETTLED");
    const totalRs = pendingPost.reduce((s, i) => s + i.rsAmount, 0);
    return [
      { label: "À imputer dans Sage X3", value: `${tnd(sum(pendingPost))} TND`, sub: `${int(pendingPost.length)} factures GMS`, tone: "blue" as const },
      { label: "Retenues Source (RS) en attente", value: `${tnd(totalRs)} TND`, sub: `${pendingPost.filter((i) => i.rsAmount > 0 && !i.rsCertificateReceived).length} attestations manquantes`, tone: "orange" as const },
      { label: "Factures Imputées (Soldées)", value: `${tnd(sum(posted))} TND`, sub: `${int(posted.length)} factures clôturées`, tone: "green" as const },
      { label: "Retards Imputation", value: `${int(late.length)} factures`, sub: `${tnd(sum(late))} TND`, tone: late.length ? "red" as const : "slate" as const },
    ];
  }, [dept, baseRows, statements]);

  // Chart data
  const chartData = useMemo(() => {
    if (dept === "DISPATCH") {
      return DEPT_ORDER.filter((d) => d !== "CONTROLLING").map((d) => {
        const rows = invoices.filter((i) => i.department === d && i.status !== "PAID_SETTLED");
        return { name: DEPARTMENTS[d].short, amount: Math.round(sum(rows)), count: rows.length };
      });
    }
    const byClient = new Map<string, { name: string; amount: number; count: number }>();
    for (const i of baseRows.filter((r) => r.status !== "PAID_SETTLED")) {
      const k = i.clientName || i.clientCode || "Inconnu";
      const cur = byClient.get(k) ?? { name: k.slice(0, 18), amount: 0, count: 0 };
      cur.amount += i.amount;
      cur.count += 1;
      byClient.set(k, cur);
    }
    return [...byClient.values()].sort((a, b) => b.amount - a.amount).slice(0, 8).map((x) => ({ ...x, amount: Math.round(x.amount) }));
  }, [dept, invoices, baseRows]);

  const visibleStatements = useMemo(() => {
    if (dept === "PAYMENT_PREP") return statements.filter((s) => s.status === "CONSOLIDATED" || s.status === "DISPATCHED");
    if (dept === "POSTING") return statements.filter((s) => s.status === "PAYMENT_COLLECTED" || s.status === "POSTED");
    return [];
  }, [dept, statements]);

  // Consolidation validation (Step 5)
  const canConsolidate = dept === "PROCESSING" && selected.length > 0 && selected.every((i) => i.department === "PROCESSING");
  const consolidateClients = new Set(selected.map((i) => i.clientCode || i.clientName));

  // TanStack Table Columns
  const columns = useMemo<ColumnDef<InvoiceDTO>[]>(() => {
    const cols: ColumnDef<InvoiceDTO>[] = [
      {
        id: "select",
        enableSorting: false,
        enableHiding: false,
        header: () => (
          <input type="checkbox" className="size-3.5 accent-[#1E3A8A]"
            checked={filtered.length > 0 && filtered.every((i) => sel.has(i.number))}
            onChange={(e) => setSel(e.target.checked ? new Set(filtered.map((i) => i.number)) : new Set())} />
        ),
        cell: ({ row }) => (
          <input type="checkbox" className="size-3.5 accent-[#1E3A8A]"
            checked={sel.has(row.original.number)}
            onClick={(e) => e.stopPropagation()}
            onChange={() => toggle(row.original.number)} />
        ),
      },
      {
        accessorKey: "number",
        header: "NUM_FACTURE",
        cell: ({ row }) => {
          const i = row.original;
          return (
            <div className="flex items-center gap-1.5">
              {i.sla.status === "late" && <span className="size-1.5 shrink-0 rounded-full bg-rose-600" />}
              <div>
                <div className="flex items-center gap-1.5 font-mono text-[12px] font-semibold text-slate-950 dark:text-slate-100">
                  {i.number}
                  {i.attachmentCount > 0 && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-slate-100 px-1 text-[10px] font-normal text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <Paperclip className="size-2.5" />{i.attachmentCount}
                    </span>
                  )}
                </div>
                {i.statementNumber && <div className="text-[10px] font-medium text-purple-700 dark:text-purple-400">{i.statementNumber}</div>}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "date",
        header: "Date / Éch.",
        cell: ({ row }) => (
          <div className="num text-[11.5px] leading-tight">
            <div className="text-slate-900 dark:text-slate-100">{date(row.original.date)}</div>
            <div className="text-[10.5px] text-slate-400 dark:text-slate-500">
              {date(row.original.waiverStatus === "APPROVED" && row.original.waiverDueDate ? row.original.waiverDueDate : row.original.dueDate)}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "clientName",
        header: "Client",
        cell: ({ row }) => (
          <div className="max-w-[200px]">
            <div className="truncate text-[12.5px] font-semibold text-slate-900 dark:text-slate-100">{row.original.clientName}</div>
            <div className="mt-0.5 flex items-center gap-1.5">
              <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500">{row.original.clientCode}</span>
              <CustomerBadge type={row.original.customerType} isTicketResto={row.original.isTicketResto} />
            </div>
          </div>
        ),
      },
      {
        accessorKey: "driverName",
        header: "Chauffeur",
        cell: ({ row }) => {
          const i = row.original;
          return (
            <div className="text-[11.5px]">
              <div className="flex items-center gap-1 font-medium text-slate-800 dark:text-slate-200">
                {i.physicalReturnStatus === "NON_RECU" && <AlertTriangle className="size-3 shrink-0 text-rose-600 dark:text-rose-400" />}
                <span>{i.driverName || "—"}</span>
              </div>
              <div className="text-[10px] text-slate-400 dark:text-slate-500">
                {i.driverCode}{i.physicalReturnStatus === "NON_RECU" && <span className="ml-1 font-bold text-rose-600 dark:text-rose-400">NON_RECU</span>}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "amount",
        header: "Montant TTC",
        cell: ({ row }) => {
          const i = row.original;
          return (
            <div className="text-right font-mono num">
              <div className="text-[12.5px] font-semibold text-slate-950 dark:text-white">{tnd(i.amount)}</div>
              {i.waiverStatus === "APPROVED" && i.waiverAmount != null && (
                <div className="text-[10px] font-medium text-purple-700 dark:text-purple-400">Dérog. {tnd(i.waiverAmount)}</div>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "remark",
        header: "Remarque / Note",
        cell: ({ row }) => (
          <div className="max-w-[180px] truncate text-[11.5px] text-slate-600 dark:text-slate-400" title={row.original.remark}>
            {row.original.remark || "—"}
          </div>
        ),
      },
      {
        accessorKey: "paymentMode",
        header: "Mode X3",
        cell: ({ row }) => <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10.5px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">{row.original.paymentMode || "—"}</span>,
      },
    ];

    // Inline Excel-like columns specific to each department
    if (dept === "FILING") {
      cols.push({
        id: "filingChecks",
        header: "Décharge / BRV (éditable)",
        enableSorting: false,
        cell: ({ row }) => {
          const i = row.original;
          return (
            <div className="flex items-center gap-3 text-[11.5px]" onClick={(e) => e.stopPropagation()}>
              <label className="flex cursor-pointer items-center gap-1 font-medium">
                <input type="checkbox" checked={i.dechargeChecked} disabled={pending}
                  onChange={(e) => act(() => updateFilingCheckboxes(i.number, e.target.checked, i.receptionChecked))}
                  className="size-3.5 accent-[#1E3A8A]" />
                Déch.
              </label>
              <label className="flex cursor-pointer items-center gap-1 font-medium">
                <input type="checkbox" checked={i.receptionChecked} disabled={pending}
                  onChange={(e) => act(() => updateFilingCheckboxes(i.number, i.dechargeChecked, e.target.checked))}
                  className="size-3.5 accent-[#1E3A8A]" />
                BRV
              </label>
            </div>
          );
        },
      });
    }

    if (dept === "CLAIMS") {
      cols.push({
        id: "claimMeta",
        header: "Code X3 & 2 Pièces",
        cell: ({ row }) => {
          const i = row.original;
          const cnt = (i.claimFormReceived ? 1 : 0) + (i.signedInvoiceCopyReceived ? 1 : 0);
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              <ClaimCodeBadge code={i.claimCode} label={i.claimLabel} />
              <span className={clsx("rounded border px-1.5 py-0.5 text-[10px] font-semibold",
                cnt === 2 ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300" : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300")}>
                {cnt}/2 pièces
              </span>
            </div>
          );
        },
      });
    }

    if (dept === "PROCESSING") {
      cols.push({
        accessorKey: "brvAmount",
        header: "BRV (éditable)",
        cell: ({ row }) => {
          const i = row.original;
          const val = brvDraft[i.number] ?? (i.brvAmount != null ? String(i.brvAmount) : "");
          return (
            <input
              value={val}
              placeholder="Saisir BRV…"
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => setBrvDraft((d) => ({ ...d, [i.number]: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.stopPropagation();
                const n = Number(val.replace(",", "."));
                if (!Number.isFinite(n) || n < 0) return toast("error", "Montant BRV invalide");
                act(() => saveProcessingAudit(i.number, n, Math.abs(i.amount - n) < 0.001));
              }}
              className="w-24 rounded border border-slate-300 bg-white px-2 py-0.5 text-right text-[12px] font-medium num focus:border-[#1E3A8A] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-blue-500"
            />
          );
        },
      });
    }

    if (dept === "POSTING") {
      cols.push({
        id: "rsNet",
        header: "RS / Avoir / Net",
        cell: ({ row }) => {
          const i = row.original;
          const net = i.netAmountReceived ?? Math.max(0, i.amount - i.rsAmount - i.creditNoteAmount);
          return (
            <div className="text-right text-[11px] num">
              <div className="font-semibold text-emerald-800 dark:text-emerald-400">Net {tnd(net)}</div>
              <div className="text-slate-500 dark:text-slate-400">
                RS {tnd(i.rsAmount)} {i.rsAmount > 0 && (i.rsCertificateReceived ? "✓" : <span className="font-bold text-rose-600 dark:text-rose-400">Attest.?</span>)}
                {i.creditNoteAmount > 0 && ` · Av. ${tnd(i.creditNoteAmount)}`}
              </div>
            </div>
          );
        },
      });
    }

    if (dept === "DISPATCH") {
      cols.push({
        accessorKey: "department",
        header: "Département",
        cell: ({ row }) => <DeptBadge dept={row.original.department} />,
      });
    }

    cols.push(
      {
        accessorKey: "status",
        header: "Statut & Dérogation",
        cell: ({ row }) => {
          const i = row.original;
          return (
            <div className="flex flex-wrap items-center gap-1">
              <StatusBadge status={i.status} />
              <WaiverBadge status={i.waiverStatus} />
              {dept !== "CLAIMS" && <ClaimCodeBadge code={i.claimCode} />}
            </div>
          );
        },
      },
      {
        id: "sla",
        accessorFn: (r) => r.sla.remainingDays ?? 9999,
        header: dept === "PAYMENT_PREP" ? "Compte 15j" : "Délai / SLA",
        cell: ({ row }) => <SlaPill sla={row.original.sla} />,
      },
      {
        id: "action",
        enableSorting: false,
        enableHiding: false,
        header: () => <span className="block text-right">Action</span>,
        cell: ({ row }) => {
          const i = row.original;
          if (dept === "FILING") {
            const ready = (i.dechargeChecked && i.receptionChecked) || (i.waiverStatus === "APPROVED" && i.waiverReason === "NO_STAMP_AUTH");
            return (
              <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                {ready ? (
                  <button disabled={pending} onClick={() => act(() => filingAction(i.number, "TO_PROCESSING"))} className="btn-success px-2 py-1 text-[11px]">
                    → Traitement
                  </button>
                ) : (
                  <button disabled={pending} onClick={() => act(() => filingAction(i.number, "TO_COLLECTION"))} className="btn-warning px-2 py-1 text-[11px]">
                    → Recouvr.
                  </button>
                )}
              </div>
            );
          }
          return (
            <div className="text-right">
              <span className="inline-flex rounded border border-slate-200 bg-white px-2 py-0.5 text-[11.5px] font-medium text-slate-700 group-hover:border-[#1E3A8A] group-hover:bg-[#1E3A8A] group-hover:text-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:group-hover:border-blue-500 dark:group-hover:bg-blue-600 dark:group-hover:text-white">
                {i.status === "PAID_SETTLED" ? "Voir" : dept === "COLLECTION" && i.customerType === "MISC" ? "Caisse / Suivi" : "Traiter"}
              </span>
            </div>
          );
        },
      }
    );

    return cols;
  }, [filtered, sel, dept, pending, brvDraft]); // eslint-disable-line

  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting, columnVisibility },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 50 } },
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <div className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400">{meta.scope}</div>
          <h1 className="mt-0.5 text-xl font-bold tracking-tight text-slate-950 dark:text-white">{meta.label}</h1>
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400">{meta.desc}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setShowCharts((v) => !v)} className="btn-ghost">
            <BarChart3 className="size-3.5" />{showCharts ? "Masquer graphique" : "Graphique"}
          </button>
          <button onClick={() => exportUpdatedGlobalSheetXlsx(filtered, `FactoTrack_${meta.slug}`)} className="btn-ghost">
            <FileSpreadsheet className="size-3.5 text-emerald-700 dark:text-emerald-400" />Export Sheet (.xlsx)
          </button>
          <button onClick={() => exportInvoicesPdf(filtered, meta.label)} className="btn-ghost">
            <FileText className="size-3.5 text-rose-700 dark:text-rose-400" />PDF
          </button>
          {(dept === "DISPATCH" || user.department === "CONTROLLING") && (
            <button onClick={() => setImportOpen(true)} className="btn-primary">
              <UploadCloud className="size-3.5" />Importer Excel Sage X3
            </button>
          )}
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className={clsx("card border-t-2 p-4 transition-colors duration-150",
            k.tone === "red" && "border-t-rose-600 border-rose-200 bg-rose-50/30 dark:border-t-rose-500 dark:border-rose-500/30 dark:bg-rose-500/10",
            k.tone === "orange" && "border-t-amber-500 border-amber-200 bg-amber-50/30 dark:border-t-amber-400 dark:border-amber-500/30 dark:bg-amber-500/10",
            k.tone === "purple" && "border-t-purple-600 border-purple-200 bg-purple-50/30 dark:border-t-purple-500 dark:border-purple-500/30 dark:bg-purple-500/10",
            k.tone === "green" && "border-t-emerald-600 dark:border-t-emerald-500",
            k.tone === "blue" && "border-t-[#0F265C] dark:border-t-blue-500",
            k.tone === "slate" && "border-t-slate-400 dark:border-t-slate-600")}>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{k.label}</div>
            <div className={clsx("mt-1.5 font-mono text-2xl font-bold tracking-tight num",
              k.tone === "red" ? "text-rose-700 dark:text-rose-400" : k.tone === "green" ? "text-emerald-700 dark:text-emerald-400" : k.tone === "purple" ? "text-purple-800 dark:text-purple-300" : k.tone === "blue" ? "text-[#0F265C] dark:text-blue-400" : "text-slate-950 dark:text-white")}>
              {k.value}
            </div>
            <div className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400 num">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Clean Recharts Financial Summary */}
      {showCharts && chartData.length > 0 && (
        <div className="card p-4">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <h2 className="text-[13px] font-bold text-slate-950 dark:text-white">
                {dept === "DISPATCH" ? "Répartition des encours actifs par département (TND)" : `Top clients en encours — ${meta.short} (TND)`}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Montant TTC cumulé en Dinars Tunisiens</p>
            </div>
          </div>
          <div className="h-[180px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? "#1e293b" : "#f1f5f9"} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: isDark ? "#94a3b8" : "#64748b" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: isDark ? "#94a3b8" : "#64748b" }} axisLine={false} tickLine={false} tickFormatter={(v) => formatAxisTnd(Number(v))} width={54} />
                <Tooltip
                  cursor={{ fill: isDark ? "rgba(30,41,59,0.5)" : "#f8fafc" }}
                  contentStyle={{
                    borderRadius: 6,
                    border: isDark ? "1px solid #334155" : "1px solid #e2e8f0",
                    backgroundColor: isDark ? "#0f172a" : "#ffffff",
                    color: isDark ? "#f8fafc" : "#0f172a",
                    fontSize: 12,
                  }}
                  formatter={(v) => [`${tnd(Number(v ?? 0))} TND`, "Encours"]}
                />
                <Bar dataKey="amount" radius={[4, 4, 0, 0]} maxBarSize={40}>
                  {chartData.map((d, idx) => (
                    <Cell key={d.name} fill={idx === 0 ? (isDark ? "#F59E0B" : "#D4AF37") : (isDark ? "#3B82F6" : "#0F265C")} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Step 6 & Step 7: Consolidated Statements / General Statements Panel */}
      {(dept === "PAYMENT_PREP" || dept === "POSTING") && (
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center gap-2">
              <Boxes className="size-4 text-[#1E3A8A] dark:text-blue-400" />
              <h2 className="text-[13px] font-bold text-slate-950 dark:text-white">
                {dept === "PAYMENT_PREP" ? "Factures Consolidées & Relevés Généraux (Compte à rebours 15j)" : "Relevés GMS collectés à imputer dans Sage X3"}
              </h2>
            </div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 num">{visibleStatements.length} dossier(s)</span>
          </div>
          <div className="scroll-thin flex gap-3 overflow-x-auto p-4">
            {visibleStatements.length === 0 && (
              <div className="py-4 text-xs text-slate-500 dark:text-slate-400">Aucun dossier consolidé dans cette étape.</div>
            )}
            {visibleStatements.map((st) => {
              const daysElapsed = st.dispatchedAt ? Math.floor((Date.now() - +new Date(st.dispatchedAt)) / 864e5) : 0;
              return (
                <div key={st.id} className="w-80 shrink-0 rounded-lg border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono text-xs font-bold text-[#1E3A8A] dark:text-blue-400">{st.number}</div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{st.clientName}</div>
                    </div>
                    <span className={clsx("rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase",
                      st.status === "CONSOLIDATED" ? "border-blue-200 bg-blue-50 text-[#1E3A8A] dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300"
                        : st.status === "DISPATCHED" ? "border-purple-200 bg-purple-50 text-purple-800 dark:border-purple-500/30 dark:bg-purple-500/15 dark:text-purple-300"
                        : st.status === "PAYMENT_COLLECTED" ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                        : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300")}>
                      {st.status === "CONSOLIDATED" ? "Consolidé" : st.status === "DISPATCHED" ? "Envoyé (15j)" : st.status === "PAYMENT_COLLECTED" ? "À imputer X3" : "Imputé"}
                    </span>
                  </div>
                  <div className="mt-2 flex items-baseline justify-between num">
                    <span className="text-lg font-bold text-slate-950 dark:text-white">{tnd(st.totalGross)} <span className="text-xs font-normal text-slate-400">TND</span></span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">{st.count} facture(s)</span>
                  </div>
                  {st.status === "DISPATCHED" && (
                    <div className="mt-2">
                      <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 num">
                        <span>Compte à rebours 15j</span>
                        <span className={daysElapsed > 15 ? "font-bold text-rose-600 dark:text-rose-400" : "font-semibold text-purple-700 dark:text-purple-400"}>J+{daysElapsed} / 15</span>
                      </div>
                      <div className="mt-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800">
                        <div className={clsx("h-full rounded-full", daysElapsed > 15 ? "bg-rose-600" : daysElapsed >= 11 ? "bg-amber-500" : "bg-[#1E3A8A] dark:bg-blue-500")}
                          style={{ width: `${Math.min(100, Math.max(6, (daysElapsed / 15) * 100))}%` }} />
                      </div>
                    </div>
                  )}
                  {st.paymentRef && <div className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-400">Instrument : <b className="text-slate-900 dark:text-slate-200">{st.paymentMode}</b> · Réf : <b className="font-mono text-slate-900 dark:text-slate-200">{st.paymentRef}</b></div>}

                  <div className="mt-3 flex gap-1.5">
                    <button onClick={() => exportGeneralStatementPdf(st)} className="btn-ghost flex-1 py-1 text-[11.5px]"><Printer className="size-3 text-[#1E3A8A] dark:text-blue-400" />Relevé PDF</button>
                    <button onClick={() => exportGeneralStatementXlsx(st)} className="btn-ghost flex-1 py-1 text-[11.5px]"><Download className="size-3 text-emerald-700 dark:text-emerald-400" />Excel</button>
                  </div>

                  {dept === "PAYMENT_PREP" && st.status === "CONSOLIDATED" && (
                    <button disabled={pending} onClick={() => act(() => dispatchGeneralStatement(st.id, 15))} className="btn-primary mt-2 w-full py-1.5 text-xs">
                      <Send className="size-3.5" />Envoyer Relevé Général (Démarrer 15j)
                    </button>
                  )}
                  {dept === "PAYMENT_PREP" && st.status === "DISPATCHED" && (
                    <button disabled={pending} onClick={() => { setCollectModal(st); setCollectMode("TRAITE"); setCollectRef(""); }} className="btn-success mt-2 w-full py-1.5 text-xs">
                      <Check className="size-3.5" />Traite / Chèque reçu → Étape 7
                    </button>
                  )}
                  {dept === "POSTING" && st.status === "PAYMENT_COLLECTED" && (
                    <button disabled={pending} onClick={() => act(() => postStatementInSageX3(st.id))} className="btn-success mt-2 w-full py-1.5 text-xs">
                      <Check className="size-3.5" />Imputer tout le relevé → Soldé
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Excel-like TanStack Data Grid */}
      <div className="card overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-2.5 dark:border-slate-800">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Recherche instantanée : NUM_FACTURE, client, chauffeur, code réclamation, lot…" className="input pl-8" />
          </div>
          <button onClick={() => setDense((d) => !d)} className="btn-ghost px-2.5">
            {dense ? <Rows4 className="size-3.5" /> : <Rows3 className="size-3.5" />}
            <span className="hidden sm:inline">{dense ? "Compact" : "Confort"}</span>
          </button>
          <div className="relative">
            <button onClick={() => setColMenu((v) => !v)} className="btn-ghost px-2.5"><Columns3 className="size-3.5" />Colonnes</button>
            {colMenu && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setColMenu(false)} />
                <div className="absolute right-0 z-30 mt-1.5 w-48 rounded-md border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                  {table.getAllLeafColumns().filter((c) => c.getCanHide()).map((col) => (
                    <label key={col.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800">
                      <input type="checkbox" checked={col.getIsVisible()} onChange={col.getToggleVisibilityHandler()} className="size-3.5 accent-[#1E3A8A]" />
                      {typeof col.columnDef.header === "string" ? col.columnDef.header : col.id}
                    </label>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="scroll-thin flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50/70 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-950/60">
          {tabs.map((t) => (
            <button key={t.k} onClick={() => setSubTab(t.k)}
              className={clsx("flex shrink-0 items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition",
                subTab === t.k ? "bg-[#0F265C] text-white dark:bg-blue-600" : "text-slate-600 hover:bg-slate-200/70 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100")}>
              {t.label}
              <span className={clsx("rounded px-1 text-[10.5px] num", subTab === t.k ? "bg-white/20" : "bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300")}>{t.n}</span>
            </button>
          ))}
        </div>

        {/* Bulk Action Bar */}
        {selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-amber-400/40 bg-[#0F265C] px-4 py-2 text-xs text-white dark:border-blue-500/40 dark:bg-blue-700">
            <span className="font-semibold">{selected.length} sélectionnée(s)</span>
            <span className="text-blue-200 num">· {tnd(sum(selected))} TND</span>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <button
                onClick={() => exportHandoverSlipPdf(selected, meta.short, dept === "DISPATCH" ? DEPARTMENTS[dispatchTo].short : "Service Destinataire", user.fullName)}
                className="btn bg-white/15 py-1 text-xs text-white hover:bg-white/25"
              >
                <Printer className="size-3.5" />Bordereau Passation PDF
              </button>

              {(dept === "DISPATCH" || user.department === "CONTROLLING") && (
                <>
                  <select value={dispatchTo} onChange={(e) => setDispatchTo(e.target.value as DeptKey)} className="rounded bg-white px-2 py-1 text-xs font-medium text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                    {DEPT_ORDER.filter((k) => k !== "CONTROLLING").map((k) => <option key={k} value={k}>→ {DEPARTMENTS[k].short}</option>)}
                  </select>
                  <button disabled={pending} onClick={() => act(() => manualDispatchInvoices(selected.map((i) => i.number), dispatchTo))} className="btn bg-white py-1 text-xs font-semibold text-[#0F265C] hover:bg-blue-50">
                    Dispatcher en masse
                  </button>
                </>
              )}

              {canConsolidate && (
                <button
                  disabled={pending || consolidateClients.size > 1}
                  onClick={() => act(() => createConsolidatedInvoice(selected.map((i) => i.number)))}
                  className="btn bg-emerald-500 py-1 text-xs font-semibold text-white hover:bg-emerald-600"
                >
                  <Package className="size-3.5" />
                  {consolidateClients.size > 1 ? "Sélectionnez un seul client GMS" : `Créer Facture Consolidée (${selected.length})`}
                </button>
              )}

              <button onClick={() => setSel(new Set())} className="px-1.5 text-blue-200 hover:text-white">Effacer</button>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="scroll-thin max-h-[600px] overflow-auto">
          <table className="w-full border-collapse text-left">
            <thead className="sticky top-0 z-10 bg-slate-50 shadow-[inset_0_-1px_0_#e2e8f0] dark:bg-slate-950 dark:shadow-[inset_0_-1px_0_#1e293b]">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((h) => {
                    const sorted = h.column.getIsSorted();
                    return (
                      <th key={h.id}
                        onClick={h.column.getCanSort() ? h.column.getToggleSortingHandler() : undefined}
                        className={clsx("whitespace-nowrap border-r border-slate-200/70 px-3 py-2 text-[10.5px] font-bold uppercase tracking-wider text-slate-500 last:border-r-0 dark:border-slate-800 dark:text-slate-400",
                          h.column.getCanSort() && "cursor-pointer select-none hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-900 dark:hover:text-slate-200")}>
                        <div className={clsx("flex items-center gap-1", h.id === "amount" || h.id === "brvAmount" || h.id === "rsNet" ? "justify-end" : "")}>
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          {h.column.getCanSort() && (
                            sorted === "asc" ? <ArrowUp className="size-3 text-[#0F265C] dark:text-blue-400" />
                              : sorted === "desc" ? <ArrowDown className="size-3 text-[#0F265C] dark:text-blue-400" />
                              : <ArrowUpDown className="size-3 text-slate-300 dark:text-slate-600" />
                          )}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800/80 dark:bg-slate-900">
              {table.getRowModel().rows.map((row) => {
                const i = row.original;
                return (
                  <tr key={row.id} onClick={() => setOpenNo(i.number)}
                    className={clsx("group cursor-pointer transition-colors hover:bg-blue-50/40 dark:hover:bg-slate-800/50",
                      sel.has(i.number) && "bg-blue-50/70 dark:bg-blue-500/15",
                      i.sla.status === "late" && "bg-rose-50/35 hover:bg-rose-50/60 dark:bg-rose-500/10 dark:hover:bg-rose-500/20")}>
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className={clsx("border-r border-slate-100 px-3 last:border-r-0 dark:border-slate-800/80", dense ? "py-1.5" : "py-2.5")}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && <Empty title="Aucune facture dans cette file" text="Changez d'onglet ou attendez l'import Sage X3." />}
        </div>

        {/* Footer Summary + Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/80 px-4 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
          <div className="flex items-center gap-4 num">
            <span><b className="text-slate-900 dark:text-slate-100">{int(filtered.length)}</b> facture(s)</span>
            <span>Total TTC affiché : <b className="font-mono text-[#0F265C] dark:text-blue-400">{tnd(sum(filtered))} TND</b></span>
          </div>
          <div className="flex items-center gap-2">
            <select value={table.getState().pagination.pageSize} onChange={(e) => table.setPageSize(Number(e.target.value))}
              className="rounded border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
              {[25, 50, 100, 500].map((n) => <option key={n} value={n}>{n} / page</option>)}
            </select>
            <span className="num">Page {table.getState().pagination.pageIndex + 1} / {Math.max(1, table.getPageCount())}</span>
            <button onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} className="btn-ghost px-2 py-1 text-xs">Préc.</button>
            <button onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} className="btn-ghost px-2 py-1 text-xs">Suiv.</button>
          </div>
        </div>
      </div>

      {/* Collect Payment Modal (Step 6 -> Step 7) */}
      <Modal open={!!collectModal} onClose={() => setCollectModal(null)}>
        {collectModal && (
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-950 dark:text-white">Encaissement Traite / Chèque — {collectModal.number}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{collectModal.clientName} · {collectModal.count} factures · {tnd(collectModal.totalGross)} TND</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Instrument reçu</label>
                <select value={collectMode} onChange={(e) => setCollectMode(e.target.value)} className="input mt-1">
                  <option value="TRAITE">Traite (Effet)</option>
                  <option value="CHEQUE">Chèque</option>
                  <option value="VIREMENT">Virement</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">N° Traite / Chèque</label>
                <input value={collectRef} onChange={(e) => setCollectRef(e.target.value)} placeholder="ex. TRT-2026-9912" className="input mt-1" />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <button onClick={() => setCollectModal(null)} className="btn-ghost">Annuler</button>
              <button disabled={pending} onClick={() => { act(() => collectStatementPayment(collectModal.id, collectMode, collectRef)); setCollectModal(null); }} className="btn-success">
                <Truck className="size-3.5" />Confirmer &amp; Transférer à l&apos;Imputation (Étape 7)
              </button>
            </div>
          </div>
        )}
      </Modal>

      <InvoiceDrawer inv={open} user={user} onClose={() => setOpenNo(null)} />
      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
}

