"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ArrowLeft, Building2, Database, Plus, Save, Shield, Timer, Trash2, UserPlus } from "lucide-react";
import {
  createDepartmentUser, deleteGmsCustomer, exportDatabaseBackupJson, saveSlaRule,
  toggleUserActive, upsertGmsCustomer,
} from "@/app/actions";
import { DEPARTMENTS, DEPT_ORDER, type DeptKey } from "@/lib/constants";
import type { GmsCustomerDTO, UserDTO } from "@/lib/data";
import type { Rule } from "@/lib/sla";
import { useToast } from "./Toast";

export default function Settings({ rules, gmsCustomers, users }: { rules: Rule[]; gmsCustomers: GmsCustomerDTO[]; users: UserDTO[] }) {
  const toast = useToast();
  const [pending, start] = useTransition();

  const [draft, setDraft] = useState<Record<string, { d: string; cap: string }>>(
    Object.fromEntries(rules.map((r) => [r.key, { d: String(r.slaDays), cap: String(r.capacity) }]))
  );
  const [newGms, setNewGms] = useState({ code: "", name: "", termDays: "15" });
  const [newUser, setNewUser] = useState({ username: "", fullName: "", department: "FILING" as DeptKey, password: "" });

  const run = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) =>
    start(async () => {
      const r = await fn();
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
      toast("success", "Sauvegarde JSON téléchargée.");
    });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <Link href="/controlling" className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F265C] hover:underline dark:text-blue-400">
            <ArrowLeft className="size-3.5" />Retour Tour de Contrôle 360°
          </Link>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-950 dark:text-white">Administration Controlling</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">Liste des clients GMS (routage Priorité 4), comptes utilisateurs isolés par département, délais SLA &amp; sauvegardes.</p>
        </div>
        <button disabled={pending} onClick={downloadBackup} className="btn-primary">
          <Database className="size-3.5" />Sauvegarde Complète BDD (.json)
        </button>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {/* GMS Customer Registry */}
        <section className="card overflow-hidden border-t-2 border-t-[#0F265C] dark:border-t-blue-500">
          <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <Building2 className="size-4 text-[#0F265C] dark:text-blue-400" />
            <h2 className="text-[13px] font-bold text-slate-950 dark:text-white">Référentiel Clients GMS (Routage Priorité 4)</h2>
          </div>
          <div className="space-y-2 p-4">
            {gmsCustomers.map((c) => (
              <div key={c.code} className="flex items-center gap-3 rounded-md border border-slate-200 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/50">
                <span className="w-20 font-mono font-bold text-[#0F265C] dark:text-blue-400">{c.code}</span>
                <span className="flex-1 truncate font-semibold text-slate-800 dark:text-slate-200">{c.name}</span>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 num dark:bg-slate-800 dark:text-slate-300">{c.termDays}j</span>
                <button disabled={pending} onClick={() => run(() => deleteGmsCustomer(c.code))} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400">
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(() => upsertGmsCustomer(newGms.code, newGms.name, Number(newGms.termDays)));
                setNewGms({ code: "", name: "", termDays: "15" });
              }}
              className="mt-3 flex flex-wrap gap-2 rounded-md border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <input required value={newGms.code} onChange={(e) => setNewGms({ ...newGms, code: e.target.value })} placeholder="CODE_CLIENT" className="input w-28 font-mono uppercase" />
              <input required value={newGms.name} onChange={(e) => setNewGms({ ...newGms, name: e.target.value })} placeholder="NOM_CLIENT (ex. CARREFOUR)" className="input flex-1" />
              <input type="number" min="1" value={newGms.termDays} onChange={(e) => setNewGms({ ...newGms, termDays: e.target.value })} className="input w-16 num" title="Délai (jours)" />
              <button disabled={pending} className="btn-primary px-3"><Plus className="size-3.5" /></button>
            </form>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Tout client absent de cette liste est automatiquement routé vers les Clients Divers (Priorité 5).</p>
          </div>
        </section>

        {/* SLA & Capacity Rules */}
        <section className="card overflow-hidden border-t-2 border-t-[#D4AF37] dark:border-t-amber-400">
          <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <Timer className="size-4 text-[#D4AF37] dark:text-amber-400" />
            <h2 className="text-[13px] font-bold text-slate-950 dark:text-white">Délais SLA &amp; Capacités par département</h2>
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <th className="px-4 py-2">Département</th>
                <th className="px-3 py-2">Délai (j)</th>
                <th className="px-3 py-2">Capacité</th>
                <th />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rules.map((r) => {
                const d = draft[r.key] ?? { d: String(r.slaDays), cap: String(r.capacity) };
                const dirty = Number(d.d) !== r.slaDays || Number(d.cap) !== r.capacity;
                return (
                  <tr key={r.key}>
                    <td className="px-4 py-2 font-medium text-slate-900 dark:text-slate-100">{r.label}</td>
                    <td className="px-3 py-2"><input type="number" min="1" value={d.d} onChange={(e) => setDraft({ ...draft, [r.key]: { ...d, d: e.target.value } })} className="input w-16 num" /></td>
                    <td className="px-3 py-2"><input type="number" min="1" value={d.cap} onChange={(e) => setDraft({ ...draft, [r.key]: { ...d, cap: e.target.value } })} className="input w-20 num" /></td>
                    <td className="px-4 py-2 text-right">
                      <button disabled={!dirty || pending} onClick={() => run(() => saveSlaRule(r.key, Number(d.d), Number(d.cap)))}
                        className={clsx("btn px-2 py-1", dirty ? "btn-primary" : "text-slate-300 dark:text-slate-700")}>
                        <Save className="size-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>

      {/* Department User Accounts */}
      <section className="card overflow-hidden border-t-2 border-t-emerald-600 dark:border-t-emerald-500">
        <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Shield className="size-4 text-emerald-700 dark:text-emerald-400" />
          <h2 className="text-[13px] font-bold text-slate-950 dark:text-white">Comptes utilisateurs dédiés (Isolation par département)</h2>
        </div>
        <div className="grid gap-4 p-4 lg:grid-cols-[1.4fr_1fr]">
          <div className="divide-y divide-slate-100 rounded-md border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {users.map((u) => (
              <div key={u.id} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">{u.fullName} <code className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-[#0F265C] dark:bg-slate-800 dark:text-blue-400">@{u.username}</code></div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{DEPARTMENTS[u.department as DeptKey]?.label ?? u.department}</div>
                </div>
                <button disabled={pending} onClick={() => run(() => toggleUserActive(u.id))}
                  className={clsx("rounded border px-2 py-0.5 text-[11px] font-semibold",
                    u.active ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300" : "border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400")}>
                  {u.active ? "Actif" : "Désactivé"}
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(() => createDepartmentUser(newUser.username, newUser.fullName, newUser.department, newUser.password));
              setNewUser({ username: "", fullName: "", department: "FILING", password: "" });
            }}
            className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60"
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white"><UserPlus className="size-3.5 text-[#1E3A8A] dark:text-blue-400" />Créer un compte opérateur</div>
            <input required value={newUser.fullName} onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })} placeholder="Nom complet" className="input" />
            <input required value={newUser.username} onChange={(e) => setNewUser({ ...newUser, username: e.target.value })} placeholder="Identifiant (username)" className="input font-mono" />
            <select value={newUser.department} onChange={(e) => setNewUser({ ...newUser, department: e.target.value as DeptKey })} className="input">
              {DEPT_ORDER.map((k) => <option key={k} value={k}>{DEPARTMENTS[k].label}</option>)}
            </select>
            <input required type="password" minLength={6} value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} placeholder="Mot de passe (min. 6 car.)" className="input" />
            <button disabled={pending} className="btn-primary w-full text-xs">Créer le compte</button>
          </form>
        </div>
      </section>
    </div>
  );
}
