import { redirect } from "next/navigation";
import { ArrowRight, CheckCircle2, FileSpreadsheet, Lock, Radar, ShieldCheck } from "lucide-react";
import { getUser } from "@/lib/auth";
import { DEPARTMENTS } from "@/lib/constants";
import LoginForm from "@/components/LoginForm";

export default async function LoginPage() {
  const user = await getUser();
  if (user) redirect(DEPARTMENTS[user.department].home);

  return (
    <main className="grid min-h-screen bg-[#F8FAFC] lg:grid-cols-[1.08fr_1fr]">
      {/* Left Executive Showcase Panel */}
      <section className="relative hidden overflow-hidden bg-[#0B142C] p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        {/* Subtle architectural grid & restrained corporate blue illumination */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
        <div className="pointer-events-none absolute -right-28 -top-28 size-[420px] rounded-full bg-[#1E3A8A]/55 blur-[110px]" />
        <div className="pointer-events-none absolute -bottom-32 -left-24 size-[360px] rounded-full bg-[#2563EB]/25 blur-[100px]" />

        {/* Brand Header */}
        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-lg border border-white/15 bg-[#1E3A8A] text-sm font-bold tracking-tight shadow-lg shadow-blue-950/50">
              FT
            </div>
            <div>
              <div className="flex items-center gap-2 text-[15px] font-bold tracking-tight">
                FactoTrack
                <span className="rounded border border-blue-400/30 bg-blue-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-blue-200">
                  V3 FINAL
                </span>
              </div>
              <div className="text-[11.5px] text-slate-400">Synchronisation ERP Sage X3</div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-300">
            <span className="size-1.5 rounded-full bg-emerald-400" />
            Devise TND · 3 décimales
          </span>
        </div>

        {/* Hero Copy + Live Enterprise Workflow Preview */}
        <div className="relative my-auto max-w-xl py-8">
          <p className="inline-flex items-center gap-2 rounded-md border border-white/10 bg-white/[0.05] px-3 py-1 text-[11.5px] font-medium text-blue-200">
            <Radar className="size-3.5 text-blue-300" />
            8 Départements Isolés · Double Circuit GMS &amp; Clients Divers
          </p>

          <h1 className="mt-5 text-4xl font-bold leading-[1.12] tracking-tight text-white xl:text-[42px]">
            Contrôle de flux &amp; recouvrement{" "}
            <span className="text-blue-300">de bout en bout.</span>
          </h1>

          <p className="mt-4 text-[14.5px] leading-relaxed text-slate-300">
            Importez votre export Sage X3 (14 colonnes), laissez le routage intelligent orienter chaque
            facture vers le bon service, et supervisez dérogations, RS et règlements en temps réel.
          </p>

          {/* Enterprise Mini Dashboard Preview Card */}
          <div className="mt-8 rounded-xl border border-white/12 bg-white/[0.04] p-4 shadow-2xl shadow-black/30 backdrop-blur-sm">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <FileSpreadsheet className="size-4 text-blue-300" />
                Routage Intelligent · Export Sage X3
              </div>
              <span className="font-mono text-[11px] text-slate-400">Clé unique : NUM_FACTURE</span>
            </div>

            <div className="mt-3.5 grid grid-cols-3 gap-2.5">
              <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Circuit GMS</div>
                <div className="mt-1 text-base font-bold text-white num">5 057,500</div>
                <div className="mt-1 flex items-center gap-1 text-[10.5px] text-blue-300">
                  Classement <ArrowRight className="size-2.5" /> X3
                </div>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Clients Divers</div>
                <div className="mt-1 text-base font-bold text-white num">1 420,300</div>
                <div className="mt-1 flex items-center gap-1 text-[10.5px] text-emerald-300">
                  Lien Direct Caisse
                </div>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Dérogations</div>
                <div className="mt-1 text-base font-bold text-white num">Controlling</div>
                <div className="mt-1 flex items-center gap-1 text-[10.5px] text-amber-300">
                  Validation 360°
                </div>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/10 pt-3 text-[11px] text-slate-300">
              <span className="flex items-center gap-1.5"><CheckCircle2 className="size-3.5 text-emerald-400" />0 doublon garanti</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="size-3.5 text-emerald-400" />RS &amp; Avoirs intégrés</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="size-3.5 text-emerald-400" />Bordereaux PDF</span>
            </div>
          </div>
        </div>

        {/* Footer Security Bar */}
        <div className="relative flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 text-[11.5px] text-slate-400">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5"><Lock className="size-3.5 text-blue-300" />Accès isolé par service</span>
            <span className="flex items-center gap-1.5"><ShieldCheck className="size-3.5 text-blue-300" />Audit horodaté</span>
          </div>
          <span>© 2026 FactoTrack</span>
        </div>
      </section>

      {/* Right Authentication Workspace */}
      <section className="flex flex-col items-center justify-center px-5 py-10 sm:px-10">
        <LoginForm />
      </section>
    </main>
  );
}
