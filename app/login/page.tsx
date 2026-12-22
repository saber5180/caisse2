import { redirect } from "next/navigation";
import { Landmark } from "lucide-react";
import { getUser } from "@/lib/auth";
import { DEPARTMENTS } from "@/lib/constants";
import LoginForm from "@/components/LoginForm";
import LoginShowcase from "@/components/LoginShowcase";
import { ThemeToggle } from "@/components/ThemeToggle";

export default async function LoginPage() {
  const user = await getUser();
  if (user) redirect(DEPARTMENTS[user.department].home);

  return (
    <div className="grid min-h-svh bg-white dark:bg-[#0B0F19] lg:grid-cols-2">
      {/* Left Column — Clean shadcn login-02 Form */}
      <div className="flex flex-col justify-between bg-white p-6 dark:border-r dark:border-slate-800/80 dark:bg-[#0B0F19] md:p-10 lg:p-12">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid size-9 place-items-center rounded-lg bg-[#1E3A8A] text-white shadow-sm dark:bg-blue-600">
              <Landmark className="size-5" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-tight text-slate-950 dark:text-white">FactoTrack</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Gestion de Caisse &amp; Recouvrement</div>
            </div>
          </div>
          <ThemeToggle />
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[360px]">
            <LoginForm />
          </div>
        </div>

        <p className="text-center text-xs text-slate-400 dark:text-slate-500">
          Accès strictement réservé au personnel autorisé · Connexions journalisées
        </p>
      </div>

      {/* Right Column — Interactive 3D Glass Vault & Animated Circuit Showcase */}
      <LoginShowcase />
    </div>
  );
}
