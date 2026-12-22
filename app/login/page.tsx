import { redirect } from "next/navigation";
import { Landmark, ShieldCheck } from "lucide-react";
import { getUser } from "@/lib/auth";
import { DEPARTMENTS } from "@/lib/constants";
import LoginForm from "@/components/LoginForm";

export default async function LoginPage() {
  const user = await getUser();
  if (user) redirect(DEPARTMENTS[user.department].home);

  return (
    <div className="grid min-h-svh bg-white lg:grid-cols-2">
      {/* Left Column — Clean shadcn login-02 Form */}
      <div className="flex flex-col justify-between bg-white p-6 md:p-10 lg:p-12">
        <div className="flex items-center gap-3">
          <div className="grid size-9 place-items-center rounded-lg bg-[#1E3A8A] text-white shadow-sm">
            <Landmark className="size-5" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight text-slate-950">FactoTrack</div>
            <div className="text-[11px] text-slate-500">Gestion de Caisse &amp; Recouvrement</div>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[360px]">
            <LoginForm />
          </div>
        </div>

        <p className="text-center text-xs text-slate-400">
          Accès strictement réservé au personnel autorisé · Connexions journalisées
        </p>
      </div>

      {/* Right Column — Pure Architectural Fintech Visual (Zero Data / Metrics) */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-[#090E1A] p-12 text-white lg:flex">
        {/* Ambient radial illumination */}
        <div
          className="pointer-events-none absolute -right-24 -top-24 size-[520px] rounded-full opacity-35 blur-[110px]"
          style={{ background: "radial-gradient(circle, #1E3A8A 0%, transparent 70%)" }}
        />
        <div
          className="pointer-events-none absolute -bottom-28 -left-24 size-[460px] rounded-full opacity-25 blur-[110px]"
          style={{ background: "radial-gradient(circle, #1D4ED8 0%, transparent 70%)" }}
        />

        {/* Subtle geometric guilloché / precision concentric rings */}
        <svg
          className="pointer-events-none absolute inset-0 size-full opacity-[0.14]"
          viewBox="0 0 800 900"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <defs>
            <pattern id="grid" width="64" height="64" patternUnits="userSpaceOnUse">
              <path d="M 64 0 L 0 0 0 64" fill="none" stroke="#94a3b8" strokeWidth="0.6" strokeOpacity="0.4" />
            </pattern>
          </defs>
          <rect width="800" height="900" fill="url(#grid)" />
          <g transform="translate(400 430)">
            <circle r="110" stroke="#93c5fd" strokeWidth="0.8" />
            <circle r="170" stroke="#93c5fd" strokeWidth="0.7" strokeDasharray="3 7" />
            <circle r="235" stroke="#60a5fa" strokeWidth="0.6" />
            <circle r="310" stroke="#93c5fd" strokeWidth="0.5" strokeDasharray="1 9" />
            <circle r="390" stroke="#60a5fa" strokeWidth="0.5" />
            <line x1="-420" y1="0" x2="420" y2="0" stroke="#93c5fd" strokeWidth="0.5" strokeOpacity="0.45" />
            <line x1="0" y1="-460" x2="0" y2="460" stroke="#93c5fd" strokeWidth="0.5" strokeOpacity="0.45" />
          </g>
        </svg>

        <div className="relative" />

        {/* Centered Frosted Glass Emblem */}
        <div className="relative flex flex-1 items-center justify-center">
          <div className="relative flex size-24 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.04] shadow-2xl shadow-black/50 backdrop-blur-md">
            <div className="absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/10" />
            <ShieldCheck className="size-10 text-blue-200 stroke-[1.5]" />
          </div>
        </div>

        {/* Minimal Editorial Caption */}
        <div className="relative max-w-md space-y-2 border-t border-white/10 pt-6">
          <p className="text-lg font-medium leading-snug tracking-tight text-white">
            Plateforme unifiée de caisse, suivi documentaire et recouvrement.
          </p>
          <p className="text-xs text-slate-400">
            Environnement sécurisé · Synchronisation ERP Sage X3
          </p>
        </div>
      </div>
    </div>
  );
}
