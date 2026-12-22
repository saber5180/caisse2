"use client";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell, Legend } from "recharts";
import {
  Settings2, Search, ChevronRight, ShieldCheck, Check, X, FileSpreadsheet, Database, UploadCloud, AlertTriangle, ArrowUpRight,
} from "lucide-react";
import type { ImportReportDTO, InvoiceDTO } from "@/lib/data";
import type { SessionUser } from "@/lib/auth";
import type { Rule } from "@/lib/sla";
import { ACTION_LABELS, DEPARTMENTS, DEPT_ORDER, WAIVER_REASONS, type DeptKey } from "@/lib/constants";
import { date, dateTime, int, tnd, tndFull } from "@/lib/format";
import { decideCommercialWaiver, exportDatabaseBackupJson, searchAuditByNumber, type AuditSearchDTO } from "@/app/actions";
import { exportUpdatedGlobalSheetXlsx } from "@/lib/exporters";
import { CustomerBadge, DeptBadge, Empty, SlaPill, StatusBadge, WaiverBadge } from "./ui";
import InvoiceDrawer from "./InvoiceDrawer";
import ImportModal from "./ImportModal";
import { useToast } from "./Toast";

type Props = {
  user: SessionUser;
  invoices: InvoiceDTO[];
  rules: Rule[];
  reports: ImportReportDTO[];
};

export default function ControlTower({ user, invoices, rules, reports }: Props) {
  const [openNo, setOpenNo] = useState<string | null>(null);
  const [focusDept, setFocusDept] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [auditQ, setAuditQ] = useState("");
  const [audit, setAudit] = useState<AuditSearchDTO | null | undefined>(undefined);
  const [pending, start] = useTransition();
  const toast = useToast();

  const active = useMemo(() => invoices.filter((i) => i.status !== "PAID_SETTLED"), [invoices]);
  const settled = useMemo(() => invoices.filter((i) => i.status === "PAID_SETTLED"), [invoices]);
  const late = useMemo(() => active.filter((i) => i.sla.status === "late"), [active]);
  const pendingWaivers = useMemo(() => active.filter((i) => i.waiverStatus === "PENDING"), [active]);
  const sum = (a: InvoiceDTO[]) => a.reduce((s, i) => s + i.amount, 0);

  const deptStats = useMemo(() => {
    return DEPT_ORDER.filter((d) => d !== "CONTROLLING").map((d: DeptKey) => {
      const rule = rules.find((r) => r.key === d);
      const rows = active.filter((i) => i.department === d);
      const lateCount = rows.filter((i) => i.sla.status === "late").length;
      const cap = rule?.capacity ?? 200;
      const pct = cap ? Math.round((rows.length / cap) * 100) : 0;
      return {
        key: d,
        step: DEPARTMENTS[d].step,
        label: DEPARTMENTS[d].short,
        fullLabel: DEPARTMENTS[d].label,
        home: DEPARTMENTS[d].home,
        count: rows.length,
        lateCount,
        amount: Math.round(sum(rows)),
        cap,
        pct,
        over: rows.length > cap,
        slaDays: rule?.slaDays ?? 0,
      };
    });
  }, [active, rules]);

  const alertList = useMemo(
    () => (focusDept ? late.filter((i) => i.department === focusDept) : late)
      .sort((a, b) => (a.sla.remainingDays ?? 0) - (b.sla.remainingDays ?? 0)),
    [late, focusDept]
  );

  const decideWaiver = (number: string, decision: "APPROVED" | "REJECTED") =>
    start(async () => {
      const r = await decideCommercialWaiver(number, decision);
      r.ok ? toast("success", r.message ?? "Enregistré") : toast("error", r.error ?? "Erreur");
    });

  const downloadBackup = () =>
    start(async () => {
      const r = await exportDatabaseBackupJson();
      if (!r.ok) return toast("error", r.error);
      const blob = new Blob([r.data], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `FactoTrack_Backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast("success", "Sauvegarde complète téléchargée.");
    });

  const runAudit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!auditQ.trim()) return;
    start(async () => setAudit(await searchAuditByNumber(auditQ)));
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[#1E3A8A]">8. Supervision Globale 360° · GMS, Clients Divers &amp; Caisse</div>
          <h1 className="mt-0.5 text-xl font-bold tracking-tight text-slate-950">Tour de Contrôle Controlling</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setImportOpen(true)} className="btn-primary">
            <UploadCloud className="size-3.5" />Importer Sage X3
          </button>
          <button onClick={() => exportUpdatedGlobalSheetXlsx(invoices, "FactoTrack_Global_360")} className="btn-ghost">
            <FileSpreadsheet className="size-3.5 text-emerald-700" />Export Global Sheet (.xlsx)
          </button>
          <button disabled={pending} onClick={downloadBackup} className="btn-ghost">
            <Database className="size-3.5 text-[#1E3A8A]" />Backup BDD (.json)
          </button>
          <Link href="/controlling/settings" className="btn-ghost">
            <Settings2 className="size-3.5" />Administration
          </Link>
        </div>
      </div>

      {/* 4 Executive KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Encours Global Actif</div>
          <div className="mt-1.5 text-2xl font-bold text-[#1E3A8A] num">{tnd(sum(active))} TND</div>
          <div className="mt-0.5 text-xs text-slate-500 num">
            {int(active.length)} factures · GMS: {active.filter((i) => i.customerType === "GMS").length} · Divers: {active.filter((i) => i.customerType === "MISC").length}
          </div>
        </div>

        <div className={clsx("card p-4", pendingWaivers.length > 0 && "border-amber-300 bg-amber-50/40")}>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Dérogations à approuver</div>
          <div className={clsx("mt-1.5 text-2xl font-bold num", pendingWaivers.length > 0 ? "text-amber-700" : "text-slate-950")}>
            {int(pendingWaivers.length)} demande(s)
          </div>
          <div className="mt-0.5 text-xs text-slate-500 num">
            {tnd(sum(pendingWaivers))} TND · {active.filter((i) => i.waiverStatus === "APPROVED").length} approuvée(s)
          </div>
        </div>

        <div className={clsx("card p-4", late.length > 0 && "border-rose-200 bg-rose-50/40")}>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Alertes Retards / Goulots</div>
          <div className={clsx("mt-1.5 text-2xl font-bold num", late.length > 0 ? "text-rose-700" : "text-slate-950")}>
            {tnd(sum(late))} TND
          </div>
          <div className="mt-0.5 text-xs text-slate-500 num">{int(late.length)} facture(s) hors délai SLA</div>
        </div>

        <div className="card border-emerald-200/80 bg-emerald-50/20 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total Payées / Soldées</div>
          <div className="mt-1.5 text-2xl font-bold text-emerald-700 num">{tnd(sum(settled))} TND</div>
          <div className="mt-0.5 text-xs text-slate-500 num">
            {int(settled.length)} clôturées · Caisse: {settled.filter((i) => i.settledBy === "CASHIER").length} · X3: {settled.filter((i) => i.settledBy === "POSTING").length}
          </div>
        </div>
      </div>

      {/* CRITICAL: Commercial Waivers Pending Controlling Approval */}
      {pendingWaivers.length > 0 && (
        <section className="card overflow-hidden border-amber-300">
          <div className="flex items-center justify-between border-b border-amber-200 bg-amber-50 px-4 py-3">
            <div className="flex items-center gap-2 text-amber-950">
              <ShieldCheck className="size-4 text-amber-700" />
              <h2 className="text-[13px] font-bold">File d&apos;approbation — Dérogations Commerciales en attente ({pendingWaivers.length})</h2>
            </div>
            <span className="text-xs font-medium text-amber-800">Un clic pour débloquer sans alerte retard</span>
          </div>
          <div className="divide-y divide-slate-100">
            {pendingWaivers.map((i) => (
              <div key={i.number} className="flex flex-wrap items-center gap-3 px-4 py-3 text-xs hover:bg-amber-50/30">
                <button onClick={() => setOpenNo(i.number)} className="min-w-[160px] text-left">
                  <div className="font-mono font-bold text-[#1E3A8A] hover:underline">{i.number}</div>
                  <div className="text-slate-600">{i.clientName}</div>
                </button>
                <div className="flex items-center gap-1.5">
                  <CustomerBadge type={i.customerType} isTicketResto={i.isTicketResto} />
                  <DeptBadge dept={i.department} />
                </div>
                <div className="min-w-[220px] flex-1">
                  <div className="font-semibold text-slate-900">{WAIVER_REASONS[i.waiverReason ?? ""] ?? i.waiverReason}</div>
                  <div className="text-[11px] text-slate-600">
                    Accord : <b>{i.waiverManager}</b>
                    {i.waiverDueDate && <> · Nouv. éch. : <b>{date(i.waiverDueDate)}</b></>}
                    {i.waiverAmount != null && <> · Montant : <b className="num">{tndFull(i.waiverAmount)}</b></>}
                  </div>
                  {i.waiverNote && <div className="truncate text-[11px] italic text-slate-500">« {i.waiverNote} »</div>}
                </div>
                <div className="text-right font-bold text-slate-950 num">{tnd(i.amount)} TND</div>
                <div className="flex gap-1.5">
                  <button disabled={pending} onClick={() => decideWaiver(i.number, "APPROVED")} className="btn-success px-2.5 py-1 text-xs">
                    <Check className="size-3.5" />Approuver
                  </button>
                  <button disabled={pending} onClick={() => decideWaiver(i.number, "REJECTED")} className="btn-danger px-2.5 py-1 text-xs">
                    <X className="size-3.5" />Refuser
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 7 Operational Departments Supervision Strip */}
      <section className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {deptStats.map((d) => (
          <Link key={d.key} href={d.home} className="card group p-3 transition hover:border-[#1E3A8A]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#1E3A8A]">{d.step}. {d.label}</span>
              <ArrowUpRight className="size-3.5 text-slate-300 transition group-hover:text-[#1E3A8A]" />
            </div>
            <div className="mt-2 text-lg font-bold text-slate-950 num">{int(d.count)}</div>
            <div className="text-[11px] text-slate-500 num">{tnd(d.amount)} TND</div>
            <div className="mt-2 flex items-center justify-between text-[10px] num">
              <span className={d.over ? "font-bold text-rose-600" : "text-slate-400"}>{d.count}/{d.cap} ({d.pct}%)</span>
              {d.lateCount > 0 && <span className="rounded bg-rose-100 px-1 font-bold text-rose-700">{d.lateCount} retard</span>}
            </div>
          </Link>
        ))}
      </section>

      {/* Recharts: Exposure & Saturation */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-4">
          <h2 className="text-[13px] font-bold text-slate-950">Exposition financière par département (TND)</h2>
          <p className="mb-3 text-[11px] text-slate-500">Montant TTC en cours dans chaque service (hors factures soldées)</p>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptStats} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} width={44} />
                <Tooltip cursor={{ fill: "#f8fafc" }} contentStyle={{ borderRadius: 6, border: "1px solid #e2e8f0", fontSize: 12 }}
                  formatter={(v) => [`${tnd(Number(v ?? 0))} TND`, "Encours"]} />
                <Bar dataKey="amount" fill="#1E3A8A" radius={[4, 4, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card p-4">
          <h2 className="text-[13px] font-bold text-slate-950">Taux de saturation &amp; capacité (%)</h2>
          <p className="mb-3 text-[11px] text-slate-500">Volume actif vs seuil de capacité configuré</p>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptStats} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} unit="%" width={38} />
                <Tooltip cursor={{ fill: "#f8fafc" }} contentStyle={{ borderRadius: 6, border: "1px solid #e2e8f0", fontSize: 12 }}
                  formatter={(v, _n, p) => [`${p?.payload?.count ?? 0} / ${p?.payload?.cap ?? 0} (${v ?? 0}%)`, "Saturation"]} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="pct" name="Saturation %" radius={[4, 4, 0, 0]} maxBarSize={38}>
                  {deptStats.map((d) => <Cell key={d.key} fill={d.over ? "#e11d48" : d.pct > 75 ? "#d97706" : "#3B82F6"} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Overdue Bottlenecks Table */}
      <div className="grid gap-4 xl:grid-cols-[320px_1fr]">
        <section className="card p-4">
          <h2 className="flex items-center gap-1.5 text-[13px] font-bold text-slate-950">
            <AlertTriangle className="size-4 text-rose-600" />Goulots &amp; Retards par département
          </h2>
          <p className="mb-3 text-[11px] text-slate-500">Hors dérogations commerciales approuvées</p>
          <div className="space-y-1.5">
            <button onClick={() => setFocusDept(null)} className={clsx("w-full rounded-md px-3 py-2 text-left text-xs font-semibold", !focusDept ? "bg-[#1E3A8A] text-white" : "text-slate-700 hover:bg-slate-100")}>
              Tous les départements ({late.length})
            </button>
            {deptStats.filter((d) => d.lateCount > 0).map((d) => (
              <button key={d.key} onClick={() => setFocusDept(focusDept === d.key ? null : d.key)}
                className={clsx("flex w-full items-center justify-between rounded-md border px-3 py-2 text-xs transition",
                  focusDept === d.key ? "border-rose-300 bg-rose-50 font-semibold text-rose-900" : "border-slate-100 hover:bg-slate-50")}>
                <span>{d.fullLabel}</span>
                <span className="font-bold text-rose-700 num">{d.lateCount}</span>
              </button>
            ))}
            {late.length === 0 && <p className="py-4 text-center text-xs text-slate-500">Aucun retard détecté.</p>}
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="text-[13px] font-bold text-slate-950">Factures en dépassement SLA</h2>
            <span className="text-xs text-slate-500 num">{alertList.length} facture(s)</span>
          </div>
          <div className="scroll-thin max-h-[340px] overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-[10.5px] font-bold uppercase tracking-wider text-slate-500 shadow-[inset_0_-1px_0_#e2e8f0]">
                <tr>
                  <th className="px-3 py-2">NUM_FACTURE</th>
                  <th className="px-3 py-2">Client</th>
                  <th className="px-3 py-2">Département</th>
                  <th className="px-3 py-2 text-right">Montant TTC</th>
                  <th className="px-3 py-2">Délai</th>
                  <th className="w-8 px-2 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {alertList.map((i) => (
                  <tr key={i.number} onClick={() => setOpenNo(i.number)} className="cursor-pointer hover:bg-rose-50/40">
                    <td className="px-3 py-2 font-mono font-semibold text-slate-950">{i.number}</td>
                    <td className="px-3 py-2">
                      <div className="font-medium text-slate-800">{i.clientName}</div>
                      <div className="mt-0.5 flex gap-1"><CustomerBadge type={i.customerType} isTicketResto={i.isTicketResto} /><WaiverBadge status={i.waiverStatus} /></div>
                    </td>
                    <td className="px-3 py-2"><DeptBadge dept={i.department} /></td>
                    <td className="px-3 py-2 text-right font-semibold num">{tnd(i.amount)}</td>
                    <td className="px-3 py-2"><SlaPill sla={i.sla} /></td>
                    <td className="px-2 py-2 text-slate-400"><ChevronRight className="size-3.5" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {alertList.length === 0 && <Empty title="Aucun retard" text="Tous les départements respectent les délais." />}
          </div>
        </section>
      </div>

      {/* Audit Search & Import Reports */}
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="card p-4">
          <h2 className="text-[13px] font-bold text-slate-950">Recherche Piste d&apos;Audit (NUM_FACTURE)</h2>
          <form onSubmit={runAudit} className="mt-2.5 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
              <input value={auditQ} onChange={(e) => setAuditQ(e.target.value)} placeholder="ex. FC2026-00458" className="input pl-8 font-mono" list="all-invs" />
              <datalist id="all-invs">{invoices.slice(0, 300).map((i) => <option key={i.number} value={i.number} />)}</datalist>
            </div>
            <button className="btn-primary" disabled={pending}>Auditer</button>
          </form>
          {audit === null && <p className="mt-3 rounded border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">Aucune facture trouvée pour ce numéro.</p>}
          {audit && (
            <div className="mt-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50 p-2.5 text-xs">
                <div><span className="font-mono font-bold text-[#1E3A8A]">{audit.number}</span> · {audit.clientName} · <b className="num">{tnd(audit.amount)} TND</b></div>
                <div className="flex items-center gap-1.5"><DeptBadge dept={audit.department} /><StatusBadge status={audit.status} /><WaiverBadge status={audit.waiverStatus} /></div>
              </div>
              <table className="w-full text-left text-[11px]">
                <thead><tr className="border-b border-slate-200 text-slate-500"><th className="py-1.5">Date / Heure</th><th>Action</th><th>Par</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {audit.logs.map((l) => (
                    <tr key={l.id}>
                      <td className="py-1.5 pr-2 whitespace-nowrap text-slate-500 num">{dateTime(l.createdAt)}</td>
                      <td className="pr-2"><div className="font-semibold text-slate-900">{ACTION_LABELS[l.action] ?? l.action}</div>{l.details && <div className="text-slate-500">{l.details}</div>}</td>
                      <td className="whitespace-nowrap text-slate-700">{l.userName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card p-4">
          <h2 className="text-[13px] font-bold text-slate-950">Historique des Imports Sage X3 (14 colonnes)</h2>
          <p className="mb-3 text-[11px] text-slate-500">Traçabilité des routages intelligents</p>
          {reports.length === 0 ? <Empty title="Aucun import" text="Les bilans quotidiens apparaîtront ici." /> : (
            <div className="divide-y divide-slate-100">
              {reports.map((r) => (
                <div key={r.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-900">{r.fileName}</span>
                    <span className="text-[11px] text-slate-400 num">{dateTime(r.createdAt)} · {r.userName}</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10.5px] num">
                    <span className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-semibold text-[#1E3A8A]">+{r.created} créées · {r.updated} MAJ</span>
                    <span className="rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-rose-800">P1 Récl: {r.routedClaims}</span>
                    <span className="rounded border border-purple-200 bg-purple-50 px-1.5 py-0.5 text-purple-800">P2 TR: {r.routedTicketResto}</span>
                    <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-amber-800">P3 NonReçu: {r.routedNonRecu}</span>
                    <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-slate-700">P4 GMS: {r.routedGms} · P5 Divers: {r.routedMisc}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <InvoiceDrawer inv={invoices.find((i) => i.number === openNo) ?? null} user={user} onClose={() => setOpenNo(null)} />
      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
}
