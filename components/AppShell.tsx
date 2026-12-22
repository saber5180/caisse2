"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Boxes,
  ChevronsUpDown,
  ClipboardCheck,
  FileSearch,
  Landmark,
  LogOut,
  Menu,
  Radar,
  Settings2,
  ShieldAlert,
  Wallet,
  Workflow,
  X,
} from "lucide-react";
import { logoutAction } from "@/app/actions";
import { DEPARTMENTS, DEPT_ORDER, type DeptKey } from "@/lib/constants";
import type { SessionUser } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { Button } from "@/components/shadcn/button";
import { Separator } from "@/components/shadcn/separator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";

const DEPT_ICONS: Record<DeptKey, typeof Workflow> = {
  DISPATCH: Workflow,
  FILING: FileSearch,
  COLLECTION: Wallet,
  CLAIMS: ShieldAlert,
  PROCESSING: ClipboardCheck,
  PAYMENT_PREP: Boxes,
  POSTING: Landmark,
  CONTROLLING: Radar,
};

const DEPT_NAV_LABELS: Record<DeptKey, string> = {
  DISPATCH: "1. Dispatch & Flux",
  FILING: "2. Suivi Classement",
  COLLECTION: "3. Recouvrement & Caisse",
  CLAIMS: "4. Réclamations",
  PROCESSING: "5. Traitement",
  PAYMENT_PREP: "6. Prépa Règlement",
  POSTING: "7. Imputation Sage X3",
  CONTROLLING: "Tour de Contrôle 360°",
};

export default function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isControlling = user.department === "CONTROLLING";
  const myDept = DEPARTMENTS[user.department];
  const initials = user.fullName
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  // Compute current page title for breadcrumb
  const currentTitle = (() => {
    if (path === "/controlling") return "Tour de Contrôle 360°";
    if (path.startsWith("/controlling/settings")) return "Administration";
    const match = DEPT_ORDER.find((k) => path === DEPARTMENTS[k].home);
    if (match) return DEPT_NAV_LABELS[match];
    return myDept.label;
  })();

  const renderNav = (onNavigate?: () => void) => (
    <div className="flex-1 space-y-5 overflow-y-auto p-3 scroll-thin">
      {isControlling ? (
        <>
          <div className="space-y-1">
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Supervision
            </div>
            <Link
              href="/controlling"
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors",
                path === "/controlling"
                  ? "bg-blue-50 font-semibold text-[#1E3A8A]"
                  : "font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-950"
              )}
            >
              <Radar className="size-4 shrink-0" />
              <span className="truncate">Tour de Contrôle 360°</span>
            </Link>
          </div>

          <div className="space-y-1">
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Services &amp; Caisse (1–7)
            </div>
            {DEPT_ORDER.filter((k) => k !== "CONTROLLING").map((k) => {
              const d = DEPARTMENTS[k];
              const Icon = DEPT_ICONS[k];
              const active = path === d.home;
              return (
                <Link
                  key={k}
                  href={d.home}
                  onClick={onNavigate}
                  className={cn(
                    "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors",
                    active
                      ? "bg-blue-50 font-semibold text-[#1E3A8A]"
                      : "font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  <span className="truncate">{DEPT_NAV_LABELS[k]}</span>
                </Link>
              );
            })}
          </div>

          <div className="space-y-1">
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Système
            </div>
            <Link
              href="/controlling/settings"
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors",
                path.startsWith("/controlling/settings")
                  ? "bg-blue-50 font-semibold text-[#1E3A8A]"
                  : "font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-950"
              )}
            >
              <Settings2 className="size-4 shrink-0" />
              <span className="truncate">Administration</span>
            </Link>
          </div>
        </>
      ) : (
        <div className="space-y-3">
          <div className="space-y-1">
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Poste Opérateur
            </div>
            {(() => {
              const Icon = DEPT_ICONS[user.department];
              return (
                <Link
                  href={myDept.home}
                  onClick={onNavigate}
                  className="flex items-center gap-2.5 rounded-md bg-blue-50 px-2.5 py-2 text-[13px] font-semibold text-[#1E3A8A]"
                >
                  <Icon className="size-4 shrink-0" />
                  <span className="truncate">{DEPT_NAV_LABELS[user.department]}</span>
                </Link>
              );
            })()}
          </div>

          <Separator />

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed">
            <div className="font-semibold text-slate-800">Périmètre isolé</div>
            <p className="mt-1 text-[11.5px] text-slate-500">{myDept.scope}</p>
            <div className="mt-2.5 border-t border-slate-200/80 pt-2 text-[11px] font-medium text-slate-600">
              Devise : <span className="font-semibold text-slate-900">TND (3 déc.)</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const renderSidebarFooter = () => (
    <div className="border-t border-slate-200 p-3">
      <div className="flex items-center gap-1.5">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-md p-1.5 text-left transition-colors hover:bg-slate-100">
              <div className="grid size-8 shrink-0 place-items-center rounded-full border border-blue-200 bg-blue-50 text-[11px] font-bold text-[#1E3A8A]">
                {initials}
              </div>
              <div className="min-w-0 flex-1 leading-tight">
                <div className="truncate text-[12.5px] font-semibold text-slate-900">
                  {user.fullName}
                </div>
                <div className="truncate text-[11px] text-slate-500">
                  @{user.username} · {myDept.short}
                </div>
              </div>
              <ChevronsUpDown className="size-3.5 shrink-0 text-slate-400" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" className="w-56">
            <DropdownMenuLabel>
              <div className="font-semibold text-slate-900">{user.fullName}</div>
              <div className="text-[11px] font-normal text-slate-500">
                @{user.username} · {myDept.label}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <form action={logoutAction} className="w-full p-0">
                <button
                  type="submit"
                  className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-2 text-left text-xs font-medium text-rose-600"
                >
                  <LogOut className="size-3.5" />
                  Fermer la session
                </button>
              </form>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <form action={logoutAction}>
          <Button
            type="submit"
            variant="ghost"
            size="icon"
            title="Déconnexion"
            className="size-8 text-slate-400 hover:text-rose-600"
          >
            <LogOut className="size-4" />
          </Button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      {/* Desktop Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-14 items-center gap-2.5 border-b border-slate-200 px-4">
          <Link href={myDept.home} className="flex items-center gap-2.5">
            <div className="grid size-8 place-items-center rounded-md bg-[#1E3A8A] text-white shadow-xs">
              <Landmark className="size-4" />
            </div>
            <div className="leading-tight">
              <div className="text-[13.5px] font-bold tracking-tight text-slate-950">FactoTrack</div>
              <div className="text-[10px] text-slate-500">Caisse &amp; Facturation</div>
            </div>
          </Link>
        </div>
        {renderNav()}
        {renderSidebarFooter()}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-64 max-w-[82vw] flex-col border-r border-slate-200 bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
              <div className="flex items-center gap-2.5">
                <div className="grid size-8 place-items-center rounded-md bg-[#1E3A8A] text-white">
                  <Landmark className="size-4" />
                </div>
                <div className="leading-tight">
                  <div className="text-[13.5px] font-bold tracking-tight text-slate-950">
                    FactoTrack
                  </div>
                  <div className="text-[10px] text-slate-500">Caisse &amp; Facturation</div>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8"
                onClick={() => setMobileOpen(false)}
              >
                <X className="size-4" />
              </Button>
            </div>
            {renderNav(() => setMobileOpen(false))}
            {renderSidebarFooter()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-col lg:pl-60">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Ouvrir le menu"
            >
              <Menu className="size-4" />
            </Button>
            <nav className="flex items-center gap-2 text-sm">
              <span className="font-medium text-slate-400">FactoTrack</span>
              <span className="text-slate-300">/</span>
              <span className="font-semibold text-slate-900">{currentTitle}</span>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
              Devise TND
            </span>
            <form action={logoutAction} className="lg:hidden">
              <Button type="submit" variant="ghost" size="icon" className="size-8 text-slate-500">
                <LogOut className="size-4" />
              </Button>
            </form>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
