"use client";
import { useActionState, useState } from "react";
import clsx from "clsx";
import {
  AlertCircle, ArrowRight, Boxes, ChevronDown, ClipboardCheck, Eye, EyeOff,
  FileSearch, HandCoins, KeyRound, Landmark, Loader2, Lock, Radar, ShieldAlert,
  User, Workflow,
} from "lucide-react";
import { loginAction } from "@/app/actions";

const DEMO_ACCOUNTS = [
  { username: "dispatch", step: "01", dept: "Dispatch & Flux", scope: "Import X3 + Routage", icon: Workflow },
  { username: "classement", step: "02", dept: "Suivi Classement", scope: "GMS · Décharge & BRV", icon: FileSearch },
  { username: "recouvrement", step: "03", dept: "Recouvrement", scope: "Divers · TR · Caisse", icon: HandCoins },
  { username: "reclamation", step: "04", dept: "Réclamations", scope: "CA / DP / M / RT / RV", icon: ShieldAlert },
  { username: "traitement", step: "05", dept: "Traitement", scope: "Audit BRV & Consolidé", icon: ClipboardCheck },
  { username: "prepa", step: "06", dept: "Prépa Règlement", scope: "Relevé Général · 15j", icon: Boxes },
  { username: "imputation", step: "07", dept: "Imputation X3", scope: "Traite · RS & Avoir", icon: Landmark },
  { username: "controlling", step: "08", dept: "Controlling · Admin", scope: "Vue 360° & Dérogations", icon: Radar },
];

export default function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [showAccounts, setShowAccounts] = useState(true);

  return (
    <div className="w-full max-w-[460px] animate-in space-y-5">
      {/* Mobile-only Brand Header */}
      <div className="flex items-center justify-between lg:hidden">
        <div className="flex items-center gap-2.5">
          <div className="grid size-9 place-items-center rounded-lg bg-[#1E3A8A] text-xs font-bold text-white">FT</div>
          <div>
            <div className="text-sm font-bold text-slate-950">FactoTrack V3</div>
            <div className="text-[11px] text-slate-500">Sage X3 · Gestion &amp; Contrôle</div>
          </div>
        </div>
        <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10.5px] font-semibold text-[#1E3A8A]">
          8 Départements
        </span>
      </div>

      {/* Main Sign-in Card */}
      <form
        action={action}
        className="rounded-xl border border-slate-200/90 bg-white p-7 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.08)] sm:p-8"
      >
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-100 bg-blue-50/70 px-2.5 py-0.5 text-[11px] font-semibold text-[#1E3A8A]">
            <Lock className="size-3" />
            Portail Sécurisé
          </span>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950">Bon retour</h2>
          <p className="mt-1 text-[13.5px] text-slate-500">
            Connectez-vous avec les identifiants de votre département.
          </p>
        </div>

        {state?.error && (
          <div className="mt-5 flex items-center gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700">
            <AlertCircle className="size-4 shrink-0" />
            {state.error}
          </div>
        )}

        <div className="mt-6 space-y-4">
          <div>
            <label htmlFor="username" className="block text-[12px] font-semibold text-slate-700">
              Identifiant
            </label>
            <div className="relative mt-1.5">
              <User className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                id="username"
                name="username"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="ex. controlling, dispatch, classement…"
                className="w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-3.5 text-[13.5px] text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-[#1E3A8A] focus:bg-white focus:ring-4 focus:ring-[#1E3A8A]/10"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="block text-[12px] font-semibold text-slate-700">
                Mot de passe
              </label>
              <span className="text-[11px] text-slate-400">Session chiffrée 12h</span>
            </div>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                id="password"
                type={showPwd ? "text" : "password"}
                name="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-10 text-[13.5px] text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-[#1E3A8A] focus:bg-white focus:ring-4 focus:ring-[#1E3A8A]/10"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                title={showPwd ? "Masquer" : "Afficher"}
              >
                {showPwd ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>
        </div>

        <button
          disabled={pending}
          className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-[14px] font-semibold text-white shadow-sm shadow-blue-950/20 transition hover:bg-[#172554] active:scale-[0.99] disabled:opacity-50"
        >
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Authentification…
            </>
          ) : (
            <>
              Accéder à mon espace
              <ArrowRight className="size-4" />
            </>
          )}
        </button>
      </form>

      {/* Quick-Fill Demo Accounts Panel */}
      <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
        <button
          type="button"
          onClick={() => setShowAccounts((v) => !v)}
          className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left transition hover:bg-slate-50"
        >
          <div className="flex items-center gap-2 text-[12px] font-semibold text-slate-700">
            <KeyRound className="size-3.5 text-[#1E3A8A]" />
            <span>Accès rapide · 8 Départements</span>
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#1E3A8A]">
              facto2026
            </code>
          </div>
          <ChevronDown className={clsx("size-4 text-slate-400 transition", showAccounts && "rotate-180")} />
        </button>

        {showAccounts && (
          <div className="grid grid-cols-2 gap-1.5 border-t border-slate-100 bg-slate-50/70 p-2.5">
            {DEMO_ACCOUNTS.map((a) => {
              const Icon = a.icon;
              const selected = username === a.username;
              const isAdmin = a.username === "controlling";
              return (
                <button
                  key={a.username}
                  type="button"
                  onClick={() => {
                    setUsername(a.username);
                    setPassword("facto2026");
                  }}
                  className={clsx(
                    "group flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-left transition",
                    selected
                      ? "border-[#1E3A8A] bg-blue-50/70 ring-2 ring-[#1E3A8A]/15"
                      : isAdmin
                        ? "border-blue-200/80 bg-white hover:border-[#1E3A8A]"
                        : "border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/50"
                  )}
                >
                  <div
                    className={clsx(
                      "grid size-7 shrink-0 place-items-center rounded-md text-xs transition",
                      selected || isAdmin
                        ? "bg-[#1E3A8A] text-white"
                        : "bg-slate-100 text-slate-600 group-hover:bg-slate-200"
                    )}
                  >
                    <Icon className="size-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-[11.5px] font-semibold text-slate-900">{a.dept}</span>
                    </div>
                    <div className="truncate text-[10px] text-slate-500">{a.scope}</div>
                    <div className="mt-1 font-mono text-[10px] font-semibold text-[#1E3A8A]">@{a.username}</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
