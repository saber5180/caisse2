"use client";
import clsx from "clsx";
import { AlertCircle, CheckCircle2, Clock, Hourglass } from "lucide-react";
import { STAGES, SERVICES, type ServiceKey } from "@/lib/constants";
import { duration } from "@/lib/format";
import type { Sla } from "@/lib/sla";

export const TONES: Record<string, { bg: string; text: string; dot: string; ring: string }> = {
  sky:     { bg: "bg-sky-50/80",     text: "text-sky-800",     dot: "bg-sky-600",     ring: "border-sky-200" },
  slate:   { bg: "bg-zinc-100",      text: "text-zinc-700",    dot: "bg-zinc-500",    ring: "border-zinc-200" },
  rose:    { bg: "bg-rose-50/80",    text: "text-rose-800",    dot: "bg-rose-600",    ring: "border-rose-200" },
  amber:   { bg: "bg-amber-50/80",   text: "text-amber-800",   dot: "bg-amber-600",   ring: "border-amber-200" },
  violet:  { bg: "bg-violet-50/80",  text: "text-violet-800",  dot: "bg-violet-600",  ring: "border-violet-200" },
  teal:    { bg: "bg-teal-50/80",    text: "text-teal-800",    dot: "bg-teal-600",    ring: "border-teal-200" },
  orange:  { bg: "bg-orange-50/80",  text: "text-orange-800",  dot: "bg-orange-600",  ring: "border-orange-200" },
  fuchsia: { bg: "bg-fuchsia-50/80", text: "text-fuchsia-800", dot: "bg-fuchsia-600", ring: "border-fuchsia-200" },
  indigo:  { bg: "bg-indigo-50/80",  text: "text-indigo-800",  dot: "bg-indigo-600",  ring: "border-indigo-200" },
  cyan:    { bg: "bg-cyan-50/80",    text: "text-cyan-800",    dot: "bg-cyan-600",    ring: "border-cyan-200" },
  emerald: { bg: "bg-emerald-50/80", text: "text-emerald-800", dot: "bg-emerald-600", ring: "border-emerald-200" },
  green:   { bg: "bg-emerald-50/80", text: "text-emerald-800", dot: "bg-emerald-600", ring: "border-emerald-200" },
};

export function StageBadge({ stage, className }: { stage: string; className?: string }) {
  const s = STAGES[stage];
  const t = TONES[s?.tone ?? "slate"];
  return (
    <span className={clsx("inline-flex items-center gap-1.5 whitespace-nowrap rounded border px-2 py-0.5 text-[11px] font-medium", t.bg, t.text, t.ring, className)}>
      <span className={clsx("size-1.5 rounded-full", t.dot)} />
      {s?.label ?? stage}
    </span>
  );
}

export const svc = (k: string | null | undefined) => (k ? SERVICES[k as ServiceKey]?.short ?? k : "—");

export function SlaPill({ sla, pending }: { sla: Sla; pending?: boolean }) {
  if (sla.status === "none")
    return <span className="inline-flex items-center gap-1 text-[12px] text-zinc-400"><CheckCircle2 className="size-3.5" />Clos</span>;
  const late = sla.status === "late";
  const warn = sla.status === "warn";
  const bar = late ? "bg-rose-600" : warn ? "bg-amber-500" : "bg-emerald-600";
  return (
    <div className="min-w-[132px]">
      <div className={clsx("flex items-center gap-1 text-[12px] font-medium num", late ? "text-rose-700" : warn ? "text-amber-700" : "text-zinc-700")}>
        {late ? <AlertCircle className="size-3.5 shrink-0" /> : pending ? <Hourglass className="size-3.5 shrink-0 text-amber-600" /> : <Clock className="size-3.5 shrink-0 text-zinc-400" />}
        <span>{late ? `+${duration(-sla.remainingH!)}` : duration(sla.remainingH!)}</span>
        <span className="text-[11px] font-normal text-zinc-400">/ {duration(sla.limitH!)}</span>
      </div>
      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-zinc-100">
        <div className={clsx("h-full rounded-full", bar)} style={{ width: `${late ? 100 : Math.max(4, sla.pct)}%` }} />
      </div>
    </div>
  );
}

export function Modal({ open, onClose, children, width = "max-w-lg" }: { open: boolean; onClose: () => void; children: React.ReactNode; width?: string }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-zinc-950/40" onClick={onClose} />
      <div className={clsx("card relative w-full animate-in p-6 shadow-xl", width)}>{children}</div>
    </div>
  );
}

export function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-center">
      <div className="text-sm font-medium text-zinc-900">{title}</div>
      <div className="mt-1 max-w-sm text-[13px] text-zinc-500">{text}</div>
    </div>
  );
}
