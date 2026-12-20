import { login } from "@/app/actions";
import { SERVICES } from "@/lib/constants";
import { Boxes, Building2, ClipboardCheck, FileSearch, HandCoins, Landmark, Radar, Wallet } from "lucide-react";

const ICONS = { CAISSE: Wallet, CLASSEMENT: FileSearch, TRAITEMENT: ClipboardCheck, PREPARATION: Boxes, IMPUTATION: Landmark, RECOUVREMENT: HandCoins, COMMERCIAL: Building2, CONTROLLING: Radar };

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#fafafa] px-4 py-12">
      <div className="w-full max-w-2xl">
        <div className="mb-8 flex items-center justify-between border-b border-zinc-200 pb-5">
          <div className="flex items-center gap-2.5">
            <div className="grid size-8 place-items-center rounded-md bg-zinc-950 text-xs font-bold tracking-tight text-white">FT</div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-zinc-950">FactoTrack</div>
              <div className="text-[11px] text-zinc-500">Gestion & Contrôle des Factures · Sage X3</div>
            </div>
          </div>
          <span className="rounded border border-zinc-200 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-600">TND · Cycle 60j</span>
        </div>

        <form action={login} className="card p-6 sm:p-8">
          <h1 className="text-xl font-semibold tracking-tight text-zinc-950">Connexion au poste de travail</h1>
          <p className="mt-1 text-[13px] text-zinc-500">Identifiez-vous et sélectionnez votre service pour accéder à vos files de traitement.</p>

          <div className="mt-6">
            <label className="block text-xs font-medium uppercase tracking-wider text-zinc-500">Nom de l&apos;opérateur</label>
            <input name="name" required placeholder="ex. Hichem Ben Salah" className="input mt-1.5 py-2" />
          </div>

          <div className="mt-6">
            <label className="block text-xs font-medium uppercase tracking-wider text-zinc-500">Service</label>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {Object.entries(SERVICES).map(([k, s], i) => {
                const Icon = ICONS[k as keyof typeof ICONS];
                return (
                  <label key={k} className="group flex cursor-pointer items-start gap-3 rounded-md border border-zinc-200 bg-white p-3 transition hover:border-zinc-400 has-[:checked]:border-zinc-950 has-[:checked]:bg-zinc-50">
                    <input type="radio" name="service" value={k} defaultChecked={i === 0} className="peer sr-only" />
                    <div className="grid size-8 shrink-0 place-items-center rounded border border-zinc-200 bg-zinc-50 text-zinc-600 transition group-has-[:checked]:border-zinc-950 group-has-[:checked]:bg-zinc-950 group-has-[:checked]:text-white">
                      <Icon className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-zinc-950">{s.label}</div>
                      <div className="line-clamp-2 text-[11px] leading-snug text-zinc-500">{s.desc}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-zinc-100 pt-5">
            <span className="text-xs text-zinc-400">Synchronisation quotidienne Sage X3</span>
            <button className="btn-primary px-5 py-2">Ouvrir le tableau de bord →</button>
          </div>
        </form>
      </div>
    </main>
  );
}
