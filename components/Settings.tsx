"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import clsx from "clsx";
import {
  ArrowLeft, Building2, Database, Eye, EyeOff, KeyRound, Plus, Save, Shield, Timer, Trash2, UserCheck, UserPlus, UserX, X,
} from "lucide-react";
import {
  createDepartmentUser, deleteDepartmentUser, deleteGmsCustomer, exportDatabaseBackupJson,
  resetDepartmentUserPassword, saveSlaRule, toggleUserActive, upsertGmsCustomer,
} from "@/app/actions";
import { DEPARTMENTS, DEPT_ORDER, type DeptKey } from "@/lib/constants";
import type { GmsCustomerDTO, UserDTO } from "@/lib/data";
import type { Rule } from "@/lib/sla";
import { useToast } from "./Toast";
import { Modal } from "./ui";

export default function Settings({
  rules, gmsCustomers, users, currentUserId,
}: {
  rules: Rule[]; gmsCustomers: GmsCustomerDTO[]; users: UserDTO[]; currentUserId: string;
}) {
  const toast = useToast();
  const [pending, start] = useTransition();

  const [draft, setDraft] = useState<Record<string, { d: string; cap: string }>>(
    Object.fromEntries(rules.map((r) => [r.key, { d: String(r.slaDays), cap: String(r.capacity) }]))
  );
  const [newGms, setNewGms] = useState({ code: "", name: "", termDays: "15" });
  const [newUser, setNewUser] = useState({ username: "", fullName: "", department: "FILING" as DeptKey, password: "" });
  const [showNewUserPwd, setShowNewUserPwd] = useState(false);

  const [pwdTarget, setPwdTarget] = useState<UserDTO | null>(null);
  const [pwdValue, setPwdValue] = useState("");
  const [pwdConfirm, setPwdConfirm] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<UserDTO | null>(null);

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
        <div className="grid gap-4 p-4 lg:grid-cols-[1.6fr_1fr]">
          <div className="divide-y divide-slate-100 rounded-md border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {users.map((u) => {
              const isSelf = u.id === currentUserId;
              return (
                <div
                  key={u.id}
                  className={clsx(
                    "flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-xs transition-colors",
                    !u.active && "bg-slate-50/70 dark:bg-slate-950/40"
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={clsx("font-semibold", u.active ? "text-slate-900 dark:text-slate-100" : "text-slate-500 dark:text-slate-400")}>
                        {u.fullName}
                      </span>
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-[#0F265C] dark:bg-slate-800 dark:text-blue-400">
                        @{u.username}
                      </code>
                      {isSelf && (
                        <span className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#0F265C] dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300">
                          Vous
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>{DEPARTMENTS[u.department as DeptKey]?.label ?? u.department}</span>
                      <span
                        className={clsx(
                          "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold",
                          u.active
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                        )}
                      >
                        <span className={clsx("size-1.5 rounded-full", u.active ? "bg-emerald-600 dark:bg-emerald-400" : "bg-rose-500 dark:bg-rose-400")} />
                        {u.active ? "Actif" : "Désactivé"}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        setPwdTarget(u);
                        setPwdValue("");
                        setPwdConfirm("");
                        setShowPwd(false);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F265C] transition-colors hover:border-[#0F265C]/40 hover:bg-blue-50/70 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-300 dark:hover:border-blue-500/40 dark:hover:bg-blue-500/15"
                      title="Modifier le mot de passe"
                    >
                      <KeyRound className="size-3.5" />
                      Mot de passe
                    </button>

                    <button
                      type="button"
                      disabled={pending || isSelf}
                      onClick={() => run(() => toggleUserActive(u.id))}
                      title={
                        isSelf
                          ? "Impossible de désactiver votre propre compte"
                          : u.active
                            ? "Désactiver ce compte"
                            : "Réactiver ce compte"
                      }
                      className={clsx(
                        "inline-flex cursor-pointer items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45",
                        u.active
                          ? "border-amber-200 bg-amber-50 text-amber-800 hover:border-amber-300 hover:bg-amber-100/80 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25"
                          : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:border-emerald-300 hover:bg-emerald-100/80 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
                      )}
                    >
                      {u.active ? <UserX className="size-3.5" /> : <UserCheck className="size-3.5" />}
                      {u.active ? "Désactiver" : "Activer"}
                    </button>

                    <button
                      type="button"
                      disabled={pending || isSelf}
                      onClick={() => setDeleteTarget(u)}
                      aria-label="Supprimer le compte"
                      title={isSelf ? "Impossible de supprimer votre propre compte" : "Supprimer le compte"}
                      className="inline-flex cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white p-1.5 text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-rose-500/30 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const r = await createDepartmentUser(newUser.username, newUser.fullName, newUser.department, newUser.password);
                if (r.ok) {
                  toast("success", r.message ?? "Compte créé.");
                  setNewUser({ username: "", fullName: "", department: "FILING", password: "" });
                  setShowNewUserPwd(false);
                } else {
                  toast("error", r.error ?? "Erreur");
                }
              });
            }}
            className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60"
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
              <UserPlus className="size-3.5 text-[#0F265C] dark:text-blue-400" />Créer un compte opérateur
            </div>
            <input required value={newUser.fullName} onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })} placeholder="Nom complet" className="input" />
            <input required value={newUser.username} onChange={(e) => setNewUser({ ...newUser, username: e.target.value })} placeholder="Identifiant (username)" className="input font-mono" />
            <select value={newUser.department} onChange={(e) => setNewUser({ ...newUser, department: e.target.value as DeptKey })} className="input">
              {DEPT_ORDER.map((k) => <option key={k} value={k}>{DEPARTMENTS[k].label}</option>)}
            </select>
            <div className="relative">
              <input
                required
                type={showNewUserPwd ? "text" : "password"}
                minLength={6}
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                placeholder="Mot de passe (min. 6 car.)"
                className="input pr-9"
              />
              <button
                type="button"
                onClick={() => setShowNewUserPwd((v) => !v)}
                aria-label={showNewUserPwd ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                {showNewUserPwd ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            <button disabled={pending} className="btn-primary w-full cursor-pointer text-xs">Créer le compte</button>
          </form>
        </div>
      </section>

      {/* Reset / Change Password Modal */}
      <Modal
        open={!!pwdTarget}
        onClose={() => {
          if (pending) return;
          setPwdTarget(null);
          setPwdValue("");
          setPwdConfirm("");
          setShowPwd(false);
        }}
        width="max-w-md"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-lg bg-[#0F265C]/10 text-[#0F265C] dark:bg-blue-500/15 dark:text-blue-300">
              <KeyRound className="size-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-950 dark:text-white">Modifier le mot de passe</h3>
              {pwdTarget && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {pwdTarget.fullName} <span className="font-mono text-[#0F265C] dark:text-blue-400">(@{pwdTarget.username})</span>
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setPwdTarget(null);
              setPwdValue("");
              setPwdConfirm("");
              setShowPwd(false);
            }}
            aria-label="Fermer"
            className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="size-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!pwdTarget) return;
            if (pwdValue.length < 6) {
              toast("error", "Le mot de passe doit contenir au moins 6 caractères.");
              return;
            }
            if (pwdValue !== pwdConfirm) {
              toast("error", "Les deux mots de passe ne correspondent pas.");
              return;
            }
            start(async () => {
              const r = await resetDepartmentUserPassword(pwdTarget.id, pwdValue);
              if (r.ok) {
                toast("success", r.message ?? "Mot de passe modifié.");
                setPwdTarget(null);
                setPwdValue("");
                setPwdConfirm("");
                setShowPwd(false);
              } else {
                toast("error", r.error ?? "Erreur");
              }
            });
          }}
          className="mt-4 space-y-3"
        >
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">Nouveau mot de passe (min. 6 car.)</label>
            <div className="relative">
              <input
                required
                autoFocus
                type={showPwd ? "text" : "password"}
                minLength={6}
                value={pwdValue}
                onChange={(e) => setPwdValue(e.target.value)}
                placeholder="Saisir le nouveau mot de passe"
                className="input pr-9"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                aria-label={showPwd ? "Masquer" : "Afficher"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                {showPwd ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">Confirmer le mot de passe</label>
            <input
              required
              type={showPwd ? "text" : "password"}
              minLength={6}
              value={pwdConfirm}
              onChange={(e) => setPwdConfirm(e.target.value)}
              placeholder="Confirmer le nouveau mot de passe"
              className="input"
            />
            {pwdConfirm && pwdValue !== pwdConfirm && (
              <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                Les mots de passe ne correspondent pas.
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setPwdTarget(null);
                setPwdValue("");
                setPwdConfirm("");
                setShowPwd(false);
              }}
              className="btn cursor-pointer border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={pending || pwdValue.length < 6 || pwdValue !== pwdConfirm}
              className="btn-primary cursor-pointer"
            >
              <KeyRound className="size-3.5" />
              Enregistrer
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete User Confirmation Modal */}
      <Modal
        open={!!deleteTarget}
        onClose={() => { if (!pending) setDeleteTarget(null); }}
        width="max-w-md"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
              <Trash2 className="size-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-950 dark:text-white">Supprimer le compte</h3>
              {deleteTarget && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {deleteTarget.fullName} <span className="font-mono text-[#0F265C] dark:text-blue-400">(@{deleteTarget.username})</span>
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={() => setDeleteTarget(null)}
            aria-label="Fermer"
            className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="size-4" />
          </button>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          Êtes-vous sûr de vouloir supprimer définitivement le compte{" "}
          <span className="font-semibold text-slate-900 dark:text-white">{deleteTarget?.fullName}</span>{" "}
          (<code className="font-mono text-[11px] text-[#0F265C] dark:text-blue-400">@{deleteTarget?.username}</code>) ?
          Les journaux d&apos;audit existants seront conservés.
        </p>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => setDeleteTarget(null)}
            className="btn cursor-pointer border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (!deleteTarget) return;
              start(async () => {
                const r = await deleteDepartmentUser(deleteTarget.id);
                if (r.ok) {
                  toast("success", r.message ?? "Compte supprimé.");
                  setDeleteTarget(null);
                } else {
                  toast("error", r.error ?? "Erreur");
                }
              });
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="size-3.5" />
            Supprimer définitivement
          </button>
        </div>
      </Modal>
    </div>
  );
}
