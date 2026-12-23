import Link from "next/link";
import { redirect } from "next/navigation";
import { Landmark, Lock, ShieldCheck } from "lucide-react";
import { getUser } from "@/lib/auth";
import { DEPARTMENTS } from "@/lib/constants";
import LoginForm from "@/components/LoginForm";
import LoginShowcase from "@/components/LoginShowcase";
import { ThemeToggle } from "@/components/ThemeToggle";

export default async function LoginPage() {
  const user = await getUser();
  if (user) redirect(DEPARTMENTS[user.department].home);

  return (
    <div className="grid h-dvh overflow-hidden bg-[#F8FAFC] dark:bg-[#090D16] lg:grid-cols-[1fr_1.08fr]">
      {/* Left Column — Sovereign Institutional Sign-In */}
      <div className="relative flex h-full min-h-0 flex-col justify-between overflow-y-auto bg-[#F8FAFC] px-6 py-5 dark:border-r dark:border-slate-800/80 dark:bg-[#090D16] md:px-10 md:py-6 lg:overflow-hidden lg:px-10 lg:py-7">
        {/* Subtle radial-masked architectural grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.35] dark:opacity-[0.18]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(148,163,184,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.28) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
            maskImage: "radial-gradient(ellipse at center, black 35%, transparent 80%)",
            WebkitMaskImage: "radial-gradient(ellipse at center, black 35%, transparent 80%)",
          }}
        />

        {/* Brand Header & Theme Toggle */}
        <div className="relative z-10 flex shrink-0 items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-3 transition-opacity hover:opacity-85">
            <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-b from-[#16347A] to-[#0B1C47] text-white shadow-md shadow-blue-950/20 ring-1 ring-amber-400/35">
              <Landmark className="size-5 stroke-[1.75]" />
            </div>
            <div className="leading-tight">
              <div className="text-[15px] font-bold tracking-tight text-slate-950 dark:text-white">
                FactoTrack
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1E3A8A] dark:text-amber-300/90">
                Caisse &amp; Trésorerie
              </div>
            </div>
          </Link>
          <ThemeToggle />
        </div>

        {/* Elevated Architectural Auth Card */}
        <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center py-3">
          <div className="relative w-full max-w-[400px] overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_24px_60px_-24px_rgba(15,23,42,0.14)] dark:border-slate-800 dark:bg-slate-900/95 dark:shadow-none sm:p-7">
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px]"
              style={{
                background: "linear-gradient(to right, #0F265C, #2563EB, #D4AF37)",
              }}
            />
            <LoginForm />
          </div>
        </div>

        {/* Minimal Trust Footer */}
        <div className="relative z-10 flex shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11.5px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" />
            Session chiffrée
          </span>
          <span className="text-slate-300 dark:text-slate-700">·</span>
          <span className="inline-flex items-center gap-1.5">
            <Lock className="size-3.5 text-[#1E3A8A] dark:text-blue-400" />
            Accès réservé au personnel autorisé
          </span>
        </div>
      </div>

      {/* Right Column — Sovereign Navy / Sapphire / Gold / Emerald Interactive Showcase */}
      <LoginShowcase />
    </div>
  );
}
