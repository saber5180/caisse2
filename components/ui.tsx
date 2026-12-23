"use client";
import clsx from "clsx";
import { AlertCircle, CheckCircle2, Clock, ShieldCheck, Ticket } from "lucide-react";
import { DEPARTMENTS, STATUSES, type DeptKey } from "@/lib/constants";
import type { Sla } from "@/lib/sla";

const TONE_MAP = {
  blue:   "bg-blue-50 text-[#0F265C] border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30",
  green:  "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  orange: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  red:    "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
  purple: "bg-purple-50 text-purple-800 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30",
  slate:  "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

const DOT_MAP = {
  blue:   "bg-[#0F265C] dark:bg-blue-400",
  green:  "bg-emerald-600 dark:bg-emerald-400",
  orange: "bg-amber-600 dark:bg-amber-400",
  red:    "bg-rose-600 dark:bg-rose-400",
  purple: "bg-purple-600 dark:bg-purple-400",
  slate:  "bg-slate-500 dark:bg-slate-400",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const s = STATUSES[status] ?? { label: status, tone: "slate" as const };
  return (
    <span className={clsx("inline-flex items-center gap-1.5 whitespace-nowrap rounded border px-2 py-0.5 text-[11px] font-medium", TONE_MAP[s.tone], className)}>
      <span className={clsx("size-1.5 rounded-full", DOT_MAP[s.tone])} />
      {s.label}
    </span>
  );
}

export function DeptBadge({ dept }: { dept: string }) {
  if (dept === "CASHIER_DONE") {
    return <span className="inline-flex items-center rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">Caisse (Encaissée)</span>;
  }
  const d = DEPARTMENTS[dept as DeptKey];
  return (
    <span className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
      {d ? `${d.step}. ${d.short}` : dept}
    </span>
  );
}

export function CustomerBadge({ type, isTicketResto }: { type: "GMS" | "MISC"; isTicketResto?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className={clsx("rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
        type === "GMS"
          ? "border-blue-200 bg-blue-50 text-[#0F265C] dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300"
          : "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300")}>
        {type === "GMS" ? "GMS" : "Divers"}
      </span>
      {isTicketResto && (
        <span className="inline-flex items-center gap-0.5 rounded border border-purple-200 bg-purple-50 px-1.5 py-0.5 text-[10px] font-semibold text-purple-800 dark:border-purple-500/30 dark:bg-purple-500/15 dark:text-purple-300">
          <Ticket className="size-2.5" />TR
        </span>
      )}
    </span>
  );
}

export function WaiverBadge({ status }: { status: string }) {
  if (status === "NONE") return null;
  if (status === "PENDING") {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300">
        <Clock className="size-2.5" />Dérogation en attente
      </span>
    );
  }
  if (status === "APPROVED") {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-purple-200 bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-800 dark:border-purple-500/30 dark:bg-purple-500/15 dark:text-purple-300">
        <ShieldCheck className="size-2.5" />Dérogation approuvée
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
      Dérogation refusée
    </span>
  );
}

export function ClaimCodeBadge({ code, label }: { code: string | null; label?: string | null }) {
  if (!code) return null;
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300" title={label ?? code}>
      {code}{label ? ` · ${label}` : ""}
    </span>
  );
}

export function SlaPill({ sla }: { sla: Sla }) {
  if (sla.status === "done") {
    return <span className="inline-flex items-center gap-1 text-[12px] font-medium text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="size-3.5" />Soldée</span>;
  }
  if (sla.status === "waived") {
    return <span className="inline-flex items-center gap-1 text-[12px] font-medium text-purple-700 dark:text-purple-400"><ShieldCheck className="size-3.5" />{sla.label}</span>;
  }
  const late = sla.status === "late";
  const warn = sla.status === "warn";
  const bar = late ? "bg-rose-600 dark:bg-rose-500" : warn ? "bg-amber-500" : "bg-emerald-600 dark:bg-emerald-500";
  return (
    <div className="min-w-[126px]">
      <div className={clsx("flex items-center gap-1 text-[11.5px] font-medium num", late ? "text-rose-700 dark:text-rose-400" : warn ? "text-amber-700 dark:text-amber-400" : "text-slate-700 dark:text-slate-300")}>
        {late ? <AlertCircle className="size-3.5 shrink-0" /> : <Clock className="size-3.5 shrink-0 text-slate-400 dark:text-slate-500" />}
        <span>{sla.label}</span>
      </div>
      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div className={clsx("h-full rounded-full", bar)} style={{ width: `${late ? 100 : Math.max(5, sla.pct)}%` }} />
      </div>
    </div>
  );
}

export function Modal({ open, onClose, children, width = "max-w-lg" }: { open: boolean; onClose: () => void; children: React.ReactNode; width?: string }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-slate-950/45 dark:bg-black/65" onClick={onClose} />
      <div className={clsx("card relative w-full animate-in overflow-hidden p-6 shadow-xl", width)}>
        <div className="accent-bar absolute inset-x-0 top-0" />
        {children}
      </div>
    </div>
  );
}

export function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-center">
      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</div>
      <div className="mt-1 max-w-sm text-[13px] text-slate-500 dark:text-slate-400">{text}</div>
    </div>
  );
}
