"use client";
import { useActionState, useState } from "react";
import { AlertCircle, ChevronDown, KeyRound, Lock, ShieldCheck, User } from "lucide-react";
import { loginAction } from "@/app/actions";

const DEMO_ACCOUNTS = [
  { username: "dispatch", dept: "1. Dispatch & Contrôle de Flux", scope: "Import X3 + Routage" },
  { username: "classement", dept: "2. Suivi Classement", scope: "GMS · Décharge & BRV" },
  { username: "recouvrement", dept: "3. Recouvrement", scope: "GMS & Divers · Ticket Resto · Caisse" },
  { username: "reclamation", dept: "4. Réclamations", scope: "CA / DP / M / RT / RV" },
  { username: "traitement", dept: "5. Traitement", scope: "GMS · Audit BRV & Consolidation" },
  { username: "prepa", dept: "6. Préparation Règlement", scope: "Relevé Général & Compte 15j" },
  { username: "imputation", dept: "7. Imputation Sage X3", scope: "Traites / Chèques · RS & Avoir" },
  { username: "controlling", dept: "8. Controlling (360°)", scope: "Tour de Contrôle & Dérogations" },
];

export default function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showAccounts, setShowAccounts] = useState(true);

  return (
    <div className="w-full max-w-md space-y-4">
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="grid size-9 place-items-center rounded-md bg-[#1E3A8A] text-sm font-bold text-white">FT</div>
          <div>
            <div className="text-sm font-bold tracking-tight text-slate-950">FactoTrack V3</div>
            <div className="text-[11px] text-slate-500">Gestion &amp; Contrôle des Factures · Sage X3</div>
          </div>
        </div>
        <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#1E3A8A]">8 Départements</span>
      </div>

      <form action={action} className="card p-6 sm:p-7">
        <div className="flex items-center gap-2 text-[#1E3A8A]">
          <ShieldCheck className="size-4" />
          <span className="text-[11px] font-semibold uppercase tracking-wider">Authentification sécurisée</span>
        </div>
        <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-950">Connexion au poste de travail</h1>
        <p className="mt-1 text-[13px] text-slate-500">Accès isolé au tableau de bord et à la file de votre département.</p>

        {state?.error && (
          <div className="mt-4 flex items-center gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] font-medium text-rose-700">
            <AlertCircle className="size-4 shrink-0" />
            {state.error}
          </div>
        )}

        <div className="mt-5 space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Identifiant (Username)</label>
            <div className="relative mt-1">
              <User className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                name="username"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="ex. controlling, dispatch, classement…"
                className="input py-2 pl-9"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Mot de passe</label>
            <div className="relative mt-1">
              <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                name="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input py-2 pl-9"
              />
            </div>
          </div>
        </div>

        <button disabled={pending} className="btn-primary mt-6 w-full py-2.5 text-[13.5px]">
          {pending ? "Vérification…" : "Se connecter →"}
        </button>
      </form>

      {/* Quick test helper for the 8 department accounts */}
      <div className="card overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAccounts((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-2.5 text-left text-[12px] font-semibold text-slate-700 hover:bg-slate-50"
        >
          <span className="flex items-center gap-1.5"><KeyRound className="size-3.5 text-[#1E3A8A]" />Comptes par département (mot de passe : <code className="font-mono text-[#1E3A8A]">facto2026</code>)</span>
          <ChevronDown className={`size-4 text-slate-400 transition ${showAccounts ? "rotate-180" : ""}`} />
        </button>
        {showAccounts && (
          <div className="grid grid-cols-1 gap-1 border-t border-slate-100 bg-slate-50/70 p-2 sm:grid-cols-2">
            {DEMO_ACCOUNTS.map((a) => (
              <button
                key={a.username}
                type="button"
                onClick={() => { setUsername(a.username); setPassword("facto2026"); }}
                className="rounded border border-slate-200 bg-white px-2.5 py-1.5 text-left transition hover:border-[#1E3A8A] hover:bg-blue-50/40"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-semibold text-slate-900">{a.dept}</span>
                </div>
                <div className="mt-0.5 flex items-center justify-between text-[10.5px] text-slate-500">
                  <span className="truncate">{a.scope}</span>
                  <code className="ml-1 shrink-0 rounded bg-slate-100 px-1 font-mono font-semibold text-[#1E3A8A]">{a.username}</code>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

