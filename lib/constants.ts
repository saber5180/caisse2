export type ServiceKey =
  | "CAISSE" | "CLASSEMENT" | "TRAITEMENT" | "PREPARATION" | "IMPUTATION"
  | "RECOUVREMENT" | "COMMERCIAL" | "CONTROLLING";

export const SERVICES: Record<ServiceKey, { label: string; short: string; home: string; desc: string }> = {
  CAISSE: { label: "Caisse", short: "Caisse", home: "/divers", desc: "Import Sage X3, contrôle retour chauffeurs, dispatch Divers" },
  CLASSEMENT: { label: "Service Classement", short: "Classement", home: "/gms", desc: "Contrôle documentaire GMS (Décharge / BRV)" },
  TRAITEMENT: { label: "Traitement de Facture", short: "Traitement", home: "/gms", desc: "Comparaison Facture vs BRV, calcul d'écart" },
  PREPARATION: { label: "Préparation Règlement", short: "Prépa", home: "/gms", desc: "Dossiers globaux (lots), bordereaux, suivi 45j" },
  IMPUTATION: { label: "Imputation Sage X3", short: "Imputation", home: "/gms", desc: "Lettrage des lots réglés dans Sage X3" },
  RECOUVREMENT: { label: "Recouvrement", short: "Recouvrement", home: "/gms", desc: "Documents manquants, BRV, refacturation chauffeurs" },
  COMMERCIAL: { label: "Commercial", short: "Commercial", home: "/gms", desc: "Avoirs, dérogations, remises & ristournes" },
  CONTROLLING: { label: "Controlling", short: "Controlling", home: "/controlling", desc: "Tour de contrôle 360°, SLA, alertes & paramétrage" },
};

export type StageDef = { label: string; module: "DIVERS" | "GMS"; service: ServiceKey; tone: string; hint?: string };

export const STAGES: Record<string, StageDef> = {
  // ---- Clients Divers
  SHEET1: { label: "Sheet1 · Nouvelles", module: "DIVERS", service: "CAISSE", tone: "sky" },
  ATTENTE: { label: "Tableau d'attente", module: "DIVERS", service: "CAISSE", tone: "slate", hint: "Vérification court terme" },
  ALERTE: { label: "Alerte", module: "DIVERS", service: "CAISSE", tone: "rose", hint: "Urgent / retard critique" },
  TICKET_RESTO: { label: "Ticket Resto", module: "DIVERS", service: "CAISSE", tone: "amber", hint: "Règlement par titres restaurant" },
  DEROGATION: { label: "Dérogation Commerciale", module: "DIVERS", service: "COMMERCIAL", tone: "violet", hint: "Délai exceptionnel commercial" },
  AVOIR: { label: "Avoir", module: "DIVERS", service: "COMMERCIAL", tone: "teal", hint: "Note de crédit / retour" },
  FAUTE_CHAUFFEUR: { label: "Faute Chauffeur", module: "DIVERS", service: "RECOUVREMENT", tone: "orange", hint: "Manquant, écart de caisse" },
  ANOMALIE: { label: "Anomalie", module: "DIVERS", service: "CAISSE", tone: "fuchsia", hint: "Erreur facturation / litige admin" },
  // ---- GMS
  CAISSE_GMS: { label: "Caisse GMS", module: "GMS", service: "CAISSE", tone: "sky" },
  CLASSEMENT: { label: "Classement", module: "GMS", service: "CLASSEMENT", tone: "indigo" },
  SANS_DOC: { label: "Sans document (3j)", module: "GMS", service: "RECOUVREMENT", tone: "rose" },
  ARCHIVE_DECHARGE: { label: "Archive Décharge (5j)", module: "GMS", service: "RECOUVREMENT", tone: "orange" },
  TRAITEMENT: { label: "Traitement", module: "GMS", service: "TRAITEMENT", tone: "violet" },
  ECART_COMMERCIAL: { label: "Écart · Commercial", module: "GMS", service: "COMMERCIAL", tone: "fuchsia" },
  ECART_RECOUVREMENT: { label: "Écart · Recouvrement", module: "GMS", service: "RECOUVREMENT", tone: "amber" },
  PREPARATION: { label: "Préparation Règlement", module: "GMS", service: "PREPARATION", tone: "teal" },
  LOT_ENVOYE: { label: "Attente siège (45j)", module: "GMS", service: "PREPARATION", tone: "cyan" },
  IMPUTATION: { label: "Imputation Sage X3", module: "GMS", service: "IMPUTATION", tone: "emerald" },
  IMPUTE: { label: "Imputée · clôture au prochain import", module: "GMS", service: "IMPUTATION", tone: "green" },
};

export const DIVERS_COLUMNS = ["ATTENTE", "ALERTE", "TICKET_RESTO", "DEROGATION", "AVOIR", "FAUTE_CHAUFFEUR", "ANOMALIE"];

/** Étapes à transfert automatique (sans accusé de réception), chrono redémarre. */
export const AUTO_STAGES = new Set(["SANS_DOC", "ARCHIVE_DECHARGE"]);

export const stagesOf = (module: "DIVERS" | "GMS") =>
  Object.entries(STAGES).filter(([, s]) => s.module === module).map(([k]) => k);

export const ACTION_LABELS: Record<string, string> = {
  IMPORT: "Import Sage X3",
  MOVE: "Déplacement",
  TRANSFER_REQUEST: "Transfert demandé",
  ACCEPT: "Réception acceptée",
  REFUSE: "Transfert refusé",
  AUTO_TRANSFER: "Transfert automatique",
  BALANCE_UPDATE: "Solde mis à jour (Sage X3)",
  BRV: "Montant BRV saisi",
  LOT: "Dossier global",
};
