"use client";
import { useActionState, useState } from "react";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock, User } from "lucide-react";
import { loginAction } from "@/app/actions";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Checkbox } from "@/components/shadcn/checkbox";
import { Separator } from "@/components/shadcn/separator";

export default function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null);
  const [showPwd, setShowPwd] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-start gap-1.5">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300">
          <span className="size-1.5 rounded-full bg-amber-500 dark:bg-amber-400" />
          Portail Opérateur
        </span>
        <h1 className="text-[22px] font-bold tracking-tight text-slate-950 dark:text-white">
          Connexion
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Saisissez vos identifiants pour ouvrir votre poste de travail.
        </p>
      </div>

      {state?.error && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
        >
          <AlertCircle className="size-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}

      <form action={action} className="grid gap-3.5">
        <div className="grid gap-1.5">
          <Label htmlFor="username" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Identifiant
          </Label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="username"
              name="username"
              type="text"
              required
              autoComplete="username"
              placeholder="Identifiant opérateur"
              className="h-10 rounded-lg bg-slate-50/60 pl-10 focus-visible:bg-white dark:bg-slate-950/80 dark:focus-visible:bg-slate-950"
            />
          </div>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="password" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Mot de passe
          </Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="password"
              name="password"
              type={showPwd ? "text" : "password"}
              required
              autoComplete="current-password"
              placeholder="••••••••"
              className="h-10 rounded-lg bg-slate-50/60 pl-10 pr-10 focus-visible:bg-white dark:bg-slate-950/80 dark:focus-visible:bg-slate-950"
            />
            <button
              type="button"
              onClick={() => setShowPwd((v) => !v)}
              aria-label={showPwd ? "Masquer le mot de passe" : "Afficher le mot de passe"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              {showPwd ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-0.5">
          <Checkbox id="remember" defaultChecked />
          <Label
            htmlFor="remember"
            className="cursor-pointer text-xs font-normal text-slate-600 dark:text-slate-400"
          >
            Maintenir la session active sur ce poste
          </Label>
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={pending}
          className="group mt-1 h-10 w-full rounded-lg bg-[#0F265C] font-semibold text-white shadow-[0_10px_24px_-8px_rgba(15,38,92,0.55)] hover:bg-[#17357C] dark:bg-blue-600 dark:shadow-none dark:hover:bg-blue-500"
        >
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Ouverture…
            </>
          ) : (
            <>
              Ouvrir la session
              <ArrowRight className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" />
            </>
          )}
        </Button>
      </form>

      <Separator />

      <p className="text-center text-xs text-slate-400 dark:text-slate-500">
        Besoin d&apos;un accès ou d&apos;une réinitialisation ? Contactez votre administrateur.
      </p>
    </div>
  );
}
