"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useTheme } from "next-themes";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  PieChart,
  Pie,
} from "recharts";
import {
  ArrowUpRight,
  Banknote,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  FileSpreadsheet,
  FileText,
  Landmark,
  Loader2,
  Printer,
  Receipt,
  Search,
  Ticket,
  Wallet,
} from "lucide-react";
import clsx from "clsx";
import type { InvoiceDTO } from "@/lib/data";
import type { SessionUser } from "@/lib/auth";
import { date, formatAxisTnd, int, tnd, tndFull } from "@/lib/format";
import { settleMiscAtCashier } from "@/app/actions";
import { exportHandoverSlipPdf, exportInvoicesPdf, exportUpdatedGlobalSheetXlsx } from "@/lib/exporters";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Checkbox } from "@/components/shadcn/checkbox";
import { Separator } from "@/components/shadcn/separator";
import { CustomerBadge, DeptBadge, Empty, StatusBadge, WaiverBadge } from "./ui";
import InvoiceDrawer from "./InvoiceDrawer";
import { useToast } from "./Toast";

type InstrumentMeta = {
  code: string;
  label: string;
  short: string;
  color: string;
  darkColor: string;
  icon: typeof Banknote;
  pill: string;
};

const INSTRUMENTS: InstrumentMeta[] = [
  {
    code: "ESPECES",
    label: "Espèces",
    short: "Espèces",
    color: "#059669",
    darkColor: "#10B981",
    icon: Banknote,
    pill: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  {
    code: "CHEQUE",
    label: "Chèque",
    short: "Chèque",
    color: "#0F265C",
    darkColor: "#3B82F6",
    icon: CreditCard,
    pill: "border-blue-200 bg-blue-50 text-[#0F265C] dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300",
  },
  {
    code: "TRAITE",
    label: "Traite",
    short: "Traite",
    color: "#D4AF37",
    darkColor: "#F59E0B",
    icon: Receipt,
    pill: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300",
  },
  {
    code: "TICKET_RESTO",
    label: "Ticket Resto",
    short: "TR",
    color: "#7C3AED",
    darkColor: "#8B5CF6",
    icon: Ticket,
    pill: "border-purple-200 bg-purple-50 text-purple-800 dark:border-purple-500/30 dark:bg-purple-500/15 dark:text-purple-300",
  },
  {
    code: "VIREMENT",
    label: "Virement",
    short: "Virement",
    color: "#0D9488",
    darkColor: "#14B8A6",
    icon: Building2,
    pill: "border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300",
  },
];

const INSTRUMENT_MAP = Object.fromEntries(INSTRUMENTS.map((i) => [i.code, i]));

export default function CaisseDesk({
  invoices,
  user,
}: {
  invoices: InvoiceDTO[];
  user: SessionUser;
}) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const toast = useToast();
  const [pending, start] = useTransition();

  const [tab, setTab] = useState<"queue" | "tr" | "journal">("queue");
  const [q, setQ] = useState("");
  const [instrumentFilter, setInstrumentFilter] = useState<string>("ALL");
  const [selectedNo, setSelectedNo] = useState<string | null>(null);
  const [drawerNo, setDrawerNo] = useState<string | null>(null);

  // Terminal form state
  const [instrument, setInstrument] = useState<string>("ESPECES");
  const [payRef, setPayRef] = useState("");
  const [rsVal, setRsVal] = useState("0");
  const [rsCert, setRsCert] = useState(false);
  const [cnNum, setCnNum] = useState("");
  const [cnAmt, setCnAmt] = useState("0");

  // Derived cohorts
  const settledAll = useMemo(() => invoices.filter((i) => i.status === "PAID_SETTLED"), [invoices]);
  const settledCashier = useMemo(() => settledAll.filter((i) => i.settledBy === "CASHIER"), [settledAll]);
  const pendingMisc = useMemo(
    () => invoices.filter((i) => i.customerType === "MISC" && i.status !== "PAID_SETTLED"),
    [invoices]
  );
  const pendingMiscNoTr = useMemo(() => pendingMisc.filter((i) => !i.isTicketResto), [pendingMisc]);
  const allTr = useMemo(() => invoices.filter((i) => i.isTicketResto), [invoices]);
  const pendingTr = useMemo(() => allTr.filter((i) => i.status !== "PAID_SETTLED"), [allTr]);

  const sumGross = (rows: InvoiceDTO[]) => rows.reduce((s, i) => s + i.amount, 0);
  const sumNet = (rows: InvoiceDTO[]) =>
    rows.reduce((s, i) => s + (i.netAmountReceived != null ? i.netAmountReceived : i.amount), 0);

  // Selected invoice for the right-hand Caisse Terminal
  const selectedInv = useMemo(
    () => pendingMisc.find((i) => i.number === selectedNo) ?? null,
    [pendingMisc, selectedNo]
  );

  useEffect(() => {
    if (!selectedInv) return;
    setInstrument(
      selectedInv.isTicketResto
        ? "TICKET_RESTO"
        : selectedInv.paymentMode in INSTRUMENT_MAP
          ? selectedInv.paymentMode
          : "ESPECES"
    );
    setPayRef(selectedInv.paymentReference || "");
    setRsVal(String(selectedInv.rsAmount || 0));
    setRsCert(selectedInv.rsCertificateReceived);
    setCnNum(selectedInv.creditNoteNumber || "");
    setCnAmt(String(selectedInv.creditNoteAmount || 0));
  }, [selectedInv]);

  const effectiveGross = selectedInv
    ? selectedInv.waiverStatus === "APPROVED" && selectedInv.waiverAmount != null
      ? selectedInv.waiverAmount
      : selectedInv.amount
    : 0;
  const rsNum = Number(rsVal.replace(",", ".")) || 0;
  const cnNumVal = Number(cnAmt.replace(",", ".")) || 0;
  const netToCollect = Math.max(0, Math.round((effectiveGross - rsNum - cnNumVal) * 1000) / 1000);

  // Analytics by payment instrument (settled global treasury)
  const instrumentStats = useMemo(() => {
    return INSTRUMENTS.map((inst) => {
      const rows = settledAll.filter((i) => {
        const key = (i.paymentInstrument || i.paymentMode || "").toUpperCase();
        if (inst.code === "TICKET_RESTO") return key === "TICKET_RESTO" || i.isTicketResto;
        return key === inst.code;
      });
      return {
        ...inst,
        count: rows.length,
        amount: Math.round(sumNet(rows) * 1000) / 1000,
        fill: isDark ? inst.darkColor : inst.color,
      };
    });
  }, [settledAll, isDark]);

  const donutData = useMemo(
    () => instrumentStats.filter((d) => d.amount > 0),
    [instrumentStats]
  );

  // Shift / filtered table rows
  const tableRows = useMemo(() => {
    const base =
      tab === "queue" ? pendingMiscNoTr : tab === "tr" ? pendingTr : settledAll;
    const term = q.trim().toLowerCase();
    return base.filter((i) => {
      if (instrumentFilter !== "ALL") {
        const mode = (tab === "journal" ? i.paymentInstrument : i.paymentMode) || "";
        const match =
          instrumentFilter === "TICKET_RESTO"
            ? mode === "TICKET_RESTO" || i.isTicketResto
            : mode === instrumentFilter;
        if (!match) return false;
      }
      if (!term) return true;
      return [
        i.number,
        i.clientName,
        i.clientCode,
        i.driverName,
        i.paymentReference ?? "",
        i.creditNoteNumber ?? "",
      ].some((v) => v.toLowerCase().includes(term));
    });
  }, [tab, pendingMiscNoTr, pendingTr, settledAll, q, instrumentFilter]);

  const handleSettle = () => {
    if (!selectedInv) return;
    start(async () => {
      const r = await settleMiscAtCashier(selectedInv.number, {
        paymentInstrument: instrument,
        paymentReference: payRef,
        rsAmount: rsNum,
        rsCertificateReceived: rsCert,
        creditNoteNumber: cnNum,
        creditNoteAmount: cnNumVal,
        netAmountReceived: netToCollect,
      });
      if (r.ok) {
        toast("success", r.message ?? "Encaissement validé");
        setSelectedNo(null);
      } else {
        toast("error", r.error ?? "Erreur d'encaissement");
      }
    });
  };

  const tooltipStyle = {
    borderRadius: 6,
    border: isDark ? "1px solid #334155" : "1px solid #E2E8F0",
    backgroundColor: isDark ? "#0F172A" : "#FFFFFF",
    color: isDark ? "#F8FAFC" : "#0F172A",
    fontSize: 12,
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            <span className="size-2 rounded-full bg-emerald-500" />
            Caisse ouverte · Encaissement direct Clients Divers &amp; Suivi Trésorerie
          </div>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-950 dark:text-white">
            Poste de Caisse &amp; Journal de Trésorerie
          </h1>
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
            Encaissez vos factures Clients Divers et Ticket Resto en un clic, calculez RS/Avoirs et imprimez vos bordereaux.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => exportUpdatedGlobalSheetXlsx(tableRows, "Journal_Caisse")}
            className="btn-ghost"
          >
            <FileSpreadsheet className="size-3.5 text-emerald-700 dark:text-emerald-400" />
            Journal Excel
          </button>
          <button
            onClick={() => exportInvoicesPdf(tableRows, "Journal de Caisse")}
            className="btn-ghost"
          >
            <FileText className="size-3.5 text-rose-700 dark:text-rose-400" />
            Journal PDF
          </button>
        </div>
      </div>

      {/* 4 Executive Treasury KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <TreasuryKpi
          accent="border-t-emerald-600 dark:border-t-emerald-500"
          icon={Banknote}
          iconClass="bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30"
          label="Total Encaissé (Global)"
          value={`${tnd(sumNet(settledAll))} TND`}
          sub={`${int(settledAll.length)} règlements (Caisse + X3)`}
          valueClass="text-emerald-700 dark:text-emerald-400"
        />
        <TreasuryKpi
          accent="border-t-[#0F265C] dark:border-t-blue-500"
          icon={Wallet}
          iconClass="bg-blue-50 text-[#0F265C] border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30"
          label="Caisse Directe (Divers)"
          value={`${tnd(sumNet(settledCashier))} TND`}
          sub={`${int(settledCashier.length)} factures encaissées`}
          valueClass="text-[#0F265C] dark:text-blue-400"
        />
        <TreasuryKpi
          accent="border-t-[#D4AF37] dark:border-t-amber-400"
          icon={Clock}
          iconClass="bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30"
          label="À Encaisser (Divers & TR)"
          value={`${tnd(sumGross(pendingMisc))} TND`}
          sub={`${int(pendingMisc.length)} factures en file`}
          onClick={() => setTab("queue")}
        />
        <TreasuryKpi
          accent="border-t-purple-600 dark:border-t-purple-500"
          icon={Ticket}
          iconClass="bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30"
          label="Ticket Resto (TR)"
          value={`${tnd(sumGross(allTr))} TND`}
          sub={`${int(pendingTr.length)} en attente · ${int(allTr.length - pendingTr.length)} soldés`}
          valueClass="text-purple-800 dark:text-purple-300"
          onClick={() => setTab("tr")}
        />
      </div>

      {/* Analytics Row — BarChart + Donut */}
      <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        <section className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-[13px] font-bold text-slate-950 dark:text-white">
                Encaissements par mode de règlement (TND)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Montant net encaissé sur factures soldées (Caisse Directe + Imputation X3)
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300 num">
              {tndFull(sumNet(settledAll))}
            </span>
          </div>
          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={instrumentStats} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? "#1E293B" : "#F1F5F9"} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: isDark ? "#94A3B8" : "#475569" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: isDark ? "#94A3B8" : "#475569" }} axisLine={false} tickLine={false} tickFormatter={(v) => formatAxisTnd(Number(v))} width={54} />
                <Tooltip
                  cursor={{ fill: isDark ? "rgba(30,41,59,0.5)" : "#F8FAFC" }}
                  contentStyle={tooltipStyle}
                  formatter={(v) => [`${tnd(Number(v ?? 0))} TND`, "Encaissé"]}
                />
                <Bar dataKey="amount" radius={[4, 4, 0, 0]} maxBarSize={44}>
                  {instrumentStats.map((d) => (
                    <Cell key={d.code} fill={d.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card flex flex-col p-4">
          <div className="mb-2">
            <h2 className="text-[13px] font-bold text-slate-950 dark:text-white">
              Répartition de la Trésorerie
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Ventilation exacte par instrument de paiement
            </p>
          </div>

          <div className="grid flex-1 items-center gap-3 sm:grid-cols-[150px_1fr]">
            <div className="h-[160px] w-full">
              {donutData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="amount"
                      nameKey="label"
                      innerRadius={44}
                      outerRadius={68}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {donutData.map((d) => (
                        <Cell key={d.code} fill={d.fill} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(v) => [`${tnd(Number(v ?? 0))} TND`, "Net"]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="grid h-full place-items-center text-xs text-slate-400">
                  Aucun encaissement
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              {instrumentStats.map((inst) => {
                const Icon = inst.icon;
                return (
                  <div
                    key={inst.code}
                    className="flex items-center justify-between gap-2 rounded-md border border-slate-100 bg-slate-50/70 px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: inst.fill }} />
                      <Icon className="size-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                      <span className="truncate font-medium text-slate-800 dark:text-slate-200">{inst.label}</span>
                      <span className="text-[10.5px] text-slate-400 num">({inst.count})</span>
                    </div>
                    <span className="shrink-0 font-mono text-[11.5px] font-semibold text-slate-950 dark:text-white num">
                      {tnd(inst.amount)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Main Split Cash Register Workspace */}
      <div className="grid items-start gap-4 xl:grid-cols-[1fr_400px]">
        {/* Left — Ledger Queue & Cash Journal */}
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-2.5 dark:border-slate-800">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Rechercher NUM_FACTURE, client, chauffeur, réf…"
                className="h-9 pl-8 text-[13px]"
              />
            </div>

            <select
              value={instrumentFilter}
              onChange={(e) => setInstrumentFilter(e.target.value)}
              className="h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 outline-none focus:border-[#1E3A8A] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="ALL">Tous les modes</option>
              {INSTRUMENTS.map((i) => (
                <option key={i.code} value={i.code}>{i.label}</option>
              ))}
            </select>
          </div>

          {/* Queue Tabs */}
          <div className="scroll-thin flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50/70 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-950/60">
            {[
              { k: "queue" as const, label: "À encaisser (Clients Divers)", n: pendingMiscNoTr.length },
              { k: "tr" as const, label: "File Ticket Resto (TR)", n: pendingTr.length },
              { k: "journal" as const, label: "Journal des encaissements (Soldées)", n: settledAll.length },
            ].map((t) => (
              <button
                key={t.k}
                onClick={() => setTab(t.k)}
                className={clsx(
                  "flex shrink-0 cursor-pointer items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors duration-150",
                  tab === t.k
                    ? "bg-[#0F265C] text-white dark:bg-blue-600"
                    : "text-slate-600 hover:bg-slate-200/70 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                )}
              >
                {t.label}
                <span
                  className={clsx(
                    "rounded px-1 text-[10.5px] font-mono num",
                    tab === t.k ? "bg-white/20" : "bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  )}
                >
                  {t.n}
                </span>
              </button>
            ))}
          </div>

          {/* Table */}
          <div className="scroll-thin max-h-[560px] overflow-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[10.5px] font-bold uppercase tracking-wider text-slate-500 shadow-[inset_0_-1px_0_#e2e8f0] dark:bg-slate-950 dark:text-slate-400 dark:shadow-[inset_0_-1px_0_#1e293b]">
                <tr>
                  <th className="px-3 py-2.5">NUM_FACTURE</th>
                  <th className="px-3 py-2.5">Client</th>
                  <th className="px-3 py-2.5">Chauffeur / Réf</th>
                  <th className="px-3 py-2.5">Mode</th>
                  <th className="px-3 py-2.5 text-right">{tab === "journal" ? "Net Encaissé" : "Montant TTC"}</th>
                  <th className="px-3 py-2.5">Statut</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800/80 dark:bg-slate-900">
                {tableRows.map((inv) => {
                  const isSelected = selectedNo === inv.number;
                  const instCode = (tab === "journal" ? inv.paymentInstrument : inv.isTicketResto ? "TICKET_RESTO" : inv.paymentMode) || "ESPECES";
                  const instMeta = INSTRUMENT_MAP[instCode];
                  return (
                    <tr
                      key={inv.number}
                      onClick={() => {
                        if (tab === "journal") setDrawerNo(inv.number);
                        else setSelectedNo(inv.number);
                      }}
                      className={clsx(
                        "cursor-pointer transition-colors duration-150",
                        isSelected
                          ? "bg-blue-50/80 dark:bg-blue-500/15"
                          : "hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      )}
                    >
                      <td className="px-3 py-2.5">
                        <div className="font-mono text-[12px] font-semibold text-slate-950 dark:text-white">{inv.number}</div>
                        <div className="font-mono text-[10px] text-slate-400">{date(tab === "journal" ? inv.settledAt : inv.date)}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="max-w-[180px] truncate font-semibold text-slate-900 dark:text-slate-100">{inv.clientName}</div>
                        <div className="mt-0.5 flex items-center gap-1">
                          <CustomerBadge type={inv.customerType} isTicketResto={inv.isTicketResto} />
                          <WaiverBadge status={inv.waiverStatus} />
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 dark:text-slate-400">
                        <div>{inv.driverName || "—"}</div>
                        {inv.paymentReference && (
                          <div className="font-mono text-[10px] text-slate-400">{inv.paymentReference}</div>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        {instMeta ? (
                          <span className={clsx("inline-flex items-center gap-1 whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-semibold", instMeta.pill)}>
                            {instMeta.short}
                          </span>
                        ) : (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {instCode}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-[12.5px] font-semibold text-slate-950 dark:text-white num">
                        {tnd(tab === "journal" ? (inv.netAmountReceived ?? inv.amount) : inv.amount)}
                      </td>
                      <td className="px-3 py-2.5">
                        {tab === "journal" ? (
                          <StatusBadge status={inv.status} />
                        ) : (
                          <DeptBadge dept={inv.department} />
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {tab === "journal" ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1E3A8A] dark:text-blue-400">
                            Détails <ArrowUpRight className="size-3" />
                          </span>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant={isSelected ? "default" : "outline"}
                            className="h-7 px-2.5 text-[11px]"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedNo(inv.number);
                            }}
                          >
                            {isSelected ? "Chargée" : "Encaisser"}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {tableRows.length === 0 && (
              <Empty
                title="Aucune facture dans cette file"
                text="Changez d'onglet ou ajustez vos critères de recherche."
              />
            )}
          </div>

          {/* Summary Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/80 px-4 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
            <span className="font-mono num">
              <b className="text-slate-900 dark:text-slate-100">{int(tableRows.length)}</b> ligne(s)
            </span>
            <span className="font-mono num">
              Total affiché :{" "}
              <b className="text-[#0F265C] dark:text-blue-400">
                {tndFull(tab === "journal" ? sumNet(tableRows) : sumGross(tableRows))}
              </b>
            </span>
          </div>
        </div>

        {/* Right — Sticky Terminal d'Encaissement Rapide */}
        <aside className="card sticky top-20 overflow-hidden">
          <div className="accent-bar" />
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/70">
            <div className="flex items-center gap-2.5">
              <div className="grid size-8 place-items-center rounded-lg bg-gradient-to-b from-[#16347A] to-[#0B1C47] text-white ring-1 ring-amber-400/35">
                <Landmark className="size-4" />
              </div>
              <div className="leading-tight">
                <div className="text-[12.5px] font-bold text-slate-950 dark:text-white">
                  Terminal d&apos;Encaissement
                </div>
                <div className="text-[10.5px] text-slate-500 dark:text-slate-400">
                  Caisse directe · Sans Étape 7
                </div>
              </div>
            </div>
            {selectedInv && (
              <button
                onClick={() => setSelectedNo(null)}
                className="cursor-pointer text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              >
                Fermer
              </button>
            )}
          </div>

          {!selectedInv ? (
            <div className="space-y-4 p-5">
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center dark:border-slate-800 dark:bg-slate-950/50">
                <Wallet className="mx-auto size-7 text-slate-400" />
                <div className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Sélectionnez une facture
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Cliquez sur une ligne <b>Clients Divers</b> ou <b>Ticket Resto</b> dans la file pour préparer l&apos;encaissement.
                </p>
              </div>

              <Separator />

              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Récapitulatif Caisse Directe
                </div>
                <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>Transactions clôturées</span>
                    <span className="font-mono font-bold text-slate-950 dark:text-white num">{int(settledCashier.length)}</span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>Total encaissé Caisse</span>
                    <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 num">
                      {tndFull(sumNet(settledCashier))}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4 p-4">
              {/* Invoice Summary */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/70">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-sm font-bold text-[#0F265C] dark:text-blue-400">
                      {selectedInv.number}
                    </div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {selectedInv.clientName}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      Chauffeur : {selectedInv.driverName || "—"}
                    </div>
                  </div>
                  <CustomerBadge type={selectedInv.customerType} isTicketResto={selectedInv.isTicketResto} />
                </div>

                <div className="mt-3 flex items-baseline justify-between border-t border-slate-200/80 pt-2.5 dark:border-slate-800">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Montant Brut TTC
                  </span>
                  <span className="font-mono text-base font-bold text-slate-950 dark:text-white num">
                    {tndFull(effectiveGross)}
                  </span>
                </div>
                {selectedInv.waiverStatus === "APPROVED" && selectedInv.waiverAmount != null && (
                  <div className="mt-1 text-right text-[10.5px] font-medium text-purple-700 dark:text-purple-400">
                    Dérogation approuvée (initial : {tndFull(selectedInv.amount)})
                  </div>
                )}
              </div>

              {/* Visual Payment Mode Selector Grid */}
              <div className="space-y-1.5">
                <Label className="text-xs">Mode d&apos;encaissement</Label>
                <div className="grid grid-cols-3 gap-1.5">
                  {INSTRUMENTS.map((inst) => {
                    const Icon = inst.icon;
                    const active = instrument === inst.code;
                    return (
                      <button
                        key={inst.code}
                        type="button"
                        onClick={() => setInstrument(inst.code)}
                        className={clsx(
                          "flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border px-2 py-2 text-[11px] font-semibold transition-colors duration-150",
                          active
                            ? "border-[#0F265C] bg-[#0F265C] text-white ring-1 ring-amber-400/40 dark:border-blue-500 dark:bg-blue-600"
                            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
                        )}
                      >
                        <Icon className="size-4" />
                        <span>{inst.short}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Reference, RS, Credit Note Inputs */}
              <div className="space-y-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="caisse-ref" className="text-xs">Référence (Chèque / Bordereau / Lot TR)</Label>
                  <Input
                    id="caisse-ref"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="ex. CAISSE-2026-412"
                    className="h-9 font-mono text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="grid gap-1.5">
                    <Label htmlFor="caisse-rs" className="text-xs">Retenue Source RS</Label>
                    <Input
                      id="caisse-rs"
                      value={rsVal}
                      onChange={(e) => setRsVal(e.target.value)}
                      className="h-9 font-mono text-xs num"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="caisse-cn" className="text-xs">Montant Avoir (TND)</Label>
                    <Input
                      id="caisse-cn"
                      value={cnAmt}
                      onChange={(e) => setCnAmt(e.target.value)}
                      className="h-9 font-mono text-xs num"
                    />
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="caisse-cn-num" className="text-xs">N° Avoir (optionnel)</Label>
                  <Input
                    id="caisse-cn-num"
                    value={cnNum}
                    onChange={(e) => setCnNum(e.target.value)}
                    placeholder="AV2026-…"
                    className="h-9 font-mono text-xs"
                  />
                </div>

                <div className="flex items-center gap-2 pt-0.5">
                  <Checkbox
                    id="caisse-rs-cert"
                    checked={rsCert}
                    onCheckedChange={(v) => setRsCert(v === true)}
                  />
                  <Label htmlFor="caisse-rs-cert" className="cursor-pointer text-xs font-normal text-slate-600 dark:text-slate-300">
                    Attestation de Retenue à la Source (RS) reçue
                  </Label>
                </div>
              </div>

              {/* Net to Collect Readout */}
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                    Net à Encaisser
                  </span>
                  <span className="text-[11px] text-emerald-700/80 dark:text-emerald-400">
                    {INSTRUMENT_MAP[instrument]?.label}
                  </span>
                </div>
                <div className="mt-1 font-mono text-2xl font-bold tracking-tight text-emerald-800 dark:text-emerald-300 num">
                  {tnd(netToCollect)} <span className="text-sm font-medium">TND</span>
                </div>
              </div>

              {/* Actions */}
              <div className="space-y-2">
                <Button
                  type="button"
                  size="lg"
                  disabled={pending}
                  onClick={handleSettle}
                  className="w-full bg-emerald-700 text-white hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  {pending ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Validation…
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="size-4" />
                      Valider l&apos;encaissement → Soldée
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full text-xs"
                  onClick={() =>
                    exportHandoverSlipPdf([selectedInv], "Caisse", selectedInv.clientName, user.fullName)
                  }
                >
                  <Printer className="size-3.5 text-[#0F265C] dark:text-blue-400" />
                  Imprimer Bordereau PDF
                </Button>
              </div>
            </div>
          )}
        </aside>
      </div>

      <InvoiceDrawer
        inv={invoices.find((i) => i.number === drawerNo) ?? null}
        user={user}
        onClose={() => setDrawerNo(null)}
      />
    </div>
  );
}

function TreasuryKpi({
  accent,
  icon: Icon,
  iconClass,
  label,
  value,
  sub,
  valueClass,
  onClick,
}: {
  accent: string;
  icon: typeof Banknote;
  iconClass: string;
  label: string;
  value: string;
  sub: string;
  valueClass?: string;
  onClick?: () => void;
}) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      onClick={onClick}
      className={clsx(
        "card border-t-2 p-4 text-left transition-colors duration-150",
        accent,
        onClick && "cursor-pointer hover:border-slate-300 dark:hover:border-slate-700"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {label}
        </span>
        <span className={clsx("grid size-7 shrink-0 place-items-center rounded-md border", iconClass)}>
          <Icon className="size-3.5" />
        </span>
      </div>
      <div className={clsx("mt-2 font-mono text-2xl font-bold tracking-tight num", valueClass ?? "text-slate-950 dark:text-white")}>
        {value}
      </div>
      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 num">{sub}</div>
    </Tag>
  );
}

