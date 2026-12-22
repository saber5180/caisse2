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
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">Connexion</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Entrez vos identifiants opérateur pour ouvrir votre session.
        </p>
      </div>

      {state?.error && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
        >
          <AlertCircle className="size-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}

      <form action={action} className="grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="username">Identifiant</Label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="username"
              name="username"
              type="text"
              required
              autoComplete="username"
              placeholder="Identifiant opérateur"
              className="pl-9"
            />
          </div>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="password">Mot de passe</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="password"
              name="password"
              type={showPwd ? "text" : "password"}
              required
              autoComplete="current-password"
              placeholder="••••••••"
              className="pl-9 pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPwd((v) => !v)}
              aria-label={showPwd ? "Masquer le mot de passe" : "Afficher le mot de passe"}
              className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-sm p-1 text-slate-400 transition-colors hover:text-slate-700 dark:hover:text-slate-200"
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

        <Button type="submit" size="lg" className="mt-2 w-full" disabled={pending}>
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Ouverture…
            </>
          ) : (
            <>
              Ouvrir la session
              <ArrowRight className="size-4" />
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
