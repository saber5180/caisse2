"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import clsx from "clsx";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  CartesianGrid,
} from "recharts";
import {
  Archive,
  ArrowRight,
  BarChart3,
  Building2,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Layers,
  Lock,
  Paperclip,
  Printer,
  Save,
  Search,
  Send,
  Ticket,
  AlertTriangle,
} from "lucide-react";
import type { FilingGmsArchiveDTO, FilingWorkspaceData, InvoiceDTO } from "@/lib/data";
import type { SessionUser } from "@/lib/auth";
import { date, dateTime, formatAxisTnd, int, tnd } from "@/lib/format";
import {
  acceptTicketRestoHandover,
  archiveTicketResto,
  filingAction,
  filingTransferToProcessing,
  saveInvoiceRemark,
  saveTicketRestoCalculation,
  ticketRestoRouteNext,
  updateFilingCheckboxes,
} from "@/app/actions";
import {
  exportHandoverSlipPdf,
  exportInvoicesPdf,
  exportUpdatedGlobalSheetXlsx,
} from "@/lib/exporters";
import { CustomerBadge, Empty, SlaPill, StatusBadge, WaiverBadge } from "./ui";
import InvoiceDrawer from "./InvoiceDrawer";
import { useToast } from "./Toast";

export type FilingView = "gms" | "tk" | "archive-gms" | "archive-tk";

type TkDraft = {
  reliquat: string;
  gross: string;
  rate: string;
};

const round3 = (n: number) => Math.round(n * 1000) / 1000;
const parseNum = (s: string, fallback = 0) => {
  const clean = s.replace(",", ".").trim();
  if (clean === "") return fallback;
  const n = Number(clean);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

const isGmsComplete = (i: InvoiceDTO) =>
  (i.dechargeChecked && i.receptionChecked) ||
  (i.waiverStatus === "APPROVED" && i.waiverReason === "NO_STAMP_AUTH");

export default function FilingWorkspace({
  view,
  data,
  user,
}: {
  view: FilingView;
  data: FilingWorkspaceData;
  user: SessionUser;
}) {
  const router = useRouter();
  const toast = useToast();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const [pending, start] = useTransition();

  const [q, setQ] = useState("");
  const [gmsTab, setGmsTab] = useState<"all" | "COMPLETE" | "INCOMPLETE" | "REGROUPER">("all");
  const [tkTab, setTkTab] = useState<"all" | "PENDING" | "ACCEPTED" | "ZERO" | "NEG">("all");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [showCharts, setShowCharts] = useState(true);
  const [openNo, setOpenNo] = useState<string | null>(null);
  const [openArchiveReadOnly, setOpenArchiveReadOnly] = useState(false);

  // Editable inline Remarque / Note drafts
  const [remarkDraft, setRemarkDraft] = useState<Record<string, string>>({});
  // Editable inline Ticket Resto drafts
  const [tkDrafts, setTkDrafts] = useState<Record<string, TkDraft>>({});

  useEffect(() => {
    setQ("");
    setSel(new Set());
    setOpenNo(null);
    setOpenArchiveReadOnly(false);
  }, [view]);

  const { gmsInvoices, tkInvoices, gmsArchives, tkArchives, allInvoices } = data;

  const openInv = openNo ? allInvoices.find((i) => i.number === openNo) ?? null : null;

  const run = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>, clearSelection = false) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        toast("success", r.message ?? "Enregistré");
        if (clearSelection) setSel(new Set());
      } else {
        toast("error", r.error ?? "Erreur");
      }
    });

  const getTkValues = (i: InvoiceDTO) => {
    const draft = tkDrafts[i.number];
    const reliquat = draft ? parseNum(draft.reliquat, i.tkReliquat ?? i.amount) : (i.tkReliquat ?? i.amount);
    const gross = draft ? parseNum(draft.gross, i.tkGrossAmount ?? 0) : (i.tkGrossAmount ?? 0);
    const rate = draft ? parseNum(draft.rate, i.tkDiscountRate ?? 12) : (i.tkDiscountRate ?? 12);
    const discountAmount = round3((gross * rate) / 100);
    const netAmount = round3(gross - discountAmount);
    const diffAmount = round3(netAmount - reliquat);
    const isDirty = Boolean(
      draft &&
        (Math.abs(reliquat - (i.tkReliquat ?? i.amount)) > 0.0005 ||
          Math.abs(gross - (i.tkGrossAmount ?? 0)) > 0.0005 ||
          Math.abs(rate - (i.tkDiscountRate ?? 12)) > 0.005)
    );
    return {
      reliquatStr: draft?.reliquat ?? (i.tkReliquat ?? i.amount).toFixed(3),
      grossStr: draft?.gross ?? (i.tkGrossAmount != null ? i.tkGrossAmount.toFixed(3) : ""),
      rateStr: draft?.rate ?? String(i.tkDiscountRate ?? 12),
      reliquat,
      gross,
      rate,
      discountAmount,
      netAmount,
      diffAmount,
      isDirty,
    };
  };

  const setTkField = (i: InvoiceDTO, field: keyof TkDraft, value: string) => {
    setTkDrafts((prev) => {
      const cur = prev[i.number] ?? {
        reliquat: (i.tkReliquat ?? i.amount).toFixed(3),
        gross: i.tkGrossAmount != null ? i.tkGrossAmount.toFixed(3) : "",
        rate: String(i.tkDiscountRate ?? 12),
      };
      return { ...prev, [i.number]: { ...cur, [field]: value } };
    });
  };

  const saveRemarkInline = (i: InvoiceDTO) => {
    if (!(i.number in remarkDraft)) return;
    const next = remarkDraft[i.number].trim();
    if (next === (i.remark || "").trim()) return;
    run(() => saveInvoiceRemark(i.number, next));
  };

  // Filtered lists per view
  const term = q.trim().toLowerCase();
  const matchSearch = (fields: (string | null | undefined)[]) =>
    !term || fields.some((v) => (v ?? "").toLowerCase().includes(term));

  const filteredGms = useMemo(() => {
    return gmsInvoices.filter((i) => {
      const activeInFiling = i.department === "FILING";
      const archivedToColl = i.filingArchivedToCollection;
      const complete = activeInFiling && isGmsComplete(i);
      const incomplete = (!activeInFiling && archivedToColl) || (activeInFiling && !isGmsComplete(i));

      if (gmsTab === "COMPLETE" && !complete) return false;
      if (gmsTab === "REGROUPER" && !complete) return false;
      if (gmsTab === "INCOMPLETE" && !incomplete) return false;
      return matchSearch([i.number, i.clientCode, i.clientName, i.driverName, i.driverCode, i.remark]);
    });
  }, [gmsInvoices, gmsTab, term]);

  const gmsSelectableRows = useMemo(
    () => filteredGms.filter((i) => i.department === "FILING" && isGmsComplete(i)),
    [filteredGms]
  );
  const selectedGmsRows = useMemo(
    () => gmsInvoices.filter((i) => sel.has(i.number) && i.department === "FILING" && isGmsComplete(i)),
    [gmsInvoices, sel]
  );

  const filteredTk = useMemo(() => {
    return tkInvoices.filter((i) => {
      const calc = getTkValues(i);
      if (tkTab === "PENDING" && i.tkHandoverStatus !== "PENDING") return false;
      if (tkTab === "ACCEPTED" && i.tkHandoverStatus !== "ACCEPTED") return false;
      if (tkTab === "ZERO" && (i.tkHandoverStatus !== "ACCEPTED" || Math.abs(calc.diffAmount) >= 0.0005)) return false;
      if (tkTab === "NEG" && (i.tkHandoverStatus !== "ACCEPTED" || calc.diffAmount >= 0)) return false;
      return matchSearch([i.number, i.clientCode, i.clientName, i.driverName, i.driverCode, i.remark]);
    });
  }, [tkInvoices, tkTab, term, tkDrafts]);

  const filteredGmsArchives = useMemo(() => {
    return gmsArchives.filter((a) =>
      matchSearch([a.invoiceNumber, a.clientCode, a.clientName, a.driverName, a.driverCode, a.remark, a.transferredBy, a.transferredByUser])
    );
  }, [gmsArchives, term]);

  const filteredTkArchives = useMemo(() => {
    return tkArchives.filter((i) =>
      matchSearch([i.number, i.clientCode, i.clientName, i.driverName, i.driverCode, i.remark, i.tkArchivedBy])
    );
  }, [tkArchives, term]);

  // Dynamic Header Meta per View
  const headerMeta = useMemo(() => {
    switch (view) {
      case "gms":
        return {
          scope: "2. Suivi Classement · File active GMS",
          title: "Suivi GMS — Vérification Physique & Regroupement",
          desc: "Contrôle Décharge + BRV, archivage automatique vers Recouvrement pour les incomplets, regroupement & transfert groupé vers Service Traitement.",
        };
      case "tk":
        return {
          scope: "2. Suivi Classement · File active Ticket Resto",
          title: "Suivi Ticket Resto — Passation & Calcul Remise 12 %",
          desc: "Acceptation obligatoire de passation, saisie des montants Ticket Resto avec remise 12 %, calcul temps réel de DIFF. TK et routage automatique.",
        };
      case "archive-gms":
        return {
          scope: "Archives · Copies en lecture seule",
          title: "Archive GMS — Historique des Factures Transférées",
          desc: "Copie complète en lecture seule de chaque facture GMS transférée vers le Service Traitement (date/heure, opérateur, notes et pièces jointes).",
        };
      case "archive-tk":
        return {
          scope: "Archives · Dossiers Ticket Resto soldés",
          title: "Archive Ticket Resto — Soldes Clôturés (0,000 TND)",
          desc: "Factures Ticket Resto dont la passation a été acceptée et dont le solde final est strictement soldé (DIFF. TK == 0,000 TND).",
        };
    }
  }, [view]);

  // Dynamic 4 KPI cards per View
  const sumInv = (rows: { amount: number }[]) => rows.reduce((s, r) => s + r.amount, 0);
  const kpis = useMemo(() => {
    if (view === "gms") {
      const active = gmsInvoices.filter((i) => i.department === "FILING");
      const complete = active.filter(isGmsComplete);
      const incomplete = gmsInvoices.filter((i) => (i.department === "FILING" && !isGmsComplete(i)) || i.filingArchivedToCollection);
      const late = active.filter((i) => i.sla.status === "late");
      return [
        { label: "Total Suivi GMS", value: `${tnd(sumInv(active))} TND`, sub: `${int(active.length)} dossiers actifs`, tone: "blue" as const },
        { label: "Prêts à Regrouper (2/2)", value: `${int(complete.length)} dossiers`, sub: `${tnd(sumInv(complete))} TND`, tone: "green" as const },
        { label: "Incomplets / Recouvrement", value: `${int(incomplete.length)} dossiers`, sub: `${tnd(sumInv(incomplete))} TND`, tone: incomplete.length ? "orange" as const : "slate" as const },
        { label: "Retards SLA", value: `${int(late.length)} dossiers`, sub: `${tnd(sumInv(late))} TND`, tone: late.length ? "red" as const : "slate" as const },
      ];
    }
    if (view === "tk") {
      const pendingHandover = tkInvoices.filter((i) => i.tkHandoverStatus === "PENDING");
      const accepted = tkInvoices.filter((i) => i.tkHandoverStatus === "ACCEPTED");
      const readyArchive = accepted.filter((i) => Math.abs(getTkValues(i).diffAmount) < 0.0005);
      const totalReliquat = tkInvoices.reduce((s, i) => s + getTkValues(i).reliquat, 0);
      return [
        { label: "Encours Reliquat TK", value: `${tnd(totalReliquat)} TND`, sub: `${int(tkInvoices.length)} factures Ticket Resto`, tone: "blue" as const },
        { label: "Attente Passation", value: `${int(pendingHandover.length)} dossier(s)`, sub: `${tnd(sumInv(pendingHandover))} TND verrouillés`, tone: pendingHandover.length ? "orange" as const : "slate" as const },
        { label: "TK Accepté (En cours)", value: `${int(accepted.length)} dossier(s)`, sub: "Champs déverrouillés", tone: "purple" as const },
        { label: "Soldés prêts à archiver", value: `${int(readyArchive.length)} dossier(s)`, sub: "DIFF. TK = 0,000 TND", tone: "green" as const },
      ];
    }
    if (view === "archive-gms") {
      const totalAtt = gmsArchives.reduce((s, a) => s + a.attachmentCount, 0);
      const clients = new Set(gmsArchives.map((a) => a.clientCode || a.clientName)).size;
      const lastDate = gmsArchives[0]?.transferredAt ?? null;
      return [
        { label: "Factures Archivées GMS", value: `${int(gmsArchives.length)} copies`, sub: `${tnd(sumInv(gmsArchives))} TND cumulés`, tone: "blue" as const },
        { label: "Clients GMS distincts", value: `${int(clients)} clients`, sub: "Copies lecture seule", tone: "purple" as const },
        { label: "Pièces jointes conservées", value: `${int(totalAtt)} fichiers`, sub: "Notes & justificatifs inclus", tone: "green" as const },
        { label: "Dernier transfert", value: lastDate ? date(lastDate) : "—", sub: lastDate ? dateTime(lastDate).slice(11) : "Aucun transfert", tone: "slate" as const },
      ];
    }
    const totalTkNet = tkArchives.reduce((s, i) => s + (i.tkNetAmount ?? 0), 0);
    const totalTkDisc = tkArchives.reduce((s, i) => s + (i.tkDiscountAmount ?? 0), 0);
    const totalFact = sumInv(tkArchives);
    return [
      { label: "Factures TK Archivées", value: `${int(tkArchives.length)} dossiers`, sub: "Soldes 0,000 TND vérifiés", tone: "green" as const },
      { label: "Total Factures Brut", value: `${tnd(totalFact)} TND`, sub: "MONTANT_TTC cumulé", tone: "blue" as const },
      { label: "Total Remises TK (12 %)", value: `${tnd(totalTkDisc)} TND`, sub: "Escompte cumulé", tone: "orange" as const },
      { label: "Total Net Ticket Resto", value: `${tnd(totalTkNet)} TND`, sub: "Encaissé en titres restaurant", tone: "purple" as const },
    ];
  }, [view, gmsInvoices, tkInvoices, gmsArchives, tkArchives, tkDrafts]);

  // Dynamic Chart Data per View (with fixed Y-axis scale!)
  const chartData = useMemo(() => {
    const map = new Map<string, { name: string; amount: number }>();
    const add = (client: string, val: number) => {
      const key = (client || "Inconnu").slice(0, 18);
      const cur = map.get(key) ?? { name: key, amount: 0 };
      cur.amount = Math.round((cur.amount + val) * 1000) / 1000;
      map.set(key, cur);
    };
    if (view === "gms") {
      gmsInvoices.filter((i) => i.department === "FILING").forEach((i) => add(i.clientName, i.amount));
    } else if (view === "tk") {
      tkInvoices.forEach((i) => add(i.clientName, getTkValues(i).reliquat));
    } else if (view === "archive-gms") {
      gmsArchives.forEach((a) => add(a.clientName, a.amount));
    } else {
      tkArchives.forEach((i) => add(i.clientName, i.tkNetAmount ?? i.amount));
    }
    return [...map.values()].sort((a, b) => b.amount - a.amount).slice(0, 8);
  }, [view, gmsInvoices, tkInvoices, gmsArchives, tkArchives, tkDrafts]);

  const toggleSelect = (n: string) =>
    setSel((prev) => {
      const next = new Set(prev);
      next.has(n) ? next.delete(n) : next.add(n);
      return next;
    });

  const handleBatchTransfer = () => {
    if (!selectedGmsRows.length) return;
    run(() => filingTransferToProcessing(selectedGmsRows.map((i) => i.number)), true);
  };

  const renderDiffBadge = (diff: number) => {
    if (Math.abs(diff) < 0.0005) {
      return (
        <span className="inline-flex items-center whitespace-nowrap rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-800 num dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
          0,000 TND
        </span>
      );
    }
    if (diff < 0) {
      return (
        <span className="inline-flex items-center whitespace-nowrap rounded border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-[11px] font-bold text-rose-700 num dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
          − {tnd(Math.abs(diff))} TND
        </span>
      );
    }
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-bold text-[#1E3A8A] num dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300">
        + {tnd(diff)} TND
      </span>
    );
  };

  const handleExportExcel = () => {
    if (view === "gms") return exportUpdatedGlobalSheetXlsx(filteredGms, "FactoTrack_Suivi_GMS");
    if (view === "tk") return exportUpdatedGlobalSheetXlsx(filteredTk, "FactoTrack_Suivi_Ticket_Resto");
    if (view === "archive-tk") return exportUpdatedGlobalSheetXlsx(filteredTkArchives, "FactoTrack_Archive_Ticket_Resto");
    const mapped: InvoiceDTO[] = filteredGmsArchives.map((a) => {
      const base = allInvoices.find((i) => i.number === a.invoiceNumber);
      return base ?? {
        ...allInvoices[0],
        number: a.invoiceNumber,
        clientName: a.clientName,
        clientCode: a.clientCode,
        driverName: a.driverName,
        driverCode: a.driverCode,
        amount: a.amount,
        remark: a.remark,
      };
    }).filter(Boolean) as InvoiceDTO[];
    exportUpdatedGlobalSheetXlsx(mapped, "FactoTrack_Archive_GMS");
  };

  const handleExportPdf = () => {
    if (view === "gms") return exportInvoicesPdf(filteredGms, "Suivi GMS");
    if (view === "tk") return exportInvoicesPdf(filteredTk, "Suivi Ticket Resto");
    if (view === "archive-tk") return exportInvoicesPdf(filteredTkArchives, "Archive Ticket Resto");
    const fakeRows = filteredGmsArchives
      .map((a) => allInvoices.find((i) => i.number === a.invoiceNumber))
      .filter(Boolean) as InvoiceDTO[];
    if (fakeRows.length) exportInvoicesPdf(fakeRows, "Archive GMS");
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wider text-[#1E3A8A] dark:text-blue-400">
            {view === "gms" && <Building2 className="size-3.5" />}
            {view === "tk" && <Ticket className="size-3.5" />}
            {(view === "archive-gms" || view === "archive-tk") && <Archive className="size-3.5" />}
            {headerMeta.scope}
          </div>
          <h1 className="mt-0.5 text-xl font-bold tracking-tight text-slate-950 dark:text-white">
            {headerMeta.title}
          </h1>
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400">{headerMeta.desc}</p>
        </div>

        {/* Top right quick view switcher & exports */}
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setShowCharts((v) => !v)} className="btn-ghost">
            <BarChart3 className="size-3.5" />
            {showCharts ? "Masquer graphique" : "Graphique"}
          </button>
          <button onClick={handleExportExcel} className="btn-ghost">
            <FileSpreadsheet className="size-3.5 text-emerald-700 dark:text-emerald-400" />
            Export (.xlsx)
          </button>
          <button onClick={handleExportPdf} className="btn-ghost">
            <FileText className="size-3.5 text-rose-700 dark:text-rose-400" />
            PDF
          </button>
        </div>
      </div>

      {/* 4 Dynamic KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <div
            key={k.label}
            className={clsx(
              "card border-t-2 p-4 transition-colors duration-150",
              k.tone === "red" && "border-t-rose-600 border-rose-200 bg-rose-50/30 dark:border-t-rose-500 dark:border-rose-500/30 dark:bg-rose-500/10",
              k.tone === "orange" && "border-t-amber-500 border-amber-200 bg-amber-50/30 dark:border-t-amber-400 dark:border-amber-500/30 dark:bg-amber-500/10",
              k.tone === "purple" && "border-t-purple-600 border-purple-200 bg-purple-50/30 dark:border-t-purple-500 dark:border-purple-500/30 dark:bg-purple-500/10",
              k.tone === "green" && "border-t-emerald-600 dark:border-t-emerald-500",
              k.tone === "blue" && "border-t-[#1E3A8A] dark:border-t-blue-500",
              k.tone === "slate" && "border-t-slate-400 dark:border-t-slate-600"
            )}
          >
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {k.label}
            </div>
            <div
              className={clsx(
                "mt-1.5 font-mono text-2xl font-bold tracking-tight num",
                k.tone === "red"
                  ? "text-rose-700 dark:text-rose-400"
                  : k.tone === "green"
                    ? "text-emerald-700 dark:text-emerald-400"
                    : k.tone === "purple"
                      ? "text-purple-800 dark:text-purple-300"
                      : k.tone === "blue"
                        ? "text-[#1E3A8A] dark:text-blue-400"
                        : "text-slate-950 dark:text-white"
              )}
            >
              {k.value}
            </div>
            <div className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400 num">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Fixed Y-Axis Recharts Bar Chart */}
      {showCharts && chartData.length > 0 && (
        <div className="card p-4">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <h2 className="text-[13px] font-bold text-slate-950 dark:text-white">
                Top clients en encours — {view === "gms" ? "Suivi GMS" : view === "tk" ? "Suivi Ticket Resto" : view === "archive-gms" ? "Archive GMS" : "Archive Ticket Resto"} (TND)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Montant réel en Dinars Tunisiens (échelle adaptée automatiquement)
              </p>
            </div>
          </div>
          <div className="h-[190px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 14, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? "#1e293b" : "#f1f5f9"} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: isDark ? "#94a3b8" : "#64748b" }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: isDark ? "#94a3b8" : "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatAxisTnd(Number(v))}
                  width={54}
                />
                <Tooltip
                  cursor={{ fill: isDark ? "rgba(30,41,59,0.5)" : "#f8fafc" }}
                  contentStyle={{
                    borderRadius: 6,
                    border: isDark ? "1px solid #334155" : "1px solid #e2e8f0",
                    backgroundColor: isDark ? "#0f172a" : "#ffffff",
                    color: isDark ? "#f8fafc" : "#0f172a",
                    fontSize: 12,
                  }}
                  formatter={(v) => [`${tnd(Number(v ?? 0))} TND`, "Montant"]}
                />
                <Bar dataKey="amount" radius={[4, 4, 0, 0]} maxBarSize={42}>
                  {chartData.map((d, idx) => (
                    <Cell
                      key={d.name}
                      fill={idx === 0 ? (isDark ? "#F59E0B" : "#1E3A8A") : isDark ? "#3B82F6" : "#3B82F6"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Main Card Container */}
      <div className="card overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-2.5 dark:border-slate-800">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Recherche instantanée : NUM_FACTURE, client, chauffeur, remarque…"
              className="input pl-8"
            />
          </div>
          {view === "gms" && (
            <button
              onClick={() => router.push("/dept/filing?view=archive-gms")}
              className="btn-ghost text-xs"
            >
              <Archive className="size-3.5" />
              Archive GMS ({gmsArchives.length})
            </button>
          )}
          {view === "tk" && (
            <button
              onClick={() => router.push("/dept/filing?view=archive-tk")}
              className="btn-ghost text-xs"
            >
              <Archive className="size-3.5" />
              Archive Ticket Resto ({tkArchives.length})
            </button>
          )}
        </div>

        {/* ====================================================================
         * VIEW 1: SUIVI GMS
         * ================================================================== */}
        {view === "gms" && (
          <>
            {/* Filter Tabs */}
            <div className="scroll-thin flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50/70 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-950/60">
              {[
                { k: "all", label: "Tous GMS", n: gmsInvoices.length },
                { k: "COMPLETE", label: "Complets (2/2)", n: gmsInvoices.filter((i) => i.department === "FILING" && isGmsComplete(i)).length },
                { k: "INCOMPLETE", label: "Incomplets", n: gmsInvoices.filter((i) => (i.department === "FILING" && !isGmsComplete(i)) || i.filingArchivedToCollection).length },
                { k: "REGROUPER", label: "Regrouper", n: gmsInvoices.filter((i) => i.department === "FILING" && isGmsComplete(i)).length },
              ].map((t) => (
                <button
                  key={t.k}
                  onClick={() => setGmsTab(t.k as typeof gmsTab)}
                  className={clsx(
                    "flex shrink-0 cursor-pointer items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition",
                    gmsTab === t.k
                      ? "bg-[#1E3A8A] text-white dark:bg-blue-600"
                      : "text-slate-600 hover:bg-slate-200/70 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  )}
                >
                  {t.k === "REGROUPER" && <Layers className="size-3" />}
                  {t.label}
                  <span
                    className={clsx(
                      "rounded px-1 text-[10.5px] num",
                      gmsTab === t.k ? "bg-white/20" : "bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    )}
                  >
                    {t.n}
                  </span>
                </button>
              ))}
            </div>

            {/* Batch Grouping Action Bar */}
            {selectedGmsRows.length > 0 && (
              <div className="flex flex-wrap items-center gap-3 border-b border-blue-800/30 bg-[#1E3A8A] px-4 py-2.5 text-xs text-white dark:bg-blue-700">
                <div className="flex items-center gap-2">
                  <Layers className="size-4 text-amber-300" />
                  <span className="font-bold">{selectedGmsRows.length} facture(s) sélectionnée(s)</span>
                  <span className="rounded bg-white/15 px-2 py-0.5 font-mono font-semibold num">
                    {tnd(sumInv(selectedGmsRows))} TND
                  </span>
                </div>
                <div className="ml-auto flex flex-wrap items-center gap-2">
                  <button
                    onClick={() =>
                      exportHandoverSlipPdf(
                        selectedGmsRows,
                        "2. Suivi Classement (GMS)",
                        "5. Service Traitement",
                        user.fullName
                      )
                    }
                    className="btn bg-white/15 py-1.5 text-xs text-white hover:bg-white/25"
                  >
                    <Printer className="size-3.5" />
                    Fiche de Transmission PDF
                  </button>
                  <button
                    disabled={pending}
                    onClick={handleBatchTransfer}
                    className="btn bg-emerald-500 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600"
                  >
                    <Send className="size-3.5" />
                    Transférer vers Service Traitement
                  </button>
                  <button
                    onClick={() => setSel(new Set())}
                    className="cursor-pointer px-1.5 text-blue-200 hover:text-white"
                  >
                    Effacer
                  </button>
                </div>
              </div>
            )}

            <div className="scroll-thin max-h-[600px] overflow-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-50 shadow-[inset_0_-1px_0_#e2e8f0] dark:bg-slate-950 dark:shadow-[inset_0_-1px_0_#1e293b]">
                  <tr className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="w-9 border-r border-slate-200/70 px-3 py-2 dark:border-slate-800">
                      <input
                        type="checkbox"
                        title="Tout sélectionner (factures Regrouper)"
                        className="size-3.5 cursor-pointer accent-[#1E3A8A]"
                        checked={gmsSelectableRows.length > 0 && gmsSelectableRows.every((i) => sel.has(i.number))}
                        disabled={gmsSelectableRows.length === 0}
                        onChange={(e) =>
                          setSel(e.target.checked ? new Set(gmsSelectableRows.map((i) => i.number)) : new Set())
                        }
                      />
                    </th>
                    <th className="border-r border-slate-200/70 px-3 py-2 dark:border-slate-800">NUM_FACTURE</th>
                    <th className="border-r border-slate-200/70 px-3 py-2 dark:border-slate-800">Date / Éch.</th>
                    <th className="border-r border-slate-200/70 px-3 py-2 dark:border-slate-800">Client</th>
                    <th className="border-r border-slate-200/70 px-3 py-2 dark:border-slate-800">Chauffeur</th>
                    <th className="border-r border-slate-200/70 px-3 py-2 text-right dark:border-slate-800">Montant TTC</th>
                    <th className="min-w-[180px] border-r border-slate-200/70 px-3 py-2 dark:border-slate-800">Remarque / Note</th>
                    <th className="border-r border-slate-200/70 px-3 py-2 dark:border-slate-800">Décharge / BRV</th>
                    <th className="border-r border-slate-200/70 px-3 py-2 dark:border-slate-800">Statut</th>
                    <th className="border-r border-slate-200/70 px-3 py-2 dark:border-slate-800">SLA</th>
                    <th className="px-3 py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800/80 dark:bg-slate-900">
                  {filteredGms.map((i) => {
                    const active = i.department === "FILING";
                    const complete = active && isGmsComplete(i);
                    const archivedColl = !active && i.filingArchivedToCollection;
                    const noteVal = remarkDraft[i.number] ?? i.remark ?? "";

                    return (
                      <tr
                        key={i.number}
                        onClick={() => {
                          setOpenArchiveReadOnly(archivedColl);
                          setOpenNo(i.number);
                        }}
                        className={clsx(
                          "group cursor-pointer transition-colors hover:bg-blue-50/40 dark:hover:bg-slate-800/50",
                          sel.has(i.number) && "bg-blue-50/80 dark:bg-blue-500/15",
                          archivedColl && "bg-amber-50/25 dark:bg-amber-500/5"
                        )}
                      >
                        <td className="border-r border-slate-100 px-3 py-2 dark:border-slate-800/80" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            className="size-3.5 cursor-pointer accent-[#1E3A8A] disabled:cursor-not-allowed disabled:opacity-30"
                            checked={sel.has(i.number)}
                            disabled={!complete}
                            title={complete ? "Sélectionner pour regroupement" : "Cochez Décharge + BRV pour regrouper"}
                            onChange={() => toggleSelect(i.number)}
                          />
                        </td>
                        <td className="border-r border-slate-100 px-3 py-2 dark:border-slate-800/80">
                          <div className="flex items-center gap-1.5 font-mono text-[12px] font-semibold text-slate-950 dark:text-slate-100">
                            {i.number}
                            {i.attachmentCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-slate-100 px-1 text-[10px] font-normal text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                <Paperclip className="size-2.5" />
                                {i.attachmentCount}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="border-r border-slate-100 px-3 py-2 num text-[11.5px] leading-tight dark:border-slate-800/80">
                          <div className="text-slate-900 dark:text-slate-100">{date(i.date)}</div>
                          <div className="text-[10.5px] text-slate-400">{date(i.dueDate)}</div>
                        </td>
                        <td className="max-w-[180px] border-r border-slate-100 px-3 py-2 dark:border-slate-800/80">
                          <div className="truncate font-semibold text-slate-900 dark:text-slate-100">{i.clientName}</div>
                          <div className="mt-0.5 flex items-center gap-1.5">
                            <span className="font-mono text-[10px] text-slate-400">{i.clientCode}</span>
                            <CustomerBadge type={i.customerType} />
                          </div>
                        </td>
                        <td className="border-r border-slate-100 px-3 py-2 text-[11.5px] dark:border-slate-800/80">
                          <div className="font-medium text-slate-800 dark:text-slate-200">{i.driverName || "—"}</div>
                          <div className="text-[10px] text-slate-400">{i.driverCode}</div>
                        </td>
                        <td className="border-r border-slate-100 px-3 py-2 text-right font-mono text-[12px] font-semibold text-slate-950 num dark:border-slate-800/80 dark:text-white">
                          {tnd(i.amount)}
                        </td>
                        <td className="border-r border-slate-100 px-2 py-1.5 dark:border-slate-800/80" onClick={(e) => e.stopPropagation()}>
                          {active ? (
                            <input
                              value={noteVal}
                              placeholder="Ajouter une note…"
                              onChange={(e) => setRemarkDraft((d) => ({ ...d, [i.number]: e.target.value }))}
                              onBlur={() => saveRemarkInline(i)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.currentTarget.blur();
                                }
                              }}
                              className="w-full min-w-[155px] rounded border border-slate-200 bg-white px-2 py-1 text-[11.5px] text-slate-800 focus:border-[#1E3A8A] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                            />
                          ) : (
                            <span className="text-[11.5px] text-slate-600 dark:text-slate-400">{i.remark || "—"}</span>
                          )}
                        </td>
                        <td className="border-r border-slate-100 px-3 py-2 dark:border-slate-800/80" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center gap-2.5 text-[11.5px]">
                            <label className="flex cursor-pointer items-center gap-1 font-medium">
                              <input
                                type="checkbox"
                                checked={i.dechargeChecked}
                                disabled={pending || !active}
                                onChange={(e) => run(() => updateFilingCheckboxes(i.number, e.target.checked, i.receptionChecked))}
                                className="size-3.5 accent-[#1E3A8A]"
                              />
                              Déch.
                            </label>
                            <label className="flex cursor-pointer items-center gap-1 font-medium">
                              <input
                                type="checkbox"
                                checked={i.receptionChecked}
                                disabled={pending || !active}
                                onChange={(e) => run(() => updateFilingCheckboxes(i.number, i.dechargeChecked, e.target.checked))}
                                className="size-3.5 accent-[#1E3A8A]"
                              />
                              BRV
                            </label>
                          </div>
                        </td>
                        <td className="border-r border-slate-100 px-3 py-2 dark:border-slate-800/80">
                          <div className="flex flex-wrap items-center gap-1">
                            {archivedColl ? (
                              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300">
                                <Archive className="size-3" />
                                Archivée — Recouvrement
                              </span>
                            ) : complete ? (
                              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                                <Layers className="size-3" />
                                Regrouper
                              </span>
                            ) : (
                              <StatusBadge status={i.status} />
                            )}
                            <WaiverBadge status={i.waiverStatus} />
                          </div>
                        </td>
                        <td className="border-r border-slate-100 px-3 py-2 dark:border-slate-800/80">
                          {archivedColl ? (
                            <span className="text-[11px] text-amber-700 dark:text-amber-400">
                              Envoyée le {date(i.filingArchivedToCollectionAt)}
                            </span>
                          ) : (
                            <SlaPill sla={i.sla} />
                          )}
                        </td>
                        <td className="px-3 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                          {archivedColl ? (
                            <span className="text-[11px] font-medium text-slate-400">Lecture seule</span>
                          ) : complete ? (
                            <button
                              disabled={pending}
                              onClick={() => {
                                toggleSelect(i.number);
                                if (!sel.has(i.number) && gmsTab !== "REGROUPER") setGmsTab("REGROUPER");
                              }}
                              className={clsx(
                                "btn px-2.5 py-1 text-[11px] font-semibold",
                                sel.has(i.number)
                                  ? "bg-[#1E3A8A] text-white"
                                  : "bg-emerald-700 text-white hover:bg-emerald-800"
                              )}
                            >
                              <Layers className="size-3" />
                              {sel.has(i.number) ? "Sélectionnée" : "Regrouper"}
                            </button>
                          ) : (
                            <button
                              disabled={pending}
                              onClick={() => run(() => filingAction(i.number, "TO_COLLECTION"))}
                              className="btn-warning px-2.5 py-1 text-[11px]"
                            >
                              → Recouvr.
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filteredGms.length === 0 && (
                <Empty title="Aucune facture GMS dans cet onglet" text="Changez de filtre ou attendez un import Sage X3." />
              )}
            </div>
          </>
        )}

        {/* ====================================================================
         * VIEW 2: SUIVI TICKET RESTO (Exact 8 financial columns order)
         * ================================================================== */}
        {view === "tk" && (
          <>
            <div className="scroll-thin flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50/70 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-950/60">
              {[
                { k: "all", label: "Tous Ticket Resto", n: tkInvoices.length },
                { k: "PENDING", label: "Attente passation", n: tkInvoices.filter((i) => i.tkHandoverStatus === "PENDING").length },
                { k: "ACCEPTED", label: "TK Accepté", n: tkInvoices.filter((i) => i.tkHandoverStatus === "ACCEPTED").length },
                { k: "ZERO", label: "Prêts à archiver (0,000)", n: tkInvoices.filter((i) => i.tkHandoverStatus === "ACCEPTED" && Math.abs(getTkValues(i).diffAmount) < 0.0005).length },
                { k: "NEG", label: "Écart négatif (< 0)", n: tkInvoices.filter((i) => i.tkHandoverStatus === "ACCEPTED" && getTkValues(i).diffAmount < 0).length },
              ].map((t) => (
                <button
                  key={t.k}
                  onClick={() => setTkTab(t.k as typeof tkTab)}
                  className={clsx(
                    "flex shrink-0 cursor-pointer items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition",
                    tkTab === t.k
                      ? "bg-[#1E3A8A] text-white dark:bg-blue-600"
                      : "text-slate-600 hover:bg-slate-200/70 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  )}
                >
                  {t.label}
                  <span
                    className={clsx(
                      "rounded px-1 text-[10.5px] num",
                      tkTab === t.k ? "bg-white/20" : "bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    )}
                  >
                    {t.n}
                  </span>
                </button>
              ))}
            </div>

            <div className="scroll-thin max-h-[620px] overflow-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-50 shadow-[inset_0_-1px_0_#e2e8f0] dark:bg-slate-950 dark:shadow-[inset_0_-1px_0_#1e293b]">
                  <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="border-r border-slate-200/70 px-3 py-2 dark:border-slate-800">NUM_FACTURE</th>
                    <th className="border-r border-slate-200/70 px-3 py-2 dark:border-slate-800">Client / Chauffeur</th>
                    <th className="min-w-[155px] border-r border-slate-200/70 px-3 py-2 dark:border-slate-800">Remarque / Note</th>
                    {/* Exact 8 Ticket Resto Columns in Strict Order */}
                    <th className="whitespace-nowrap border-r border-slate-200/70 px-2.5 py-2 text-right dark:border-slate-800">1. Montant Fact.</th>
                    <th className="whitespace-nowrap border-r border-slate-200/70 px-2.5 py-2 text-right dark:border-slate-800">2. Reliquat</th>
                    <th className="whitespace-nowrap border-r border-slate-200/70 px-2.5 py-2 text-right dark:border-slate-800">3. Montant TK Brut</th>
                    <th className="whitespace-nowrap border-r border-slate-200/70 px-2.5 py-2 text-right dark:border-slate-800">4. Remise TK (12 %)</th>
                    <th className="whitespace-nowrap border-r border-slate-200/70 px-2.5 py-2 text-right dark:border-slate-800">5. Montant TK avec Remise</th>
                    <th className="whitespace-nowrap border-r border-slate-200/70 px-2.5 py-2 text-right dark:border-slate-800">6. DIFF. TK</th>
                    <th className="whitespace-nowrap border-r border-slate-200/70 px-2.5 py-2 text-center dark:border-slate-800">7. Passation</th>
                    <th className="whitespace-nowrap px-3 py-2 text-right">8. Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800/80 dark:bg-slate-900">
                  {filteredTk.map((i) => {
                    const accepted = i.tkHandoverStatus === "ACCEPTED";
                    const calc = getTkValues(i);
                    const noteVal = remarkDraft[i.number] ?? i.remark ?? "";

                    return (
                      <tr
                        key={i.number}
                        onClick={() => {
                          setOpenArchiveReadOnly(false);
                          setOpenNo(i.number);
                        }}
                        className="group cursor-pointer transition-colors hover:bg-blue-50/35 dark:hover:bg-slate-800/50"
                      >
                        <td className="border-r border-slate-100 px-3 py-2 dark:border-slate-800/80">
                          <div className="font-mono text-[12px] font-semibold text-slate-950 dark:text-slate-100">{i.number}</div>
                          <div className="text-[10.5px] text-slate-400 num">{date(i.date)}</div>
                        </td>
                        <td className="max-w-[165px] border-r border-slate-100 px-3 py-2 dark:border-slate-800/80">
                          <div className="truncate font-semibold text-slate-900 dark:text-slate-100">{i.clientName}</div>
                          <div className="truncate text-[10.5px] text-slate-500 dark:text-slate-400">{i.driverName || "—"}</div>
                        </td>
                        <td className="border-r border-slate-100 px-2 py-1.5 dark:border-slate-800/80" onClick={(e) => e.stopPropagation()}>
                          <input
                            value={noteVal}
                            placeholder="Ajouter une note…"
                            onChange={(e) => setRemarkDraft((d) => ({ ...d, [i.number]: e.target.value }))}
                            onBlur={() => saveRemarkInline(i)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") e.currentTarget.blur();
                            }}
                            className="w-full min-w-[140px] rounded border border-slate-200 bg-white px-2 py-1 text-[11.5px] text-slate-800 focus:border-[#1E3A8A] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                          />
                        </td>

                        {/* 1. MONTANT FACT. (Read-only) */}
                        <td className="border-r border-slate-100 px-2.5 py-2 text-right font-mono text-[12px] font-semibold text-slate-950 num dark:border-slate-800/80 dark:text-white">
                          {tnd(i.amount)}
                        </td>

                        {/* 2. RELIQUAT (Editable once accepted) */}
                        <td className="border-r border-slate-100 px-2 py-1.5 text-right dark:border-slate-800/80" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="text"
                            inputMode="decimal"
                            disabled={!accepted || pending}
                            value={calc.reliquatStr}
                            onChange={(e) => setTkField(i, "reliquat", e.target.value)}
                            className="w-24 rounded border border-slate-200 bg-white px-2 py-1 text-right font-mono text-[11.5px] font-medium num focus:border-[#1E3A8A] focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:disabled:bg-slate-800/60"
                          />
                        </td>

                        {/* 3. MONTANT TK BRUT (Editable once accepted) */}
                        <td className="border-r border-slate-100 px-2 py-1.5 text-right dark:border-slate-800/80" onClick={(e) => e.stopPropagation()}>
                          <div className="relative flex items-center justify-end">
                            {!accepted && <Lock className="pointer-events-none absolute left-1.5 size-3 text-slate-400" />}
                            <input
                              type="text"
                              inputMode="decimal"
                              disabled={!accepted || pending}
                              value={calc.grossStr}
                              placeholder="0.000"
                              onChange={(e) => setTkField(i, "gross", e.target.value)}
                              className={clsx(
                                "w-24 rounded border border-slate-200 bg-white px-2 py-1 text-right font-mono text-[11.5px] font-semibold num focus:border-[#1E3A8A] focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:disabled:bg-slate-800/60",
                                !accepted && "pl-5"
                              )}
                            />
                          </div>
                        </td>

                        {/* 4. REMISE TK (12 % default, editable rate) */}
                        <td className="border-r border-slate-100 px-2 py-1.5 text-right dark:border-slate-800/80" onClick={(e) => e.stopPropagation()}>
                          <div className="flex flex-col items-end gap-0.5">
                            <span className="font-mono text-[11.5px] font-medium text-amber-800 num dark:text-amber-300">
                              {tnd(calc.discountAmount)}
                            </span>
                            <label className="inline-flex items-center gap-0.5 text-[10px] text-slate-500">
                              <input
                                type="text"
                                inputMode="decimal"
                                disabled={!accepted || pending}
                                value={calc.rateStr}
                                onChange={(e) => setTkField(i, "rate", e.target.value)}
                                className="w-10 rounded border border-slate-200 bg-white px-1 py-0 text-right font-mono text-[10px] num disabled:bg-slate-100 disabled:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:disabled:bg-slate-800/60"
                              />
                              %
                            </label>
                          </div>
                        </td>

                        {/* 5. MONTANT TK AVEC REMISE (Real-time auto-calc) */}
                        <td className="border-r border-slate-100 px-2.5 py-2 text-right font-mono text-[12px] font-bold text-[#1E3A8A] num dark:border-slate-800/80 dark:text-blue-300">
                          {tnd(calc.netAmount)}
                        </td>

                        {/* 6. DIFF. TK (Real-time auto-calc + Badge) */}
                        <td className="border-r border-slate-100 px-2.5 py-2 text-right dark:border-slate-800/80">
                          {renderDiffBadge(calc.diffAmount)}
                        </td>

                        {/* 7. PASSATION */}
                        <td className="border-r border-slate-100 px-2.5 py-2 text-center dark:border-slate-800/80">
                          {accepted ? (
                            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                              <CheckCircle2 className="size-3" />
                              TK Accepté
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300">
                              <AlertTriangle className="size-3" />
                              Attente passation
                            </span>
                          )}
                        </td>

                        {/* 8. ACTION (Dynamic) */}
                        <td className="px-3 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                          {!accepted ? (
                            <button
                              disabled={pending}
                              onClick={() => run(() => acceptTicketRestoHandover(i.number))}
                              className="btn-primary whitespace-nowrap px-2.5 py-1 text-[11px]"
                            >
                              <Check className="size-3.5" />
                              Accepter passation
                            </button>
                          ) : (
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              {calc.isDirty && (
                                <button
                                  disabled={pending}
                                  title="Enregistrer le calcul Ticket Resto"
                                  onClick={() =>
                                    run(() =>
                                      saveTicketRestoCalculation(i.number, {
                                        reliquat: calc.reliquat,
                                        grossAmount: calc.gross,
                                        discountRate: calc.rate,
                                      })
                                    )
                                  }
                                  className="btn-ghost px-2 py-1 text-[11px]"
                                >
                                  <Save className="size-3 text-[#1E3A8A]" />
                                </button>
                              )}
                              {Math.abs(calc.diffAmount) < 0.0005 ? (
                                <button
                                  disabled={pending}
                                  onClick={() =>
                                    run(() =>
                                      archiveTicketResto(i.number, {
                                        reliquat: calc.reliquat,
                                        grossAmount: calc.gross,
                                        discountRate: calc.rate,
                                      })
                                    )
                                  }
                                  className="btn-success whitespace-nowrap px-2.5 py-1 text-[11px]"
                                >
                                  <Archive className="size-3" />
                                  → Archiver TK
                                </button>
                              ) : calc.diffAmount < 0 ? (
                                <button
                                  disabled={pending}
                                  onClick={() =>
                                    run(() =>
                                      ticketRestoRouteNext(i.number, {
                                        reliquat: calc.reliquat,
                                        grossAmount: calc.gross,
                                        discountRate: calc.rate,
                                      })
                                    )
                                  }
                                  className="btn-danger whitespace-nowrap px-2.5 py-1 text-[11px]"
                                >
                                  <ArrowRight className="size-3" />
                                  Transférer Service Suivant
                                </button>
                              ) : (
                                <button
                                  disabled={pending}
                                  onClick={() =>
                                    run(() =>
                                      saveTicketRestoCalculation(i.number, {
                                        reliquat: calc.reliquat,
                                        grossAmount: calc.gross,
                                        discountRate: calc.rate,
                                      })
                                    )
                                  }
                                  className="btn-primary whitespace-nowrap px-2.5 py-1 text-[11px]"
                                >
                                  <Save className="size-3" />
                                  Enregistrer surplus
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filteredTk.length === 0 && (
                <Empty title="Aucune facture Ticket Resto" text="Les factures contenant TR, MN, TK ou TICKET RESTO apparaîtront ici." />
              )}
            </div>
          </>
        )}

        {/* ====================================================================
         * VIEW 3: ARCHIVE GMS (Read-Only full copies)
         * ================================================================== */}
        {view === "archive-gms" && (
          <div className="scroll-thin max-h-[600px] overflow-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 shadow-[inset_0_-1px_0_#e2e8f0] dark:bg-slate-950 dark:shadow-[inset_0_-1px_0_#1e293b]">
                <tr className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="border-r border-slate-200/70 px-3 py-2 dark:border-slate-800">NUM_FACTURE</th>
                  <th className="border-r border-slate-200/70 px-3 py-2 dark:border-slate-800">Client</th>
                  <th className="border-r border-slate-200/70 px-3 py-2 dark:border-slate-800">Chauffeur</th>
                  <th className="border-r border-slate-200/70 px-3 py-2 text-right dark:border-slate-800">Montant TTC</th>
                  <th className="border-r border-slate-200/70 px-3 py-2 dark:border-slate-800">Remarque / Note</th>
                  <th className="border-r border-slate-200/70 px-3 py-2 dark:border-slate-800">Statut archive</th>
                  <th className="border-r border-slate-200/70 px-3 py-2 dark:border-slate-800">Date &amp; Opérateur</th>
                  <th className="px-3 py-2 text-right">Pièces / Fiche</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800/80 dark:bg-slate-900">
                {filteredGmsArchives.map((a: FilingGmsArchiveDTO) => (
                  <tr
                    key={a.id}
                    onClick={() => {
                      const exists = allInvoices.some((i) => i.number === a.invoiceNumber);
                      if (!exists) return;
                      setOpenArchiveReadOnly(true);
                      setOpenNo(a.invoiceNumber);
                    }}
                    className="cursor-pointer transition-colors hover:bg-blue-50/35 dark:hover:bg-slate-800/50"
                  >
                    <td className="border-r border-slate-100 px-3 py-2 dark:border-slate-800/80">
                      <div className="font-mono text-[12px] font-semibold text-slate-950 dark:text-white">{a.invoiceNumber}</div>
                      <div className="text-[10.5px] text-slate-400 num">{date(a.date)}</div>
                    </td>
                    <td className="border-r border-slate-100 px-3 py-2 dark:border-slate-800/80">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{a.clientName}</div>
                      <div className="font-mono text-[10px] text-slate-400">{a.clientCode}</div>
                    </td>
                    <td className="border-r border-slate-100 px-3 py-2 text-slate-700 dark:text-slate-300">
                      {a.driverName || "—"}
                    </td>
                    <td className="border-r border-slate-100 px-3 py-2 text-right font-mono font-semibold text-slate-950 num dark:border-slate-800/80 dark:text-white">
                      {tnd(a.amount)}
                    </td>
                    <td className="max-w-[200px] border-r border-slate-100 px-3 py-2 text-slate-600 dark:border-slate-800/80 dark:text-slate-400">
                      {a.remark || "—"}
                    </td>
                    <td className="border-r border-slate-100 px-3 py-2 dark:border-slate-800/80">
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                        <CheckCircle2 className="size-3" />
                        {a.status}
                      </span>
                    </td>
                    <td className="border-r border-slate-100 px-3 py-2 text-[11px] dark:border-slate-800/80">
                      <div className="font-medium text-slate-800 num dark:text-slate-200">{dateTime(a.transferredAt)}</div>
                      <div className="text-slate-500 dark:text-slate-400">{a.transferredBy}</div>
                    </td>
                    <td className="px-3 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-0.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          <Paperclip className="size-3" />
                          {a.attachmentCount}
                        </span>
                        <button
                          onClick={() => {
                            const inv = allInvoices.find((x) => x.number === a.invoiceNumber);
                            if (inv) {
                              exportHandoverSlipPdf(
                                [{ ...inv, remark: a.remark }],
                                "Archive GMS (Classement)",
                                "5. Service Traitement",
                                a.transferredBy
                              );
                            }
                          }}
                          className="btn-ghost px-2 py-1 text-[11px]"
                        >
                          <Printer className="size-3" />
                          PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredGmsArchives.length === 0 && (
              <Empty
                title="Archive GMS vide"
                text="Les copies en lecture seule sont créées automatiquement dès qu'une facture GMS est transférée vers Service Traitement."
              />
            )}
          </div>
        )}

        {/* ====================================================================
         * VIEW 4: ARCHIVE TICKET RESTO (Settled 0,000 TND)
         * ================================================================== */}
        {view === "archive-tk" && (
          <div className="scroll-thin max-h-[600px] overflow-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 shadow-[inset_0_-1px_0_#e2e8f0] dark:bg-slate-950 dark:shadow-[inset_0_-1px_0_#1e293b]">
                <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="border-r border-slate-200/70 px-3 py-2 dark:border-slate-800">NUM_FACTURE</th>
                  <th className="border-r border-slate-200/70 px-3 py-2 dark:border-slate-800">Client</th>
                  <th className="border-r border-slate-200/70 px-3 py-2 dark:border-slate-800">Remarque / Note</th>
                  <th className="border-r border-slate-200/70 px-2.5 py-2 text-right dark:border-slate-800">Montant Fact.</th>
                  <th className="border-r border-slate-200/70 px-2.5 py-2 text-right dark:border-slate-800">Reliquat</th>
                  <th className="border-r border-slate-200/70 px-2.5 py-2 text-right dark:border-slate-800">TK Brut</th>
                  <th className="border-r border-slate-200/70 px-2.5 py-2 text-right dark:border-slate-800">Remise (12 %)</th>
                  <th className="border-r border-slate-200/70 px-2.5 py-2 text-right dark:border-slate-800">TK Net</th>
                  <th className="border-r border-slate-200/70 px-2.5 py-2 text-right dark:border-slate-800">DIFF. TK</th>
                  <th className="px-3 py-2 text-right">Archivée le</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800/80 dark:bg-slate-900">
                {filteredTkArchives.map((i) => (
                  <tr
                    key={i.number}
                    onClick={() => {
                      setOpenArchiveReadOnly(true);
                      setOpenNo(i.number);
                    }}
                    className="cursor-pointer transition-colors hover:bg-blue-50/35 dark:hover:bg-slate-800/50"
                  >
                    <td className="border-r border-slate-100 px-3 py-2 font-mono text-[12px] font-semibold text-slate-950 dark:border-slate-800/80 dark:text-white">
                      {i.number}
                    </td>
                    <td className="border-r border-slate-100 px-3 py-2 dark:border-slate-800/80">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{i.clientName}</div>
                      <div className="text-[10.5px] text-slate-400">{i.driverName || "—"}</div>
                    </td>
                    <td className="max-w-[180px] border-r border-slate-100 px-3 py-2 text-slate-600 dark:border-slate-800/80 dark:text-slate-400">
                      {i.remark || "—"}
                    </td>
                    <td className="border-r border-slate-100 px-2.5 py-2 text-right font-mono num dark:border-slate-800/80">
                      {tnd(i.amount)}
                    </td>
                    <td className="border-r border-slate-100 px-2.5 py-2 text-right font-mono num dark:border-slate-800/80">
                      {tnd(i.tkReliquat ?? i.amount)}
                    </td>
                    <td className="border-r border-slate-100 px-2.5 py-2 text-right font-mono num dark:border-slate-800/80">
                      {tnd(i.tkGrossAmount ?? 0)}
                    </td>
                    <td className="border-r border-slate-100 px-2.5 py-2 text-right font-mono text-amber-800 num dark:border-slate-800/80 dark:text-amber-300">
                      {tnd(i.tkDiscountAmount ?? 0)}
                    </td>
                    <td className="border-r border-slate-100 px-2.5 py-2 text-right font-mono font-bold text-[#1E3A8A] num dark:border-slate-800/80 dark:text-blue-300">
                      {tnd(i.tkNetAmount ?? 0)}
                    </td>
                    <td className="border-r border-slate-100 px-2.5 py-2 text-right dark:border-slate-800/80">
                      {renderDiffBadge(0)}
                    </td>
                    <td className="px-3 py-2 text-right text-[11px]">
                      <div className="font-medium text-slate-800 num dark:text-slate-200">{dateTime(i.tkArchivedAt)}</div>
                      <div className="text-slate-500 dark:text-slate-400">{i.tkArchivedBy}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredTkArchives.length === 0 && (
              <Empty
                title="Archive Ticket Resto vide"
                text="Les factures Ticket Resto soldées (DIFF. TK == 0,000 TND) s'archivent ici."
              />
            )}
          </div>
        )}

        {/* Footer Totals */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/80 px-4 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
          <div className="flex items-center gap-4 num">
            {view === "gms" && (
              <>
                <span><b className="text-slate-900 dark:text-slate-100">{int(filteredGms.length)}</b> facture(s) GMS</span>
                <span>Total TTC : <b className="font-mono text-[#1E3A8A] dark:text-blue-400">{tnd(sumInv(filteredGms))} TND</b></span>
              </>
            )}
            {view === "tk" && (
              <>
                <span><b className="text-slate-900 dark:text-slate-100">{int(filteredTk.length)}</b> facture(s) Ticket Resto</span>
                <span>Total Reliquat : <b className="font-mono text-[#1E3A8A] dark:text-blue-400">{tnd(filteredTk.reduce((s, i) => s + getTkValues(i).reliquat, 0))} TND</b></span>
              </>
            )}
            {view === "archive-gms" && (
              <>
                <span><b className="text-slate-900 dark:text-slate-100">{int(filteredGmsArchives.length)}</b> copie(s) archivée(s)</span>
                <span>Total TTC : <b className="font-mono text-[#1E3A8A] dark:text-blue-400">{tnd(sumInv(filteredGmsArchives))} TND</b></span>
              </>
            )}
            {view === "archive-tk" && (
              <>
                <span><b className="text-slate-900 dark:text-slate-100">{int(filteredTkArchives.length)}</b> dossier(s) soldé(s)</span>
                <span>Total Net TK : <b className="font-mono text-emerald-700 dark:text-emerald-400">{tnd(filteredTkArchives.reduce((s, i) => s + (i.tkNetAmount ?? 0), 0))} TND</b></span>
              </>
            )}
          </div>
          <span className="font-mono text-[11px] text-slate-400">Devise : TND (3 décimales)</span>
        </div>
      </div>

      <InvoiceDrawer
        inv={openInv}
        user={user}
        readOnly={openArchiveReadOnly}
        onClose={() => {
          setOpenNo(null);
          setOpenArchiveReadOnly(false);
        }}
      />
    </div>
  );
}
