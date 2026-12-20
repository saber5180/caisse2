"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Radar, ShoppingCart, Users } from "lucide-react";
import clsx from "clsx";
import { logout } from "@/app/actions";
import { SERVICES } from "@/lib/constants";
import type { SessionUser } from "@/lib/auth";

const TABS = [
  { href: "/divers", label: "Clients Divers", icon: Users },
  { href: "/gms", label: "GMS", icon: ShoppingCart },
  { href: "/controlling", label: "Controlling", icon: Radar },
];

export default function Topbar({ user }: { user: SessionUser }) {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white">
      <div className="mx-auto flex h-14 max-w-[1640px] items-center gap-6 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="grid size-7 place-items-center rounded-md bg-zinc-950 text-[11px] font-bold tracking-tight text-white">FT</div>
          <div className="hidden leading-tight md:block">
            <div className="text-[13px] font-semibold tracking-tight text-zinc-950">FactoTrack</div>
            <div className="text-[10px] text-zinc-500">Sage X3 · Recouvrement</div>
          </div>
        </Link>

        <div className="h-5 w-px bg-zinc-200" />

        <nav className="flex h-full items-center gap-1">
          {TABS.map((t) => {
            const active = path.startsWith(t.href);
            return (
              <Link key={t.href} href={t.href}
                className={clsx("relative flex h-full items-center gap-1.5 px-3 text-[13px] font-medium transition-colors",
                  active ? "text-zinc-950" : "text-zinc-500 hover:text-zinc-900")}>
                <t.icon className="size-3.5" />
                <span className="hidden sm:inline">{t.label}</span>
                {active && <span className="absolute inset-x-2 bottom-0 h-0.5 bg-zinc-950" />}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <div className="hidden text-right leading-tight sm:block">
            <div className="text-[13px] font-medium text-zinc-900">{user.name}</div>
            <div className="text-[11px] text-zinc-500">{SERVICES[user.service].label}</div>
          </div>
          <div className="grid size-7 place-items-center rounded-full border border-zinc-200 bg-zinc-100 text-[11px] font-semibold text-zinc-700">
            {user.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
          </div>
          <form action={logout}>
            <button className="grid size-7 place-items-center rounded-md text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-900" title="Déconnexion">
              <LogOut className="size-3.5" />
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
