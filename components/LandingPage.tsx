"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  MotionConfig,
  useScroll,
  useSpring,
} from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  Database,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Landmark,
  Layers,
  Lock,
  Printer,
  Radar,
  Receipt,
  Scale,
  ShieldCheck,
  Sparkles,
  Ticket,
  Timer,
  Truck,
  Users,
  Wallet,
  Workflow,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

export type LandingSession = {
  fullName: string;
  departmentLabel: string;
  homeHref: string;
} | null;

type HeroTabKey = "routing" | "caisse" | "controlling";
type WorkflowKey = "GMS" | "MISC";

const EASE_INST = [0.22, 1, 0.36, 1] as const;

const HERO_TABS: { key: HeroTabKey; label: string; icon: typeof Workflow }[] = [
  { key: "routing", label: "Routage 5 Priorités", icon: Workflow },
  { key: "caisse", label: "Poste de Caisse", icon: Wallet },
  { key: "controlling", label: "Tour de Contrôle", icon: Radar },
];

const ROUTING_SAMPLE = [
  {
    priority: "P1",
    invoice: "FC2026-00464",
    client: "CARREFOUR",
    amount: "3 840,250 TND",
    reason: "Code DP · Écart prix",
    target: "Réclamations",
    tone: "rose",
  },
  {
    priority: "P2",
    invoice: "FC2026-00467",
    client: "RESTO CENTRAL",
    amount: "680,000 TND",
    reason: "TR · Ticket Resto",
    target: "Recouvrement TR",
    tone: "purple",
  },
  {
    priority: "P3",
    invoice: "FC2026-00470",
    client: "SUPERETTE AZUR",
    amount: "920,500 TND",
    reason: "NON_RECU · Alerte chauffeur",
    target: "Recouvrement",
    tone: "amber",
  },
  {
    priority: "P4",
    invoice: "FC2026-00458",
    client: "MAGASIN GENERAL",
    amount: "5 057,500 TND",
    reason: "Liste GMS · Décharge + BRV",
    target: "Classement GMS",
    tone: "blue",
  },
  {
    priority: "P5",
    invoice: "FC2026-00461",
    client: "CLIENT DIVERS",
    amount: "1 240,000 TND",
    reason: "Non-GMS · Retour tournée",
    target: "Caisse Directe",
    tone: "emerald",
  },
] as const;

const ROUTING_TONE_CLASSES: Record<string, string> = {
  rose: "border-rose-400/30 bg-rose-500/15 text-rose-200",
  purple: "border-purple-400/30 bg-purple-500/15 text-purple-200",
  amber: "border-amber-400/30 bg-amber-500/15 text-amber-200",
  blue: "border-blue-400/35 bg-blue-500/15 text-blue-200",
  emerald: "border-emerald-400/30 bg-emerald-500/15 text-emerald-200",
};

const CAISSE_INSTRUMENTS = [
  { label: "Espèces", icon: Banknote, active: false },
  { label: "Chèque", icon: FileCheck2, active: true },
  { label: "Traite", icon: CreditCard, active: false },
  { label: "Ticket Resto", icon: Ticket, active: false },
  { label: "Virement", icon: Building2, active: false },
];

const CONTROLLING_GAUGES = [
  { label: "Classement GMS", load: "142 / 200", pct: 71, color: "bg-blue-400" },
  { label: "Traitement Factures", load: "188 / 300", pct: 63, color: "bg-sky-400" },
  { label: "Préparation Règlement", load: "276 / 500", pct: 55, color: "bg-amber-400" },
  { label: "Imputation Sage X3", load: "64 / 200", pct: 32, color: "bg-emerald-400" },
];

type WorkflowStep = {
  id: string;
  step: string;
  title: string;
  subtitle: string;
  sla: string;
  owner: string;
  controls: string[];
  output: string;
  accent: string;
};

const WORKFLOW_GMS: WorkflowStep[] = [
  {
    id: "gms-1",
    step: "01",
    title: "Dispatch & Régulation",
    subtitle: "Import Sage X3 14 colonnes",
    sla: "Temps réel",
    owner: "Unité rattachée Controlling",
    controls: [
      "Clé unique NUM_FACTURE garantie anti-doublon",
      "Mise à jour automatique des soldes et champs modifiés",
      "Routage automatique 5 priorités (CA/DP/M/RT/RV, TR, NON_RECU, GMS, Divers)",
    ],
    output: "Transfert automatique vers Classement GMS avec Décharge / BRV pré-cochés.",
    accent: "from-blue-600 to-[#0F265C]",
  },
  {
    id: "gms-2",
    step: "02",
    title: "Suivi Classement",
    subtitle: "Vérification physique GMS",
    sla: "2 jours max",
    owner: "Service Classement",
    controls: [
      "Double case obligatoire : Décharge (tamponnée) + Réception (BRV)",
      "Archivage en attente si tampon ou BRV manquant",
      "Envoi immédiat des anomalies au Recouvrement",
    ],
    output: "Dossier complet → Traitement | Case décochée → Recouvrement.",
    accent: "from-sky-500 to-blue-700",
  },
  {
    id: "gms-3",
    step: "03",
    title: "Recouvrement / Réclamations",
    subtitle: "Traitement parallèle",
    sla: "3j / 5j SLA",
    owner: "Recouvrement & Réclamations",
    controls: [
      "Suivi obligatoire par NOM_CHAUFFEUR pour pièces manquantes",
      "Module Réclamations : 2 pièces obligatoires + codes Sage X3 (CA, DP, M, RT, RV)",
      "Alerte rouge Controlling automatique en cas de dépassement SLA",
    ],
    output: "Régularisation → retour Classement ou passage direct Traitement.",
    accent: "from-amber-500 to-orange-600",
  },
  {
    id: "gms-4",
    step: "05",
    title: "Traitement & Consolidation",
    subtitle: "Audit ligne à ligne vs BRV",
    sla: "3 jours max",
    owner: "Service Traitement",
    controls: [
      "Comparaison Montant Facture Sage X3 vs Montant BRV validé",
      "Détection automatique d'écart en TND (3 décimales)",
      "Regroupement par client GMS en Facture Consolidée",
    ],
    output: "Lot conforme → Préparation de Règlement | Écart → Réclamations / Recouvrement.",
    accent: "from-indigo-500 to-blue-800",
  },
  {
    id: "gms-5",
    step: "06",
    title: "Préparation Règlement",
    subtitle: "Relevé Général & suivi 15j",
    sla: "15j (ou dérogation)",
    owner: "Service Préparation",
    controls: [
      "Génération du Relevé Général PDF prêt pour le siège client",
      "Compte à rebours de 15 jours (ajustable par Dérogation Commerciale)",
      "Collecte Traite / Chèque et signalement immédiat de tout litige client",
    ],
    output: "Paiement reçu → transfert vers Imputation Sage X3.",
    accent: "from-amber-400 to-[#B48A18]",
  },
  {
    id: "gms-6",
    step: "07",
    title: "Imputation Sage X3",
    subtitle: "Lettrage, RS & Avoirs",
    sla: "2 jours max",
    owner: "Service Imputation",
    controls: [
      "Saisie séparée Brut, Retenue à la Source (RS), Avoir et Net reçu",
      "Case de validation « Attestation RS reçue »",
      "Mise à jour immédiate au statut Payée / Soldée dans le Sheet global",
    ],
    output: "Clôture définitive et traçabilité complète dans le journal d'audit.",
    accent: "from-emerald-500 to-emerald-700",
  },
];

const WORKFLOW_MISC: WorkflowStep[] = [
  {
    id: "misc-1",
    step: "01",
    title: "Dispatch & Régulation",
    subtitle: "Détection automatique Non-GMS",
    sla: "Temps réel",
    owner: "Unité rattachée Controlling",
    controls: [
      "Tout client hors référentiel GMS est classé Client Divers (Priorité 5)",
      "Détection automatique des mots-clés Ticket Resto (TR, MN, TK)",
      "Signalement immédiat des factures NON_RECU liées au chauffeur",
    ],
    output: "Routage instantané vers le Service Recouvrement (aucun passage Classement).",
    accent: "from-blue-600 to-[#0F265C]",
  },
  {
    id: "misc-2",
    step: "03",
    title: "Recouvrement & Ticket Resto",
    subtitle: "Contrôle retour tournée",
    sla: "Suivi quotidien",
    owner: "Service Recouvrement",
    controls: [
      "Vérification avec le livreur (NOM_CHAUFFEUR) au retour de tournée",
      "File dédiée Ticket Resto pour les règlements titres restaurant",
      "Aiguillage clair des 4 cas : Encaissement OK, Manquant, Litige ou Dérogation",
    ],
    output: "Facture prête → Lien direct Poste de Caisse (sans Étape 7).",
    accent: "from-purple-500 to-indigo-700",
  },
  {
    id: "misc-3",
    step: "04",
    title: "Réclamations / Dérogation",
    subtitle: "Arbitrage anomalies & délais",
    sla: "Arbitrage Controlling",
    owner: "Réclamations & Controlling",
    controls: [
      "Code réclamation Sage X3 (CA, DP, M, RT, RV) + 2 pièces obligatoires",
      "Dérogation Commerciale : motif, responsable commercial, nouvelle échéance",
      "Badge orange en attente puis déblocage SLA après approbation Controlling",
    ],
    output: "Anomalie close ou dérogation approuvée → envoi direct Caisse.",
    accent: "from-amber-500 to-orange-600",
  },
  {
    id: "misc-4",
    step: "CAISSE",
    title: "Poste de Caisse Direct",
    subtitle: "Encaissement immédiat (Sans Étape 7)",
    sla: "Clôture jour",
    owner: "Caisse & Trésorerie",
    controls: [
      "Sélection tactile des 5 instruments : Espèces, Chèque, Traite, TR, Virement",
      "Déduction RS / Avoir et calcul en temps réel du Net à Encaisser (TND 3 déc.)",
      "Impression instantanée du Bordereau de Remise PDF pour signature mutuelle",
    ],
    output: "Statut global mis à jour immédiatement : Payée / Soldée.",
    accent: "from-emerald-500 to-emerald-700",
  },
];

const DEPARTMENTS_GRID = [
  {
    num: "01",
    name: "Dispatch & Régulation",
    tag: "Point d'entrée",
    desc: "Import Sage X3 14 colonnes, routage 5 priorités et distribution en masse.",
    tagClass: "border-blue-200 bg-blue-50 text-[#0F265C] dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300",
    gold: false,
  },
  {
    num: "02",
    name: "Suivi Classement",
    tag: "GMS uniquement",
    desc: "Double contrôle physique Décharge tamponnée & Réception (BRV).",
    tagClass: "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300",
    gold: false,
  },
  {
    num: "03",
    name: "Recouvrement",
    tag: "GMS & Divers",
    desc: "Relance chauffeurs, factures non retournées et onglet Ticket Resto.",
    tagClass: "border-purple-200 bg-purple-50 text-purple-800 dark:border-purple-500/30 dark:bg-purple-500/15 dark:text-purple-300",
    gold: false,
  },
  {
    num: "04",
    name: "Réclamations",
    tag: "Module indépendant",
    desc: "2 pièces obligatoires, codes CA / DP / M / RT / RV et suivi avoirs.",
    tagClass: "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300",
    gold: false,
  },
  {
    num: "05",
    name: "Traitement",
    tag: "GMS uniquement",
    desc: "Audit ligne à ligne vs BRV, détection d'écarts et Facture Consolidée.",
    tagClass: "border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300",
    gold: false,
  },
  {
    num: "06",
    name: "Préparation Règlement",
    tag: "GMS uniquement",
    desc: "Relevé Général PDF, compte à rebours 15 jours et collecte Traite / Chèque.",
    tagClass: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300",
    gold: false,
  },
  {
    num: "07",
    name: "Imputation Sage X3",
    tag: "GMS / Traites",
    desc: "Lettrage final avec Retenue à la Source (RS), avoirs et attestation.",
    tagClass: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300",
    gold: false,
  },
  {
    num: "08",
    name: "Controlling 360°",
    tag: "Tour de Contrôle",
    desc: "Supervision globale, approbation des dérogations, SLA et administration.",
    tagClass: "border-amber-300/70 bg-amber-400/15 text-amber-900 dark:border-amber-400/40 dark:bg-amber-500/20 dark:text-amber-200",
    gold: true,
  },
];

const CAPABILITIES = [
  {
    title: "Import Sage X3 14 Colonnes & Zéro Doublon",
    desc: "Clé primaire stricte NUM_FACTURE : chaque import quotidien met à jour les soldes modifiés sans jamais dupliquer une facture active, et exécute l'algorithme de routage à 5 priorités.",
    icon: FileSpreadsheet,
    accent: "border-t-[#0F265C] dark:border-t-blue-500",
    iconClass: "bg-[#0F265C]/10 text-[#0F265C] dark:bg-blue-500/15 dark:text-blue-300",
    meta: "Excel (.xlsx) · CSV UTF-8",
  },
  {
    title: "Poste de Caisse & Retenue à la Source (RS)",
    desc: "Encaissement rapide en 5 instruments (Espèces, Chèque, Traite, Ticket Resto, Virement), saisie distincte RS & Avoirs, case d'attestation reçue et calcul instantané du Net en TND à 3 décimales.",
    icon: Wallet,
    accent: "border-t-emerald-600 dark:border-t-emerald-500",
    iconClass: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    meta: "Format #,##0.000 TND",
  },
  {
    title: "Dérogations Commerciales Cross-Services",
    desc: "Déclenchables à toute étape avec motif, nom du responsable commercial, nouvelle échéance ou montant approuvé. Badge orange en attente puis déblocage des alertes SLA après visa Controlling.",
    icon: Scale,
    accent: "border-t-[#D4AF37] dark:border-t-amber-400",
    iconClass: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
    meta: "Visa Controlling obligatoire",
  },
  {
    title: "Exports PDF, Excel & Sauvegarde BDD",
    desc: "Relevés Généraux prêts à envoyer aux sièges GMS, Bordereaux de remise inter-services pour signature mutuelle, export global .xlsx mis à jour et sauvegarde JSON complète de la base.",
    icon: Printer,
    accent: "border-t-sky-600 dark:border-t-sky-400",
    iconClass: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
    meta: "PDF · XLSX · JSON Backup",
  },
];

export default function LandingPage({ session }: { session: LandingSession }) {
  const [heroTab, setHeroTab] = useState<HeroTabKey>("routing");
  const [workflow, setWorkflow] = useState<WorkflowKey>("GMS");
  const [selectedStepId, setSelectedStepId] = useState<string>(WORKFLOW_GMS[0].id);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 34,
    restDelta: 0.001,
  });

  const activeSteps = workflow === "GMS" ? WORKFLOW_GMS : WORKFLOW_MISC;
  const activeStep = activeSteps.find((s) => s.id === selectedStepId) ?? activeSteps[0];

  const handleWorkflowSwitch = (next: WorkflowKey) => {
    setWorkflow(next);
    setSelectedStepId(next === "GMS" ? WORKFLOW_GMS[0].id : WORKFLOW_MISC[0].id);
  };

  const primaryHref = session ? session.homeHref : "/login";
  const primaryLabel = session ? "Accéder à mon espace" : "Connexion Opérateur";

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F8FAFC] text-slate-950 dark:bg-[#090D16] dark:text-slate-50">
        {/* Sticky Institutional Navbar */}
        <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#090D16]/85">
          <div className="accent-bar" />
          <motion.div
            style={{ scaleX: smoothProgress, transformOrigin: "0% 50%" }}
            className="h-[2px] w-full bg-gradient-to-r from-blue-500 via-amber-400 to-emerald-400"
          />
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
            <Link href="/" className="flex items-center gap-3">
              <div className="grid size-9 place-items-center rounded-xl bg-gradient-to-b from-[#16347A] to-[#0B1C47] text-white shadow-sm ring-1 ring-amber-400/35">
                <Landmark className="size-4.5 stroke-[1.75]" />
              </div>
              <div className="leading-tight">
                <div className="text-[15px] font-bold tracking-tight text-slate-950 dark:text-white">
                  FactoTrack
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0F265C] dark:text-amber-300/90">
                  Sage X3 · Trésorerie
                </div>
              </div>
            </Link>

            <nav className="hidden items-center gap-7 text-[13px] font-medium text-slate-600 md:flex dark:text-slate-300">
              <a href="#circuits" className="transition-colors hover:text-[#0F265C] dark:hover:text-white">
                Circuits
              </a>
              <a href="#architecture" className="transition-colors hover:text-[#0F265C] dark:hover:text-white">
                Fonctionnalités
              </a>
              <a href="#departements" className="transition-colors hover:text-[#0F265C] dark:hover:text-white">
                8 Départements
              </a>
              <a href="#securite" className="transition-colors hover:text-[#0F265C] dark:hover:text-white">
                Gouvernance
              </a>
            </nav>

            <div className="flex items-center gap-2.5">
              <ThemeToggle />
              <Link
                href={primaryHref}
                className="btn-primary h-9 px-3.5 text-[12.5px] font-semibold whitespace-nowrap"
              >
                <span>{primaryLabel}</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </div>
        </header>

        {/* Hero Section — Sovereign Navy Institutional Showcase */}
        <section className="relative overflow-hidden bg-[#060B18] text-white">
          {/* Ambient radial glows */}
          <div
            className="pointer-events-none absolute -left-24 -top-28 size-[520px] rounded-full opacity-45 blur-[130px]"
            style={{ background: "radial-gradient(circle, #1E3A8A 0%, transparent 70%)" }}
          />
          <div
            className="pointer-events-none absolute right-[12%] top-[-10%] size-[420px] rounded-full blur-[120px]"
            style={{ background: "radial-gradient(circle, rgba(212, 175, 55, 0.14) 0%, transparent 70%)" }}
          />
          <div
            className="pointer-events-none absolute -bottom-32 right-0 size-[440px] rounded-full opacity-35 blur-[130px]"
            style={{ background: "radial-gradient(circle, #065F46 0%, transparent 70%)" }}
          />
          {/* Subtle micro dot-grid */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: "radial-gradient(rgba(148,163,184,0.20) 1px, transparent 1px)",
              backgroundSize: "26px 26px",
              maskImage: "radial-gradient(ellipse at center, black 35%, transparent 82%)",
              WebkitMaskImage: "radial-gradient(ellipse at center, black 35%, transparent 82%)",
            }}
          />

          <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:py-20">
            {/* Left Copy */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: EASE_INST }}
              className="space-y-6"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/25 bg-amber-400/10 px-3.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-amber-200">
                <span className="size-1.5 rounded-full bg-emerald-400" />
                Version 3 Définitive · Sync Sage X3 · Devise TND
              </div>

              <h1 className="text-3xl font-bold leading-[1.12] tracking-tight text-white sm:text-4xl xl:text-[46px]">
                Pilotez chaque facture Sage X3,{" "}
                <span className="bg-gradient-to-r from-blue-300 via-sky-200 to-amber-200 bg-clip-text text-transparent">
                  du retour chauffeur jusqu&apos;à l&apos;encaissement.
                </span>
              </h1>

              <p className="max-w-xl text-[15px] leading-relaxed text-slate-300">
                Plateforme d&apos;entreprise dédiée à la maîtrise du cycle de recouvrement :
                8 départements strictement isolés, routage intelligent 5 priorités, double
                circuit <strong className="font-semibold text-white">GMS &amp; Clients Divers</strong>,
                poste de caisse intégré et Tour de Contrôle 360°.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href={primaryHref}
                  className="group inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-3 text-sm font-semibold text-white shadow-[0_14px_30px_-10px_rgba(37,99,235,0.65)] transition-colors hover:bg-blue-500"
                >
                  <span>{session ? "Ouvrir mon espace" : "Ouvrir le Portail Opérateur"}</span>
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <a
                  href="#circuits"
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/15 bg-white/[0.05] px-5 py-3 text-sm font-medium text-slate-100 backdrop-blur-sm transition-colors hover:border-white/30 hover:bg-white/[0.1]"
                >
                  Découvrir les circuits
                  <ChevronRight className="size-4 text-amber-300" />
                </a>
              </div>

              {session && (
                <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200">
                  <CheckCircle2 className="size-3.5 text-emerald-400" />
                  Connecté en tant que <strong className="font-semibold">{session.fullName}</strong> ({session.departmentLabel})
                </div>
              )}

              {/* 4 Spec Metrics */}
              <div className="grid grid-cols-2 gap-4 border-t border-white/10 pt-6 sm:grid-cols-4">
                {[
                  { value: "14 Col.", label: "Import Sage X3" },
                  { value: "8 Services", label: "Isolation stricte" },
                  { value: "5 Priorités", label: "Routage auto" },
                  { value: "60 Jours", label: "Cycle SLA cible" },
                ].map((m) => (
                  <div key={m.label}>
                    <div className="font-mono text-lg font-bold tracking-tight text-white num">
                      {m.value}
                    </div>
                    <div className="text-[11px] text-slate-400">{m.label}</div>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Right Interactive Live Cockpit Stage */}
            <motion.div
              initial={{ opacity: 0, y: 22, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.12, ease: EASE_INST }}
              className="relative"
            >
              <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#0B1326]/90 shadow-[0_32px_90px_-24px_rgba(0,0,0,0.8)] backdrop-blur-xl">
                <div className="accent-bar" />

                {/* Cockpit Tab Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
                  <div className="flex items-center gap-1 rounded-lg bg-[#060B18]/80 p-1 ring-1 ring-white/10">
                    {HERO_TABS.map((tab) => {
                      const Icon = tab.icon;
                      const active = heroTab === tab.key;
                      return (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setHeroTab(tab.key)}
                          className={`relative flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                            active ? "text-white" : "text-slate-400 hover:text-slate-200"
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="heroTab"
                              transition={{ type: "spring", stiffness: 420, damping: 32 }}
                              className="absolute inset-0 rounded-md bg-gradient-to-r from-[#17357C] to-[#2563EB] shadow-sm"
                            />
                          )}
                          <Icon className="relative z-10 size-3.5" />
                          <span className="relative z-10 hidden sm:inline">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[10.5px] font-medium text-emerald-300">
                    <span className="size-1.5 rounded-full bg-emerald-400" />
                    Aperçu illustratif
                  </span>
                </div>

                {/* Cockpit Content */}
                <div className="min-h-[348px] p-4 sm:p-5">
                  <AnimatePresence mode="wait">
                    {heroTab === "routing" && (
                      <motion.div
                        key="routing"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.22, ease: EASE_INST }}
                        className="space-y-2.5"
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span className="font-semibold uppercase tracking-wider text-slate-300">
                            File d&apos;import · Algorithme 5 priorités
                          </span>
                          <span className="font-mono text-amber-200">NUM_FACTURE unique</span>
                        </div>

                        {ROUTING_SAMPLE.map((row, idx) => (
                          <motion.div
                            key={row.invoice}
                            initial={{ opacity: 0, x: -8 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: idx * 0.05, duration: 0.25 }}
                            className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#060B18]/70 px-3 py-2.5"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span
                                className={`grid size-7 shrink-0 place-items-center rounded-md border font-mono text-[10px] font-bold ${ROUTING_TONE_CLASSES[row.tone]}`}
                              >
                                {row.priority}
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-[11.5px] font-semibold text-white">
                                    {row.invoice}
                                  </span>
                                  <span className="truncate text-[11px] text-slate-300">
                                    {row.client}
                                  </span>
                                </div>
                                <div className="truncate text-[10.5px] text-slate-400">
                                  {row.reason}
                                </div>
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <div className="font-mono text-[11.5px] font-semibold text-white num">
                                {row.amount}
                              </div>
                              <div className="text-[10px] text-emerald-300">→ {row.target}</div>
                            </div>
                          </motion.div>
                        ))}
                      </motion.div>
                    )}

                    {heroTab === "caisse" && (
                      <motion.div
                        key="caisse"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.22, ease: EASE_INST }}
                        className="space-y-4"
                      >
                        <div className="flex items-center justify-between rounded-lg border border-white/10 bg-[#060B18]/80 px-3.5 py-2.5">
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-slate-400">
                              Facture sélectionnée
                            </div>
                            <div className="font-mono text-sm font-bold text-white">
                              FC2026-00461 · CLIENT DIVERS
                            </div>
                          </div>
                          <span className="rounded border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                            Direct Caisse
                          </span>
                        </div>

                        <div>
                          <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                            Instrument d&apos;encaissement
                          </div>
                          <div className="grid grid-cols-5 gap-1.5">
                            {CAISSE_INSTRUMENTS.map((ins) => {
                              const Icon = ins.icon;
                              return (
                                <div
                                  key={ins.label}
                                  className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-center text-[10px] font-medium ${
                                    ins.active
                                      ? "border-amber-300/60 bg-blue-600/35 text-white"
                                      : "border-white/10 bg-[#060B18]/60 text-slate-400"
                                  }`}
                                >
                                  <Icon className="size-3.5" />
                                  <span className="truncate">{ins.label}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 text-xs">
                          <div className="rounded-lg border border-white/10 bg-[#060B18]/70 px-3 py-2">
                            <div className="text-[10px] text-slate-400">Montant Brut TTC</div>
                            <div className="font-mono font-semibold text-white num">1 240,000 TND</div>
                          </div>
                          <div className="rounded-lg border border-white/10 bg-[#060B18]/70 px-3 py-2">
                            <div className="text-[10px] text-slate-400">Retenue Source (RS 1%)</div>
                            <div className="font-mono font-semibold text-amber-300 num">− 12,400 TND</div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3">
                          <div>
                            <div className="text-[10.5px] font-medium text-emerald-200">
                              Net à Encaisser (Attestation RS vérifiée)
                            </div>
                            <div className="font-mono text-xl font-bold text-emerald-300 num">
                              1 227,600 TND
                            </div>
                          </div>
                          <CheckCircle2 className="size-6 text-emerald-400" />
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span className="inline-flex items-center gap-1.5">
                            <Printer className="size-3.5 text-blue-300" />
                            Bordereau PDF prêt à signer
                          </span>
                          <span className="text-emerald-300">Sans Étape 7</span>
                        </div>
                      </motion.div>
                    )}

                    {heroTab === "controlling" && (
                      <motion.div
                        key="controlling"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.22, ease: EASE_INST }}
                        className="space-y-4"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                            Jauges de capacité (Base 100 / jour)
                          </span>
                          <span className="rounded border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                            Supervision 360°
                          </span>
                        </div>

                        <div className="space-y-3">
                          {CONTROLLING_GAUGES.map((g, idx) => (
                            <div key={g.label} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-slate-200">{g.label}</span>
                                <span className="font-mono text-[11px] text-slate-400 num">
                                  {g.load}
                                </span>
                              </div>
                              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${g.pct}%` }}
                                  transition={{ duration: 0.65, delay: idx * 0.08, ease: EASE_INST }}
                                  className={`h-full rounded-full ${g.color}`}
                                />
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 pt-1">
                          <div className="rounded-lg border border-amber-400/25 bg-amber-500/10 p-3">
                            <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-amber-200">
                              <Clock className="size-3.5" />
                              Dérogations
                            </div>
                            <div className="mt-1 font-mono text-sm font-bold text-white num">
                              Visa requis
                            </div>
                          </div>
                          <div className="rounded-lg border border-rose-400/25 bg-rose-500/10 p-3">
                            <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-rose-200">
                              <AlertTriangle className="size-3.5" />
                              Alertes SLA
                            </div>
                            <div className="mt-1 font-mono text-sm font-bold text-white num">
                              Imputation service
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Interactive Dual-Workflow Explorer */}
        <section id="circuits" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div className="max-w-2xl space-y-2">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#0F265C] dark:text-amber-300">
                <Layers className="size-3.5" />
                Double Circuit Métier
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
                Deux workflows étanches, pilotés par un seul moteur.
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Basculez entre le circuit documentaire Grand Compte (GMS) et le flux direct
                Clients Divers vers le Poste de Caisse. Cliquez sur une étape pour explorer ses contrôles.
              </p>
            </div>

            {/* Workflow Segmented Switch */}
            <div className="inline-flex shrink-0 self-start rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              {(
                [
                  { key: "GMS", label: "Circuit GMS (7 étapes)", icon: Building2 },
                  { key: "MISC", label: "Clients Divers (Direct Caisse)", icon: Truck },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = workflow === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => handleWorkflowSwitch(tab.key)}
                    className={`relative flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? "text-white"
                        : "text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="workflowTab"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-[#0F265C] dark:bg-blue-600"
                      />
                    )}
                    <Icon className="relative z-10 size-3.5" />
                    <span className="relative z-10 whitespace-nowrap">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Clickable Step Nodes */}
          <div className={`mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 ${workflow === "GMS" ? "xl:grid-cols-6" : "xl:grid-cols-4"}`}>
            {activeSteps.map((s) => {
              const selected = s.id === activeStep.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedStepId(s.id)}
                  className={`group relative flex cursor-pointer flex-col items-start overflow-hidden rounded-xl border p-4 text-left transition-all duration-150 ${
                    selected
                      ? "border-[#0F265C] bg-white shadow-md ring-1 ring-[#0F265C]/15 dark:border-blue-500 dark:bg-slate-900 dark:ring-blue-500/20"
                      : "border-slate-200 bg-white/80 hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-slate-700"
                  }`}
                >
                  <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${s.accent}`} />
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#0F265C] dark:text-blue-400">
                      {s.step}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {s.sla}
                    </span>
                  </div>
                  <div className="mt-2.5 text-[13px] font-bold leading-snug text-slate-950 dark:text-white">
                    {s.title}
                  </div>
                  <div className="mt-1 text-[11.5px] text-slate-500 dark:text-slate-400">
                    {s.subtitle}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Step Detail Panel */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeStep.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: EASE_INST }}
              className="card relative mt-4 overflow-hidden p-6 sm:p-7"
            >
              <div className="accent-bar absolute inset-x-0 top-0" />
              <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[#0F265C] px-2 py-0.5 font-mono text-[11px] font-bold text-white dark:bg-blue-600">
                      ÉTAPE {activeStep.step}
                    </span>
                    <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {activeStep.owner}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                      <Timer className="size-3" />
                      SLA : {activeStep.sla}
                    </span>
                  </div>
                  <h3 className="mt-3 text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                    {activeStep.title}
                  </h3>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {activeStep.subtitle}
                  </p>
                  <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-medium text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
                    <span className="font-bold">Sortie : </span>
                    {activeStep.output}
                  </div>
                </div>

                <div className="space-y-2.5 border-t border-slate-200 pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0 dark:border-slate-800">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Contrôles intégrés
                  </div>
                  {activeStep.controls.map((c) => (
                    <div key={c} className="flex items-start gap-2.5 text-[13px] text-slate-700 dark:text-slate-200">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span>{c}</span>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </section>

        {/* Executive Capability Bento Grid */}
        <section
          id="architecture"
          className="border-y border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-[#0B1120] lg:py-20"
        >
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="max-w-2xl space-y-2">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#0F265C] dark:text-amber-300">
                <Sparkles className="size-3.5" />
                Architecture Financière
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
                Conçu pour les exigences d&apos;une Direction Financière.
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Chaque règle de gestion du cahier des charges V3 est intégrée nativement dans le
                modèle PostgreSQL et la couche de sécurité serveur.
              </p>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-2">
              {CAPABILITIES.map((cap, idx) => {
                const Icon = cap.icon;
                return (
                  <motion.div
                    key={cap.title}
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{ duration: 0.45, delay: idx * 0.06, ease: EASE_INST }}
                    className={`card flex flex-col justify-between border-t-2 p-6 ${cap.accent}`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <div className={`grid size-10 place-items-center rounded-xl ${cap.iconClass}`}>
                          <Icon className="size-5" />
                        </div>
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {cap.meta}
                        </span>
                      </div>
                      <h3 className="mt-4 text-[17px] font-bold tracking-tight text-slate-950 dark:text-white">
                        {cap.title}
                      </h3>
                      <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-400">
                        {cap.desc}
                      </p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 8 Isolated Departments Grid */}
        <section id="departements" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#0F265C] dark:text-amber-300">
              <Users className="size-3.5" />
              Isolation par Service
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
              8 départements cloisonnés, un seul référentiel de vérité.
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Chaque opérateur accède uniquement à sa file de travail et à ses compteurs KPI.
              Seul le Controlling bénéficie de la vue globale 360°.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {DEPARTMENTS_GRID.map((dept, idx) => (
              <motion.div
                key={dept.num}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.4, delay: idx * 0.04, ease: EASE_INST }}
                className={`card relative overflow-hidden p-5 ${
                  dept.gold ? "border-amber-300/80 ring-1 ring-amber-400/20 dark:border-amber-400/50" : ""
                }`}
              >
                {dept.gold && <div className="accent-bar absolute inset-x-0 top-0" />}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#0F265C] dark:text-blue-400">
                    {dept.num}
                  </span>
                  <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${dept.tagClass}`}>
                    {dept.tag}
                  </span>
                </div>
                <h3 className="mt-3 text-[15px] font-bold text-slate-950 dark:text-white">
                  {dept.name}
                </h3>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {dept.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Governance Strip */}
        <section
          id="securite"
          className="border-t border-slate-200 bg-white py-14 dark:border-slate-800 dark:bg-[#0B1120]"
        >
          <div className="mx-auto grid max-w-7xl gap-6 px-5 sm:px-8 md:grid-cols-3">
            {[
              {
                icon: Lock,
                title: "Authentification dédiée",
                desc: "Mots de passe hachés (scrypt), sessions signées HMAC et cloisonnement strict par département.",
              },
              {
                icon: ShieldCheck,
                title: "Journal d'audit horodaté",
                desc: "Traçabilité intégrale de chaque action : import, transfert, validation, dérogation et encaissement.",
              },
              {
                icon: Database,
                title: "Architecture PostgreSQL",
                desc: "Données persistantes ACID, précision financière Decimal(14,3) et sauvegarde JSON en un clic.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-3.5">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#0F265C]/10 text-[#0F265C] dark:bg-blue-500/15 dark:text-blue-300">
                    <Icon className="size-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-950 dark:text-white">{item.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Final Sovereign Navy CTA Banner */}
        <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5, ease: EASE_INST }}
            className="relative overflow-hidden rounded-2xl bg-[#060B18] p-8 text-white shadow-2xl sm:p-12"
          >
            <div className="accent-bar absolute inset-x-0 top-0" />
            <div
              className="pointer-events-none absolute -right-24 -top-24 size-[360px] rounded-full blur-[110px]"
              style={{ background: "radial-gradient(circle, rgba(37,99,235,0.35) 0%, transparent 70%)" }}
            />
            <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
              <div className="max-w-xl space-y-2">
                <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-amber-200/90">
                  <Receipt className="size-3.5" />
                  Portail FactoTrack V3
                </span>
                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  Prêt à ouvrir votre poste de travail ?
                </h2>
                <p className="text-sm text-slate-300">
                  Connectez-vous avec les identifiants dédiés à votre département pour accéder
                  instantanément à votre file de traitement sécurisée.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href={primaryHref}
                  className="group inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#2563EB] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-950/50 transition-colors hover:bg-blue-500"
                >
                  <span>{primaryLabel}</span>
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            </div>
          </motion.div>
        </section>

        {/* Institutional Footer */}
        <footer className="border-t border-slate-200 bg-white py-6 dark:border-slate-800 dark:bg-[#090D16]">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 text-xs text-slate-500 sm:px-8 dark:text-slate-400">
            <div className="flex items-center gap-2.5">
              <div className="grid size-7 place-items-center rounded-lg bg-[#0F265C] text-white">
                <Landmark className="size-3.5" />
              </div>
              <span className="font-semibold text-slate-800 dark:text-slate-200">FactoTrack V3</span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span>Gestion &amp; Contrôle des Factures Sage X3</span>
            </div>
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1">
                <FileText className="size-3.5 text-[#0F265C] dark:text-blue-400" />
                Devise TND (3 déc.)
              </span>
              <Link href={primaryHref} className="font-semibold text-[#0F265C] hover:underline dark:text-blue-400">
                {primaryLabel}
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
