"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, LogOut, Radar, Settings2, Shield } from "lucide-react";
import clsx from "clsx";
import { logoutAction } from "@/app/actions";
import { DEPARTMENTS, DEPT_ORDER, type DeptKey } from "@/lib/constants";
import type { SessionUser } from "@/lib/auth";

export default function Topbar({ user }: { user: SessionUser }) {
  const path = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const isControlling = user.department === "CONTROLLING";
  const myDept = DEPARTMENTS[user.department];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-14 max-w-[1640px] items-center gap-4 px-4 sm:px-6">
        <Link href={myDept.home} className="flex items-center gap-2.5">
          <div className="grid size-8 place-items-center rounded-md bg-[#1E3A8A] text-xs font-bold tracking-tight text-white">FT</div>
          <div className="hidden leading-tight md:block">
            <div className="text-[13px] font-bold tracking-tight text-slate-950">FactoTrack <span className="font-normal text-slate-400">V3</span></div>
            <div className="text-[10px] text-slate-500">Sage X3 · Gestion &amp; Contrôle</div>
          </div>
        </Link>

        <div className="h-5 w-px bg-slate-200" />

        {/* Navigation strictement isolée par département */}
        {isControlling ? (
          <nav className="flex h-full items-center gap-1">
            <Link
              href="/controlling"
              className={clsx(
                "relative flex h-full items-center gap-1.5 px-3 text-[13px] font-medium transition-colors",
                path === "/controlling" ? "text-[#1E3A8A]" : "text-slate-600 hover:text-slate-950"
              )}
            >
              <Radar className="size-3.5" />
              <span>Tour de Contrôle 360°</span>
              {path === "/controlling" && <span className="absolute inset-x-2 bottom-0 h-0.5 bg-[#1E3A8A]" />}
            </Link>

            <div className="relative">
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className={clsx(
                  "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors",
                  path.startsWith("/dept/") ? "bg-blue-50 text-[#1E3A8A]" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                )}
              >
                <span>Départements (1–7)</span>
                <ChevronDown className="size-3.5" />
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                  <div className="absolute left-0 z-40 mt-1.5 w-72 rounded-lg border border-slate-200 bg-white p-1.5 shadow-xl">
                    {DEPT_ORDER.filter((k) => k !== "CONTROLLING").map((k: DeptKey) => {
                      const d = DEPARTMENTS[k];
                      const active = path === d.home;
                      return (
                        <Link
                          key={k}
                          href={d.home}
                          onClick={() => setMenuOpen(false)}
                          className={clsx(
                            "block rounded-md px-3 py-2 text-left transition",
                            active ? "bg-blue-50 text-[#1E3A8A]" : "hover:bg-slate-50"
                          )}
                        >
                          <div className="text-[12.5px] font-semibold">{d.label}</div>
                          <div className="truncate text-[11px] text-slate-500">{d.scope}</div>
                        </Link>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            <Link
              href="/controlling/settings"
              className={clsx(
                "relative flex h-full items-center gap-1.5 px-3 text-[13px] font-medium transition-colors",
                path.startsWith("/controlling/settings") ? "text-[#1E3A8A]" : "text-slate-600 hover:text-slate-950"
              )}
            >
              <Settings2 className="size-3.5" />
              <span className="hidden sm:inline">Administration</span>
              {path.startsWith("/controlling/settings") && <span className="absolute inset-x-2 bottom-0 h-0.5 bg-[#1E3A8A]" />}
            </Link>
          </nav>
        ) : (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-[12px] font-semibold text-[#1E3A8A]">
              <Shield className="size-3.5" />
              {myDept.label}
            </span>
            <span className="hidden text-[11.5px] text-slate-500 lg:inline">{myDept.scope}</span>
          </div>
        )}

        <div className="ml-auto flex items-center gap-3">
          <div className="hidden text-right leading-tight sm:block">
            <div className="text-[13px] font-semibold text-slate-900">{user.fullName}</div>
            <div className="text-[11px] text-slate-500">@{user.username} · {myDept.short}</div>
          </div>
          <div className="grid size-8 place-items-center rounded-full border border-blue-200 bg-blue-50 text-[11px] font-bold text-[#1E3A8A]">
            {user.fullName.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
          </div>
          <form action={logoutAction}>
            <button className="grid size-8 place-items-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-900" title="Déconnexion">
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
