"use client";

import { useState } from "react";
import {
  FileCheck2,
  Landmark,
  Layers,
  Lock,
  Radar,
  ShieldCheck,
  Wallet,
  Workflow,
} from "lucide-react";

type SatelliteNode = {
  id: number;
  title: string;
  subtitle: string;
  icon: typeof FileCheck2;
  positionClass: string;
  delay: string;
  beamDelay: string;
  path: string;
  traceHover: string;
  cardHover: string;
  iconIdle: string;
  iconActive: string;
};

const SATELLITES: SatelliteNode[] = [
  {
    id: 0,
    title: "Suivi Documentaire",
    subtitle: "Contrôle & pièces",
    icon: FileCheck2,
    positionClass: "top-[12%] left-[1%] xl:left-[-2%]",
    delay: "0s",
    beamDelay: "0s",
    path: "M 95 115 C 175 115, 190 215, 250 250",
    traceHover: "rgba(59, 130, 246, 0.72)",
    cardHover: "border-blue-400/55 bg-[#0D1A36]/92 shadow-blue-950/60",
    iconIdle: "border-blue-400/30 bg-blue-900/45 text-blue-200",
    iconActive: "border-blue-300/60 bg-blue-600/45 text-white shadow-[0_0_16px_rgba(59,130,246,0.55)]",
  },
  {
    id: 1,
    title: "Routage Métier",
    subtitle: "Flux automatisé",
    icon: Workflow,
    positionClass: "top-[12%] right-[1%] xl:right-[-2%]",
    delay: "1.1s",
    beamDelay: "0.85s",
    path: "M 405 115 C 325 115, 310 215, 250 250",
    traceHover: "rgba(234, 179, 8, 0.72)",
    cardHover: "border-amber-300/55 bg-[#191B2C]/92 shadow-amber-950/40",
    iconIdle: "border-amber-300/30 bg-amber-500/15 text-amber-200",
    iconActive: "border-amber-200/65 bg-amber-500/35 text-amber-50 shadow-[0_0_16px_rgba(234,179,8,0.45)]",
  },
  {
    id: 2,
    title: "Caisse & Trésorerie",
    subtitle: "Règlements directs",
    icon: Wallet,
    positionClass: "bottom-[12%] left-[1%] xl:left-[-2%]",
    delay: "2.2s",
    beamDelay: "1.7s",
    path: "M 95 385 C 175 385, 190 285, 250 250",
    traceHover: "rgba(16, 185, 129, 0.72)",
    cardHover: "border-emerald-400/55 bg-[#091E24]/92 shadow-emerald-950/50",
    iconIdle: "border-emerald-400/30 bg-emerald-500/15 text-emerald-200",
    iconActive: "border-emerald-300/60 bg-emerald-500/35 text-white shadow-[0_0_16px_rgba(16,185,129,0.5)]",
  },
  {
    id: 3,
    title: "Tour de Contrôle",
    subtitle: "Supervision globale",
    icon: Radar,
    positionClass: "bottom-[12%] right-[1%] xl:right-[-2%]",
    delay: "0.6s",
    beamDelay: "2.55s",
    path: "M 405 385 C 325 385, 310 285, 250 250",
    traceHover: "rgba(56, 189, 248, 0.75)",
    cardHover: "border-sky-400/55 bg-[#0B1C34]/92 shadow-sky-950/50",
    iconIdle: "border-sky-400/30 bg-sky-500/15 text-sky-200",
    iconActive: "border-sky-300/60 bg-sky-500/35 text-white shadow-[0_0_16px_rgba(56,189,248,0.55)]",
  },
];

export default function LoginShowcase() {
  const [spot, setSpot] = useState({ x: 50, y: 46 });
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [activeNode, setActiveNode] = useState<number | null>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    const nx = (xPct - 50) / 50;
    const ny = (yPct - 50) / 50;
    setSpot({ x: xPct, y: yPct });
    setTilt({
      rx: Math.max(-5, Math.min(5, -ny * 5)),
      ry: Math.max(-5, Math.min(5, nx * 5)),
    });
  };

  const handleMouseLeave = () => {
    setSpot({ x: 50, y: 46 });
    setTilt({ rx: 0, ry: 0 });
    setActiveNode(null);
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative hidden flex-col justify-between overflow-hidden bg-[#060B18] p-10 text-white select-none lg:flex xl:p-12"
    >
      {/* Dynamic Cursor-Following Spotlight */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          background: `radial-gradient(520px circle at ${spot.x}% ${spot.y}%, rgba(37, 99, 235, 0.20), transparent 65%)`,
        }}
      />

      {/* Sovereign Navy, Sapphire & Champagne Gold Ambient Glows */}
      <div
        className="pointer-events-none absolute -right-24 -top-24 size-[520px] rounded-full opacity-45 blur-[120px]"
        style={{ background: "radial-gradient(circle, #1E3A8A 0%, transparent 70%)" }}
      />
      <div
        className="pointer-events-none absolute -top-10 left-[22%] size-[360px] rounded-full opacity-100 blur-[100px]"
        style={{ background: "radial-gradient(circle, rgba(212, 175, 55, 0.12) 0%, transparent 70%)" }}
      />
      <div
        className="pointer-events-none absolute -bottom-28 -left-24 size-[460px] rounded-full opacity-30 blur-[120px]"
        style={{ background: "radial-gradient(circle, #065F46 0%, transparent 70%)" }}
      />

      {/* Radial-Masked Micro Dot-Grid */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: "radial-gradient(rgba(148,163,184,0.22) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
          maskImage: "radial-gradient(ellipse at center, black 35%, transparent 80%)",
          WebkitMaskImage: "radial-gradient(ellipse at center, black 35%, transparent 80%)",
        }}
      />

      {/* Minimal Top Status Bar */}
      <div className="relative z-10 flex items-center justify-between">
        <span className="text-[10.5px] font-semibold tracking-[0.2em] text-amber-200/80">
          ARCHITECTURE SOUVERAINE
        </span>
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-500/[0.08] px-3 py-1 text-[11px] font-medium text-emerald-200 backdrop-blur-md">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
          </span>
          Synchronisation ERP active
        </div>
      </div>

      {/* Interactive 3D Glass Vault & Animated Circuit Centerpiece */}
      <div className="relative z-10 my-auto flex flex-1 items-center justify-center py-6">
        <div
          className="relative aspect-square w-full max-w-[500px] transition-transform duration-300 ease-out"
          style={{
            transform: `perspective(1100px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          }}
        >
          {/* Outer Rotating Dashed Orbital Ring (Sapphire + Champagne Gold nodes) */}
          <div className="pointer-events-none absolute inset-[6%] rounded-full border border-dashed border-amber-300/20 animate-[spin_48s_linear_infinite]">
            <span className="absolute -top-1 left-1/2 size-2 -translate-x-1/2 rounded-full bg-blue-400 shadow-[0_0_12px_#60a5fa]" />
            <span className="absolute -bottom-1 left-1/2 size-2 -translate-x-1/2 rounded-full bg-amber-300 shadow-[0_0_12px_#fcd34d]" />
          </div>

          {/* Inner Counter-Rotating Precision Ring */}
          <div className="pointer-events-none absolute inset-[17%] rounded-full border border-white/10 animate-[spin_32s_linear_infinite_reverse]">
            <span className="absolute left-1/2 top-0 h-2.5 w-px -translate-x-1/2 bg-amber-200/60" />
            <span className="absolute bottom-0 left-1/2 h-2.5 w-px -translate-x-1/2 bg-blue-300/60" />
            <span className="absolute left-0 top-1/2 h-px w-2.5 -translate-y-1/2 bg-emerald-300/60" />
            <span className="absolute right-0 top-1/2 h-px w-2.5 -translate-y-1/2 bg-sky-300/60" />
          </div>

          {/* SVG Animated Dual-Tone Light-Beam Circuit Traces */}
          <svg
            className="pointer-events-none absolute inset-0 size-full"
            viewBox="0 0 500 500"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="beamGradGoldBlue" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.15" />
                <stop offset="50%" stopColor="#93C5FD" stopOpacity="1" />
                <stop offset="100%" stopColor="#FCD34D" stopOpacity="0.95" />
              </linearGradient>
              <filter id="beamGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="2.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {SATELLITES.map((node) => {
              const isActive = activeNode === node.id;
              return (
                <g key={node.id}>
                  <path
                    d={node.path}
                    stroke={isActive ? node.traceHover : "rgba(148, 163, 184, 0.20)"}
                    strokeWidth={isActive ? 2 : 1.1}
                    className="transition-all duration-300"
                  />
                  <path
                    d={node.path}
                    stroke="url(#beamGradGoldBlue)"
                    strokeWidth={isActive ? 3 : 2}
                    strokeLinecap="round"
                    strokeDasharray="36 204"
                    filter="url(#beamGlow)"
                    style={{
                      animationName: "circuit-flow",
                      animationDuration: isActive ? "1.8s" : "3.4s",
                      animationTimingFunction: "linear",
                      animationIterationCount: "infinite",
                      animationDelay: node.beamDelay,
                      opacity: activeNode !== null && !isActive ? 0.3 : 1,
                    }}
                  />
                </g>
              );
            })}
          </svg>

          {/* Central 3D Multi-Layered Glass Vault Core */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative flex items-center justify-center">
              {/* Expanding Pulse Ring Auras */}
              <div
                className="absolute size-36 rounded-full border border-blue-400/35"
                style={{
                  animationName: "pulse-ring",
                  animationDuration: "3.6s",
                  animationTimingFunction: "ease-out",
                  animationIterationCount: "infinite",
                  animationDelay: "0s",
                }}
              />
              <div
                className="absolute size-36 rounded-full border border-amber-300/25"
                style={{
                  animationName: "pulse-ring",
                  animationDuration: "3.6s",
                  animationTimingFunction: "ease-out",
                  animationIterationCount: "infinite",
                  animationDelay: "1.8s",
                }}
              />

              {/* Stacked Glass Depth Plates (with Champagne Gold rim) */}
              <div className="absolute size-36 rotate-6 rounded-3xl border border-amber-300/25 bg-amber-400/[0.03]" />
              <div className="absolute size-32 -rotate-3 rounded-3xl border border-white/15 bg-white/[0.04]" />

              {/* Front Specular Vault Medallion */}
              <div className="relative flex size-28 flex-col items-center justify-center gap-1.5 rounded-3xl border border-white/25 bg-gradient-to-b from-white/[0.15] to-white/[0.03] shadow-[0_24px_60px_rgba(0,0,0,0.65),inset_0_1px_1px_rgba(255,255,255,0.35)] backdrop-blur-xl">
                <Landmark className="size-11 stroke-[1.6] text-white drop-shadow-[0_0_18px_rgba(96,165,250,0.65)]" />
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/30 bg-amber-400/10 px-2 py-0.5 text-[8.5px] font-semibold tracking-[0.14em] text-amber-200">
                  <ShieldCheck className="size-2.5 text-amber-300" />
                  TRÉSORERIE
                </span>
              </div>
            </div>
          </div>

          {/* 4 Interactive Floating Frosted-Glass Satellites */}
          {SATELLITES.map((node) => {
            const Icon = node.icon;
            const isActive = activeNode === node.id;
            return (
              <div
                key={node.id}
                className={`absolute z-20 ${node.positionClass}`}
                style={{
                  animationName: "float-slow",
                  animationDuration: "5.5s",
                  animationTimingFunction: "ease-in-out",
                  animationIterationCount: "infinite",
                  animationDelay: node.delay,
                }}
              >
                <div
                  onMouseEnter={() => setActiveNode(node.id)}
                  onMouseLeave={() => setActiveNode(null)}
                  className={`flex cursor-default items-center gap-3 rounded-xl border px-3.5 py-2.5 shadow-xl shadow-black/40 backdrop-blur-md transition-all duration-300 ${
                    isActive
                      ? `-translate-y-1 ${node.cardHover}`
                      : "border-white/15 bg-[#0B1326]/80 hover:-translate-y-1"
                  }`}
                >
                  <div
                    className={`grid size-9 shrink-0 place-items-center rounded-lg border transition-colors duration-300 ${
                      isActive ? node.iconActive : node.iconIdle
                    }`}
                  >
                    <Icon className="size-4" />
                  </div>
                  <div className="leading-tight">
                    <div className="whitespace-nowrap text-[12.5px] font-semibold text-white">
                      {node.title}
                    </div>
                    <div className="whitespace-nowrap text-[10.5px] text-slate-400">
                      {node.subtitle}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Editorial Caption & Capability Chips */}
      <div className="relative z-10 space-y-4 border-t border-white/10 pt-6">
        <div className="max-w-lg space-y-1.5">
          <p className="text-lg font-medium leading-snug tracking-tight text-white">
            Maîtrisez chaque étape du cycle de facturation et d’encaissement.
          </p>
          <p className="text-xs leading-relaxed text-slate-400">
            Architecture cloisonnée par service, validation des dérogations et piste d’audit intégrale.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-slate-200 backdrop-blur-sm">
            <Lock className="size-3 text-blue-300" />
            Isolation par service
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-slate-200 backdrop-blur-sm">
            <ShieldCheck className="size-3 text-amber-300" />
            Piste d’audit
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-slate-200 backdrop-blur-sm">
            <Layers className="size-3 text-emerald-300" />
            Double circuit GMS &amp; Divers
          </span>
        </div>
      </div>
    </div>
  );
}
