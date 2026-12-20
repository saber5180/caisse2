"use client";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell, Legend } from "recharts";
import { Settings2, Search, Hourglass, ChevronRight } from "lucide-react";
import type { ImportReportDTO, InvoiceDTO } from "@/lib/data";
import type { SessionUser } from "@/lib/auth";
import type { Rule } from "@/lib/sla";
import { ACTION_LABELS, SERVICES, STAGES, type ServiceKey } from "@/lib/constants";
import { dateTime, duration, int, slaLabel, tnd } from "@/lib/format";
import { getAudit, type AuditDTO } from "@/app/actions";
import { SlaPill, StageBadge, svc, Empty } from "./ui";
import InvoiceDrawer from "./InvoiceDrawer";

type Props = { user: SessionUser; invoices: InvoiceDTO[]; rules: Rule[]; reports: ImportReportDTO[]; paidToday: { count: number; amount: number } };

export default function ControlTower({ user, invoices, rules, reports, paidToday }: Props) {
  const [openNo, setOpenNo] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [auditQ, setAuditQ] = useState("");
  const [audit, setAudit] = useState<AuditDTO | null | undefined>(undefined);
  const [searching, start] = useTransition();

  const late = invoices.filter((i) => i.sla.status === "late");
  const sum = (a: InvoiceDTO[]) => a.reduce((s, i) => s + i.balance, 0);

  const gauges = useMemo(() => {
    const keys = ["CAISSE", "CLASSEMENT", "TRAITEMENT", "PREPARATION", "LOT_ENVOYE", "IMPUTATION", "RECOUVREMENT", "COMMERCIAL"];
    return keys.map((k) => {
      const rule = rules.find((r) => r.key === k);
      const rows = k === "LOT_ENVOYE" ? invoices.filter((i) => i.stage === "LOT_ENVOYE")
        : k === "PREPARATION" ? invoices.filter((i) => i.responsible === k && i.stage !== "LOT_ENVOYE")
        : invoices.filter((i) => i.responsible === k);
      const n = rows.length;
      const cap = rule?.capacity ?? 0;
      return {
        k,
        label: k === "LOT_ENVOYE" ? "Siège GMS" : SERVICES[k as ServiceKey].short,
        n,
        cap,
        pct: cap ? Math.round((n / cap) * 100) : 0,
        over: cap > 0 && n > cap,
        amount: Math.round(sum(rows)),
        sla: rule?.slaHours ?? 0,
      };
    });
  }, [invoices, rules]);

  const alertsBySvc = useMemo(() => {
    const m = new Map<string, InvoiceDTO[]>();
    for (const i of late) m.set(i.responsible, [...(m.get(i.responsible) ?? []), i]);
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [late]);
  const maxAlert = Math.max(1, ...alertsBySvc.map(([, a]) => a.length));
  const alertList = (focus ? late.filter((i) => i.responsible === focus) : late).sort((a, b) => (a.sla.remainingH ?? 0) - (b.sla.remainingH ?? 0));

  const searchAudit = (e: React.FormEvent) => { e.preventDefault(); if (auditQ.trim()) start(async () => setAudit(await getAudit(auditQ))); };
  const timePerService = audit ? audit.logs.filter((l) => l.durationMs != null && l.fromService).reduce<Record<string, number>>((m, l) => ({ ...m, [l.fromService!]: (m[l.fromService!] ?? 0) + l.durationMs! }), {}) : {};

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4">
        <div>
          <div className="text-[12px] text-zinc-500">Supervision 360° · Clients Divers &amp; GMS</div>
          <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-zinc-950">Tour de Contrôle Controlling</h1>
        </div>
        {user.service === "CONTROLLING" && (
          <Link href="/controlling/settings" className="btn-ghost"><Settings2 className="size-3.5" />Paramétrage SLA &amp; Modes</Link>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[
          { l: "Total en cours", v: `${tnd(sum(invoices))} TND`, s: `${int(invoices.length)} factures` },
          { l: "Clients Divers", v: `${tnd(sum(invoices.filter((i) => i.module === "DIVERS")))} TND`, s: `${int(invoices.filter((i) => i.module === "DIVERS").length)} factures` },
          { l: "Module GMS", v: `${tnd(sum(invoices.filter((i) => i.module === "GMS")))} TND`, s: `${int(invoices.filter((i) => i.module === "GMS").length)} factures` },
          { l: "Alertes rouges SLA", v: `${tnd(sum(late))} TND`, s: `${int(late.length)} en dépassement`, danger: late.length > 0 },
          { l: "Payées Sage X3 (jour)", v: `− ${tnd(paidToday.amount)} TND`, s: `${int(paidToday.count)} supprimées`, success: true },
        ].map((k) => (
          <div key={k.l} className={clsx("card p-4", k.danger && "border-rose-200 bg-rose-50/30")}>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{k.l}</div>
            <div className={clsx("mt-1.5 text-xl font-semibold tracking-tight num", k.danger ? "text-rose-700" : k.success ? "text-emerald-700" : "text-zinc-950")}>{k.v}</div>
            <div className="mt-0.5 text-[12px] text-zinc-500 num">{k.s}</div>
          </div>
        ))}
      </div>

      {/* Recharts: Exposure & Capacity */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-[13px] font-semibold text-zinc-950">Exposition financière par service (TND)</h2>
              <p className="text-[11px] text-zinc-500">Encours total imputé à chaque service</p>
            </div>
          </div>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={gauges} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f4f4f5" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#71717a" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#71717a" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} width={44} />
                <Tooltip cursor={{ fill: "#f4f4f5" }} contentStyle={{ borderRadius: 6, border: "1px solid #e4e4e7", fontSize: 12 }} formatter={(v) => [`${tnd(Number(v ?? 0))} TND`, "Encours"]} />
                <Bar dataKey="amount" fill="#18181b" radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-[13px] font-semibold text-zinc-950">Taux de saturation des services (%)</h2>
              <p className="text-[11px] text-zinc-500">Stock actif vs capacité max (base 100 factures / jour)</p>
            </div>
          </div>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={gauges} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f4f4f5" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#71717a" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#71717a" }} axisLine={false} tickLine={false} unit="%" width={38} />
                <Tooltip cursor={{ fill: "#f4f4f5" }} contentStyle={{ borderRadius: 6, border: "1px solid #e4e4e7", fontSize: 12 }}
                  formatter={(v, _n, p) => [`${p?.payload?.n ?? 0} / ${p?.payload?.cap ?? 0} (${v ?? 0}%)`, "Saturation"]} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="pct" name="Saturation %" radius={[4, 4, 0, 0]} maxBarSize={36}>
                  {gauges.map((g) => <Cell key={g.k} fill={g.over ? "#e11d48" : g.pct > 80 ? "#d97706" : "#3f3f46"} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2 border-t border-zinc-100 pt-3 text-[11px] sm:grid-cols-8">
            {gauges.map((g) => (
              <div key={g.k} className={clsx("rounded border px-2 py-1 text-center num", g.over ? "border-rose-200 bg-rose-50 text-rose-800" : "border-zinc-100 bg-zinc-50 text-zinc-700")}>
                <div className="font-semibold">{g.n}/{g.cap}</div>
                <div className="truncate text-[10px] text-zinc-500">{g.label} · {slaLabel(g.sla)}</div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Alerts by Service + Late Table */}
      <div className="grid gap-4 xl:grid-cols-[360px_1fr]">
        <section className="card p-4">
          <h2 className="text-[13px] font-semibold text-zinc-950">Alertes rouges par service</h2>
          <p className="mb-3 text-[11px] text-zinc-500">Cliquez un service pour filtrer la liste</p>
          {alertsBySvc.length === 0 ? <Empty title="Aucun dépassement" text="Tous les services respectent leurs délais SLA." /> : (
            <div className="space-y-1.5">
              <button onClick={() => setFocus(null)} className={clsx("w-full rounded-md px-3 py-2 text-left text-[12px] font-medium", !focus ? "bg-zinc-950 text-white" : "text-zinc-700 hover:bg-zinc-100")}>
                Tous les services ({late.length})
              </button>
              {alertsBySvc.map(([s, a]) => (
                <button key={s} onClick={() => setFocus(focus === s ? null : s)}
                  className={clsx("w-full rounded-md border p-2.5 text-left transition", focus === s ? "border-rose-300 bg-rose-50" : "border-zinc-100 hover:bg-zinc-50")}>
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-medium text-zinc-900">{SERVICES[s as ServiceKey]?.label ?? s}</span>
                    <span className="font-semibold text-rose-700 num">{a.length} · {tnd(sum(a))}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-rose-100">
                    <div className="h-full rounded-full bg-rose-600" style={{ width: `${(a.length / maxAlert) * 100}%` }} />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
            <h2 className="text-[13px] font-semibold text-zinc-950">Factures en dépassement SLA {focus && <span className="text-rose-700">· {svc(focus)}</span>}</h2>
            <span className="text-[12px] text-zinc-500 num">{alertList.length} lignes</span>
          </div>
          <div className="scroll-thin max-h-[380px] overflow-auto">
            <table className="w-full text-left text-[12px]">
              <thead className="sticky top-0 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 shadow-[inset_0_-1px_0_#e4e4e7]">
                <tr>
                  <th className="px-3 py-2">N° Facture</th>
                  <th className="px-3 py-2">Client</th>
                  <th className="px-3 py-2">Étape</th>
                  <th className="px-3 py-2 text-right">Solde TND</th>
                  <th className="px-3 py-2">Retard</th>
                  <th className="w-8 px-2 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {alertList.map((i) => (
                  <tr key={i.number} onClick={() => setOpenNo(i.number)} className="cursor-pointer hover:bg-rose-50/40">
                    <td className="px-3 py-2 font-mono font-semibold text-zinc-950">{i.number}</td>
                    <td className="px-3 py-2 text-zinc-700">{i.clientName} <span className="text-zinc-400">· {i.module}</span></td>
                    <td className="px-3 py-2"><StageBadge stage={i.stage} /></td>
                    <td className="px-3 py-2 text-right font-semibold num">{tnd(i.balance)}</td>
                    <td className="px-3 py-2"><SlaPill sla={i.sla} /></td>
                    <td className="px-2 py-2 text-zinc-400"><ChevronRight className="size-3.5" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {alertList.length === 0 && <Empty title="Rien à signaler" text="Aucune facture en dépassement." />}
          </div>
        </section>
      </div>

      {/* Audit & Import Reports */}
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="card p-4">
          <h2 className="text-[13px] font-semibold text-zinc-950">Journal d&apos;audit par N° de facture</h2>
          <form onSubmit={searchAudit} className="mt-3 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-zinc-400" />
              <input value={auditQ} onChange={(e) => setAuditQ(e.target.value)} placeholder="ex. FC2650P227640" className="input pl-8 font-mono" list="inv-list" />
              <datalist id="inv-list">{invoices.slice(0, 300).map((i) => <option key={i.number} value={i.number} />)}</datalist>
            </div>
            <button className="btn-primary" disabled={searching}>Rechercher</button>
          </form>
          {audit === null && <p className="mt-3 rounded border border-zinc-200 bg-zinc-50 p-3 text-[12px] text-zinc-600">Facture introuvable (peut-être réglée et supprimée).</p>}
          {audit && (
            <div className="mt-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-zinc-200 bg-zinc-50 p-2.5 text-[12px]">
                <div><span className="font-mono font-semibold">{audit.number}</span> · {audit.clientName} · <b className="num">{tnd(audit.balance)} TND</b></div>
                <div className="flex items-center gap-2">
                  <StageBadge stage={audit.stage} />
                  {audit.pendingService && <span className="flex items-center gap-1 text-amber-700"><Hourglass className="size-3" />→ {svc(audit.pendingService)}</span>}
                </div>
              </div>
              {Object.keys(timePerService).length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                  {Object.entries(timePerService).map(([s, ms]) => <span key={s} className="rounded border border-zinc-200 bg-white px-2 py-0.5 text-zinc-700">{svc(s)}: <b>{duration(ms / 3.6e6)}</b></span>)}
                  <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-amber-800">{svc(audit.responsible)} (en cours): <b>{duration((Date.now() - +new Date(audit.slaStart)) / 3.6e6)}</b></span>
                </div>
              )}
              <table className="mt-3 w-full text-left text-[11px]">
                <thead><tr className="border-b border-zinc-200 text-zinc-500"><th className="py-1.5">Date</th><th>Action</th><th>Transfert</th><th>Durée</th><th>Opérateur</th></tr></thead>
                <tbody className="divide-y divide-zinc-100">
                  {audit.logs.map((l) => (
                    <tr key={l.id}>
                      <td className="py-1.5 pr-2 whitespace-nowrap text-zinc-500 num">{dateTime(l.createdAt)}</td>
                      <td className="pr-2 font-medium text-zinc-900">{ACTION_LABELS[l.action] ?? l.action}{l.reason && <div className="font-normal text-zinc-500">{l.reason}</div>}</td>
                      <td className="pr-2 text-zinc-600">{l.fromService ? svc(l.fromService) : "—"} → {l.toService ? svc(l.toService) : "—"}{l.toStage && <div className="text-zinc-400">{STAGES[l.toStage]?.label}</div>}</td>
                      <td className="pr-2 num text-zinc-600">{l.durationMs != null ? duration(l.durationMs / 3.6e6) : "—"}</td>
                      <td className="text-zinc-700">{l.userName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card p-4">
          <h2 className="text-[13px] font-semibold text-zinc-950">Bilan des imports Sage X3</h2>
          <p className="mb-3 text-[11px] text-zinc-500">Historique des synchronisations quotidiennes</p>
          {reports.length === 0 ? <Empty title="Aucun import" text="Les bilans quotidiens apparaîtront ici." /> : (
            <div className="divide-y divide-zinc-100">
              {reports.map((r) => (
                <div key={r.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex justify-between text-[12px]">
                    <span className="font-medium text-zinc-900">{r.fileName}</span>
                    <span className="text-[11px] text-zinc-400 num">{dateTime(r.createdAt)} · {r.userName}</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] num">
                    <span className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-zinc-800">+{r.added} nouvelles ({r.gms} GMS / {r.divers} Divers)</span>
                    <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-emerald-800">−{r.removed} payées · {tnd(r.removedAmount)} TND</span>
                    <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-amber-800">{r.updated} soldes MAJ</span>
                    <span className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 text-zinc-500">{r.duplicates} doublons</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <InvoiceDrawer inv={invoices.find((i) => i.number === openNo) ?? null} user={user} onClose={() => setOpenNo(null)} />
    </div>
  );
}
