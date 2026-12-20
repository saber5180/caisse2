"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ArrowLeft, Plus, Save, Trash2 } from "lucide-react";
import { deletePaymentMode, savePaymentMode, saveRule } from "@/app/actions";
import type { Rule } from "@/lib/sla";
import { useToast } from "./Toast";

type Mode = { code: string; label: string; module: string };

export default function Settings({ rules, modes }: { rules: Rule[]; modes: Mode[] }) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [draft, setDraft] = useState<Record<string, { d: string; cap: string }>>(
    Object.fromEntries(rules.map((r) => [r.key, { d: String(r.slaHours / 24), cap: String(r.capacity) }])));
  const [nm, setNm] = useState<Mode>({ code: "", label: "", module: "GMS" });
  const run = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) => start(async () => {
    const r = await fn(); r.ok ? toast("success", r.message ?? "Enregistré") : toast("error", r.error ?? "Erreur");
  });

  return (
    <div className="space-y-5">
      <div className="border-b border-zinc-200 pb-4">
        <Link href="/controlling" className="inline-flex items-center gap-1 text-[12px] font-medium text-zinc-500 hover:text-zinc-950"><ArrowLeft className="size-3.5" />Tour de contrôle</Link>
        <h1 className="mt-1 text-xl font-semibold tracking-tight text-zinc-950">Paramétrage des règles &amp; SLA</h1>
        <p className="text-[12px] text-zinc-500">Délais maximum par service, seuils de saturation et codes de mode de paiement.</p>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <section className="card overflow-hidden">
          <div className="border-b border-zinc-200 px-4 py-3"><h2 className="text-[13px] font-semibold text-zinc-950">Délais SLA &amp; capacités</h2></div>
          <table className="w-full text-[13px]">
            <thead><tr className="border-b border-zinc-200 bg-zinc-50 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-500"><th className="px-4 py-2">Service / Étape</th><th className="px-3 py-2">Délai (j)</th><th className="px-3 py-2">Stock max</th><th /></tr></thead>
            <tbody className="divide-y divide-zinc-100">
              {rules.map((r) => {
                const d = draft[r.key];
                const dirty = Number(d.d) * 24 !== r.slaHours || Number(d.cap) !== r.capacity;
                return (
                  <tr key={r.key}>
                    <td className="px-4 py-2.5"><div className="font-medium text-zinc-900">{r.label}</div><div className="text-[11px] text-zinc-400">{r.key}</div></td>
                    <td className="px-3 py-2.5"><input type="number" step="0.5" min="0" value={d.d} onChange={(e) => setDraft({ ...draft, [r.key]: { ...d, d: e.target.value } })} className="input w-20 num" /></td>
                    <td className="px-3 py-2.5"><input type="number" min="0" value={d.cap} onChange={(e) => setDraft({ ...draft, [r.key]: { ...d, cap: e.target.value } })} className="input w-24 num" /></td>
                    <td className="px-4 py-2.5 text-right">
                      <button disabled={!dirty || pending} onClick={() => run(() => saveRule(r.key, Number(d.d) * 24, Number(d.cap)))} className={clsx("btn px-2.5 py-1", dirty ? "btn-primary" : "text-zinc-300")}><Save className="size-3.5" /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <section className="card overflow-hidden">
          <div className="border-b border-zinc-200 px-4 py-3"><h2 className="text-[13px] font-semibold text-zinc-950">Modes de paiement → module</h2></div>
          <div className="space-y-2 p-4">
            {modes.map((m) => (
              <div key={m.code} className="flex items-center gap-3 rounded-md border border-zinc-200 px-3 py-2">
                <span className="w-16 font-mono text-[12px] font-semibold text-zinc-950">{m.code}</span>
                <span className="flex-1 truncate text-[12px] text-zinc-600">{m.label}</span>
                <button onClick={() => run(() => savePaymentMode(m.code, m.label, m.module === "GMS" ? "DIVERS" : "GMS"))}
                  className={clsx("rounded border px-2 py-0.5 text-[11px] font-semibold", m.module === "GMS" ? "border-zinc-950 bg-zinc-950 text-white" : "border-zinc-200 bg-zinc-100 text-zinc-700")}>
                  {m.module === "GMS" ? "GMS" : "Divers"}
                </button>
                <button onClick={() => run(() => deletePaymentMode(m.code))} className="rounded p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="size-3.5" /></button>
              </div>
            ))}
            <form onSubmit={(e) => { e.preventDefault(); run(() => savePaymentMode(nm.code, nm.label, nm.module)); setNm({ code: "", label: "", module: nm.module }); }}
              className="mt-3 flex gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2.5">
              <input required value={nm.code} onChange={(e) => setNm({ ...nm, code: e.target.value })} placeholder="Code" className="input w-20 font-mono uppercase" />
              <input value={nm.label} onChange={(e) => setNm({ ...nm, label: e.target.value })} placeholder="Libellé" className="input flex-1" />
              <select value={nm.module} onChange={(e) => setNm({ ...nm, module: e.target.value })} className="input w-24"><option value="GMS">GMS</option><option value="DIVERS">Divers</option></select>
              <button className="btn-primary px-2.5"><Plus className="size-3.5" /></button>
            </form>
            <p className="text-[11px] text-zinc-500">Les codes non paramétrés sont classés en Clients Divers lors de l&apos;import.</p>
          </div>
        </section>
      </div>
    </div>
  );
}
