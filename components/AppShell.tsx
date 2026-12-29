"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Archive,
  Banknote,
  Boxes,
  Building2,
  ChevronsUpDown,
  ClipboardCheck,
  FileSearch,
  Landmark,
  LogOut,
  Menu,
  Radar,
  Settings2,
  ShieldAlert,
  Ticket,
  Wallet,
  Workflow,
  X,
} from "lucide-react";
import { logoutAction } from "@/app/actions";
import { DEPARTMENTS, DEPT_ORDER, type DeptKey } from "@/lib/constants";
import type { SessionUser } from "@/lib/auth";
import type { FilingSidebarCounts } from "@/lib/data";
import { cn } from "@/lib/utils";
import { Button } from "@/components/shadcn/button";
import { ThemeToggle } from "@/components/ThemeToggle";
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

const FILING_VIEW_LABELS: Record<string, string> = {
  gms: "2. Suivi Classement · Suivi GMS",
  tk: "2. Suivi Classement · Suivi Ticket Resto",
  "archive-gms": "Archives · Archive GMS",
  "archive-tk": "Archives · Archive Ticket Resto",
};

function AppShellInner({
  user,
  filingCounts,
  children,
}: {
  user: SessionUser;
  filingCounts?: FilingSidebarCounts;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const searchParams = useSearchParams();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isControlling = user.department === "CONTROLLING";
  const canAccessCaisse = ["CONTROLLING", "DISPATCH", "COLLECTION"].includes(user.department);
  const myDept = DEPARTMENTS[user.department];
  const counts = filingCounts ?? { gms: 0, tk: 0, archiveGms: 0, archiveTk: 0 };
  const activeFilingView = path === "/dept/filing" ? (searchParams.get("view") || "gms") : "";
  const todayLabel = new Date().toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const initials = user.fullName
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const currentTitle = (() => {
    if (path === "/caisse") return "Poste de Caisse & Trésorerie";
    if (path === "/controlling") return "Tour de Contrôle 360°";
    if (path.startsWith("/controlling/settings")) return "Administration";
    if (path === "/dept/filing" && activeFilingView in FILING_VIEW_LABELS) {
      return FILING_VIEW_LABELS[activeFilingView];
    }
    const match = DEPT_ORDER.find((k) => path === DEPARTMENTS[k].home);
    if (match) return DEPT_NAV_LABELS[match];
    return myDept.label;
  })();

  const navLinkClass = (active: boolean, variant: "gold" | "emerald" = "gold") =>
    cn(
      "group flex items-center gap-2.5 rounded-md border-l-2 px-2.5 py-2 text-[13px] transition-colors duration-150",
      active
        ? variant === "emerald"
          ? "border-emerald-400 bg-emerald-500/15 font-semibold text-emerald-200"
          : "border-amber-400 bg-white/[0.08] font-semibold text-white"
        : "border-transparent font-medium text-slate-400 hover:bg-white/[0.05] hover:text-slate-100"
    );

  const filingSubLinks = (onNavigate?: () => void, indented = false) => {
    const activeItems = [
      { view: "gms", label: "Suivi GMS", count: counts.gms, icon: Building2 },
      { view: "tk", label: "Suivi Ticket Resto", count: counts.tk, icon: Ticket },
    ];
    const archiveItems = [
      { view: "archive-gms", label: "Archive GMS", count: counts.archiveGms, icon: Archive },
      { view: "archive-tk", label: "Archive Ticket Resto", count: counts.archiveTk, icon: Ticket },
    ];

    const renderBadge = (count: number, active: boolean) => (
      <span
        className={cn(
          "ml-auto inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold num",
          active
            ? "bg-amber-400/25 text-amber-200"
            : "bg-white/[0.08] text-slate-300"
        )}
      >
        {count}
      </span>
    );

    if (indented) {
      return (
        <div className="ml-4 space-y-0.5 border-l border-white/10 pl-2 pt-0.5">
          {[...activeItems, ...archiveItems].map((item) => {
            const Icon = item.icon;
            const active = path === "/dept/filing" && activeFilingView === item.view;
            return (
              <Link
                key={item.view}
                href={`/dept/filing?view=${item.view}`}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-2 rounded-md px-2 py-1.5 text-[12px] transition-colors",
                  active
                    ? "bg-white/[0.1] font-semibold text-amber-200"
                    : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-100"
                )}
              >
                <Icon className="size-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
                {renderBadge(item.count, active)}
              </Link>
            );
          })}
        </div>
      );
    }

    return (
      <>
        <div className="space-y-1">
          <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            2. Suivi Classement
          </div>
          {activeItems.map((item) => {
            const Icon = item.icon;
            const active = path === "/dept/filing" && activeFilingView === item.view;
            return (
              <Link
                key={item.view}
                href={`/dept/filing?view=${item.view}`}
                onClick={onNavigate}
                className={navLinkClass(active, "gold")}
              >
                <Icon
                  className={cn(
                    "size-4 shrink-0 transition-colors",
                    active ? "text-amber-300" : "text-slate-500 group-hover:text-slate-200"
                  )}
                />
                <span className="truncate">{item.label}</span>
                {renderBadge(item.count, active)}
              </Link>
            );
          })}
        </div>

        <div className="space-y-1">
          <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            Archives
          </div>
          {archiveItems.map((item) => {
            const Icon = item.icon;
            const active = path === "/dept/filing" && activeFilingView === item.view;
            return (
              <Link
                key={item.view}
                href={`/dept/filing?view=${item.view}`}
                onClick={onNavigate}
                className={navLinkClass(active, "gold")}
              >
                <Icon
                  className={cn(
                    "size-4 shrink-0 transition-colors",
                    active ? "text-amber-300" : "text-slate-500 group-hover:text-slate-200"
                  )}
                />
                <span className="truncate">{item.label}</span>
                {renderBadge(item.count, active)}
              </Link>
            );
          })}
        </div>
      </>
    );
  };

  const renderNav = (onNavigate?: () => void) => (
    <div className="flex-1 space-y-5 overflow-y-auto p-3 scroll-thin">
      {isControlling ? (
        <>
          <div className="space-y-1">
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              Supervision
            </div>
            <Link
              href="/controlling"
              onClick={onNavigate}
              className={navLinkClass(path === "/controlling", "gold")}
            >
              <Radar
                className={cn(
                  "size-4 shrink-0 transition-colors",
                  path === "/controlling" ? "text-amber-300" : "text-slate-500 group-hover:text-slate-200"
                )}
              />
              <span className="truncate">Tour de Contrôle 360°</span>
            </Link>
            <Link
              href="/caisse"
              onClick={onNavigate}
              className={navLinkClass(path === "/caisse", "emerald")}
            >
              <Banknote
                className={cn(
                  "size-4 shrink-0 transition-colors",
                  path === "/caisse" ? "text-emerald-300" : "text-slate-500 group-hover:text-emerald-300"
                )}
              />
              <span className="truncate">Poste de Caisse</span>
            </Link>
          </div>

          <div className="space-y-1">
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              Services &amp; Flux (1–7)
            </div>
            {DEPT_ORDER.filter((k) => k !== "CONTROLLING").map((k) => {
              const d = DEPARTMENTS[k];
              const Icon = DEPT_ICONS[k];
              const active = path === d.home;
              return (
                <div key={k}>
                  <Link
                    href={k === "FILING" ? "/dept/filing?view=gms" : d.home}
                    onClick={onNavigate}
                    className={navLinkClass(active, "gold")}
                  >
                    <Icon
                      className={cn(
                        "size-4 shrink-0 transition-colors",
                        active ? "text-amber-300" : "text-slate-500 group-hover:text-slate-200"
                      )}
                    />
                    <span className="truncate">{DEPT_NAV_LABELS[k]}</span>
                  </Link>
                  {k === "FILING" && filingSubLinks(onNavigate, true)}
                </div>
              );
            })}
          </div>

          <div className="space-y-1">
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              Système
            </div>
            <Link
              href="/controlling/settings"
              onClick={onNavigate}
              className={navLinkClass(path.startsWith("/controlling/settings"), "gold")}
            >
              <Settings2
                className={cn(
                  "size-4 shrink-0 transition-colors",
                  path.startsWith("/controlling/settings") ? "text-amber-300" : "text-slate-500 group-hover:text-slate-200"
                )}
              />
              <span className="truncate">Administration</span>
            </Link>
          </div>
        </>
      ) : user.department === "FILING" ? (
        <div className="space-y-4">
          {filingSubLinks(onNavigate, false)}

          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3 text-xs leading-relaxed text-slate-300">
            <div className="font-semibold text-amber-200">Périmètre isolé</div>
            <p className="mt-1 text-[11.5px] text-slate-400">{myDept.scope}</p>
            <div className="mt-2.5 border-t border-white/10 pt-2 text-[11px] font-medium text-slate-400">
              Devise : <span className="font-mono font-semibold text-white">TND (3 déc.)</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-1">
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              Poste Opérateur
            </div>
            {(() => {
              const Icon = DEPT_ICONS[user.department];
              const active = path === myDept.home;
              return (
                <Link
                  href={myDept.home}
                  onClick={onNavigate}
                  className={navLinkClass(active, "gold")}
                >
                  <Icon
                    className={cn(
                      "size-4 shrink-0",
                      active ? "text-amber-300" : "text-slate-500 group-hover:text-slate-200"
                    )}
                  />
                  <span className="truncate">{DEPT_NAV_LABELS[user.department]}</span>
                </Link>
              );
            })()}
            {canAccessCaisse && (
              <Link
                href="/caisse"
                onClick={onNavigate}
                className={navLinkClass(path === "/caisse", "emerald")}
              >
                <Banknote
                  className={cn(
                    "size-4 shrink-0",
                    path === "/caisse" ? "text-emerald-300" : "text-slate-500 group-hover:text-emerald-300"
                  )}
                />
                <span className="truncate">Poste de Caisse</span>
              </Link>
            )}
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3 text-xs leading-relaxed text-slate-300">
            <div className="font-semibold text-amber-200">Périmètre isolé</div>
            <p className="mt-1 text-[11.5px] text-slate-400">{myDept.scope}</p>
            <div className="mt-2.5 border-t border-white/10 pt-2 text-[11px] font-medium text-slate-400">
              Devise : <span className="font-mono font-semibold text-white">TND (3 déc.)</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const renderBrand = (onClose?: () => void) => (
    <div className="relative flex h-16 items-center justify-between border-b border-white/10 px-4">
      <div className="accent-bar absolute inset-x-0 top-0" />
      <Link href={myDept.home} onClick={onClose} className="flex items-center gap-3">
        <div className="grid size-9 place-items-center rounded-xl bg-gradient-to-b from-[#16347A] to-[#0B1C47] text-white shadow-md shadow-black/40 ring-1 ring-amber-400/35">
          <Landmark className="size-4 stroke-[1.8]" />
        </div>
        <div className="leading-tight">
          <div className="text-[14.5px] font-bold tracking-tight text-white">FactoTrack</div>
          <div className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-amber-300/90">
            Caisse &amp; Trésorerie
          </div>
        </div>
      </Link>
      {onClose && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 text-slate-400 hover:bg-white/[0.08] hover:text-white"
          onClick={onClose}
        >
          <X className="size-4" />
        </Button>
      )}
    </div>
  );

  const renderSidebarFooter = () => (
    <div className="border-t border-white/10 p-3">
      <div className="flex items-center gap-1.5">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors hover:bg-white/[0.06]">
              <div className="grid size-8 shrink-0 place-items-center rounded-full border border-amber-400/35 bg-[#11224D] text-[11px] font-bold text-amber-200">
                {initials}
              </div>
              <div className="min-w-0 flex-1 leading-tight">
                <div className="truncate text-[12.5px] font-semibold text-white">
                  {user.fullName}
                </div>
                <div className="truncate text-[11px] text-slate-400">
                  @{user.username} · {myDept.short}
                </div>
              </div>
              <ChevronsUpDown className="size-3.5 shrink-0 text-slate-500" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" className="w-56">
            <DropdownMenuLabel>
              <div className="font-semibold text-slate-900 dark:text-slate-100">{user.fullName}</div>
              <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                @{user.username} · {myDept.label}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <form action={logoutAction} className="w-full p-0">
                <button
                  type="submit"
                  className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-2 text-left text-xs font-medium text-rose-600 dark:text-rose-400"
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
            className="size-8 text-slate-400 hover:bg-white/[0.06] hover:text-rose-400"
          >
            <LogOut className="size-4" />
          </Button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#090D16]">
      {/* Desktop Sovereign Navy Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-900/80 bg-[#060B18] lg:flex">
        {renderBrand()}
        {renderNav()}
        {renderSidebarFooter()}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-64 max-w-[82vw] flex-col border-r border-white/10 bg-[#060B18] shadow-2xl">
            {renderBrand(() => setMobileOpen(false))}
            {renderNav(() => setMobileOpen(false))}
            {renderSidebarFooter()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/90 bg-white/95 px-4 backdrop-blur dark:border-slate-800/90 dark:bg-[#0D1323]/95 sm:px-6">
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
              <span className="font-medium text-slate-400 dark:text-slate-500">FactoTrack</span>
              <span className="text-slate-300 dark:text-slate-700">/</span>
              <span className="font-semibold text-[#0F265C] dark:text-slate-100">{currentTitle}</span>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 md:inline-flex">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              Caisse active
            </span>
            <span className="hidden font-mono text-[11px] text-slate-500 dark:text-slate-400 lg:inline">
              {todayLabel}
            </span>
            <ThemeToggle />
            <span className="inline-flex items-center rounded-md border border-amber-200/80 bg-amber-50/70 px-2.5 py-1 font-mono text-[11px] font-semibold text-amber-900 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-200">
              TND
            </span>
            <form action={logoutAction} className="lg:hidden">
              <Button type="submit" variant="ghost" size="icon" className="size-8 text-slate-500 dark:text-slate-400">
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

export default function AppShell(props: {
  user: SessionUser;
  filingCounts?: FilingSidebarCounts;
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC] dark:bg-[#090D16]" />}>
      <AppShellInner {...props} />
    </Suspense>
  );
}
