export type DeptKey =
  | "DISPATCH"
  | "FILING"
  | "COLLECTION"
  | "CLAIMS"
  | "PROCESSING"
  | "PAYMENT_PREP"
  | "POSTING"
  | "CONTROLLING";

export const DEPARTMENTS: Record<
  DeptKey,
  { step: number; slug: string; label: string; short: string; scope: string; desc: string; home: string }
> = {
  DISPATCH: {
    step: 1,
    slug: "dispatch",
    label: "1. Dispatch & Contrôle de Flux",
    short: "Dispatch",
    scope: "Rattaché au Controlling · Point d'entrée unique",
    desc: "Import Excel Sage X3 (14 col.), routage intelligent automatique, dispatch manuel en masse",
    home: "/dept/dispatch",
  },
  FILING: {
    step: 2,
    slug: "filing",
    label: "2. Suivi Classement",
    short: "Classement",
    scope: "Circuit GMS uniquement · Parallèle au Recouvrement",
    desc: "Vérification physique GMS : cases obligatoires Décharge (cachet) & Réception (BRV), archivage dossiers incomplets",
    home: "/dept/filing",
  },
  COLLECTION: {
    step: 3,
    slug: "collection",
    label: "3. Recouvrement",
    short: "Recouvrement",
    scope: "GMS (écarts / non reçues) & Clients Divers + Ticket Resto",
    desc: "Suivi chauffeurs obligatoire, file Ticket Resto, régularisation GMS, lien direct Caisse pour Clients Divers",
    home: "/dept/collection",
  },
  CLAIMS: {
    step: 4,
    slug: "claims",
    label: "4. Réclamations",
    short: "Réclamations",
    scope: "Module Indépendant · GMS & Clients Divers",
    desc: "Codes X3 (CA, DP, M, RT, RV), contrôle 2 pièces (Fiche + Facture cachetée), avoirs & clôture d'anomalie",
    home: "/dept/claims",
  },
  PROCESSING: {
    step: 5,
    slug: "processing",
    label: "5. Traitement",
    short: "Traitement",
    scope: "Circuit GMS · Audit & Consolidation",
    desc: "Contrôle ligne par ligne et montant (Facture X3 vs BRV), alertes écarts, création Facture Consolidée",
    home: "/dept/processing",
  },
  PAYMENT_PREP: {
    step: 6,
    slug: "payment-prep",
    label: "6. Préparation Règlement",
    short: "Prépa Règlement",
    scope: "Circuit GMS · Relevé Général & Compte à rebours 15j",
    desc: "Compilation dossier + Relevé Général PDF/Excel, compte à rebours 15j (ou dérogation), collecte Traite / Chèque",
    home: "/dept/payment-prep",
  },
  POSTING: {
    step: 7,
    slug: "posting",
    label: "7. Imputation Sage X3",
    short: "Imputation X3",
    scope: "Circuit GMS · Traites / Chèques & Retenue à la Source (RS)",
    desc: "Lettrage GMS, saisie Brut / RS / Avoir / Net + attestation RS reçue → statut Payée / Soldée",
    home: "/dept/posting",
  },
  CONTROLLING: {
    step: 8,
    slug: "controlling",
    label: "8. Controlling (Tour de Contrôle)",
    short: "Controlling",
    scope: "Supervision Globale 360° · Tous départements",
    desc: "Vue 360° GMS + Clients Divers + Caisse, validation Dérogations Commerciales, alertes & administration",
    home: "/controlling",
  },
};

export const DEPT_ORDER: DeptKey[] = [
  "DISPATCH",
  "FILING",
  "COLLECTION",
  "CLAIMS",
  "PROCESSING",
  "PAYMENT_PREP",
  "POSTING",
  "CONTROLLING",
];

export const SLUG_TO_DEPT: Record<string, DeptKey> = {
  dispatch: "DISPATCH",
  filing: "FILING",
  collection: "COLLECTION",
  claims: "CLAIMS",
  processing: "PROCESSING",
  "payment-prep": "PAYMENT_PREP",
  posting: "POSTING",
};

export const STATUSES: Record<string, { label: string; tone: "blue" | "green" | "orange" | "red" | "purple" | "slate" }> = {
  IMPORTED: { label: "Importée · À dispatcher", tone: "blue" },
  FILING_CHECK: { label: "Contrôle Classement", tone: "blue" },
  ARCHIVED_HOLD: { label: "Archivée (Incomplet)", tone: "orange" },
  COLLECTION_FOLLOWUP: { label: "Suivi Recouvrement", tone: "orange" },
  CLAIM_OPEN: { label: "Réclamation ouverte", tone: "red" },
  PROCESSING_AUDIT: { label: "Audit Traitement", tone: "blue" },
  CONSOLIDATED: { label: "Facture Consolidée", tone: "purple" },
  PAYMENT_SENT: { label: "Relevé envoyé (15j)", tone: "purple" },
  POSTING_PENDING: { label: "À imputer Sage X3", tone: "orange" },
  PAID_SETTLED: { label: "Payée / Soldée", tone: "green" },
  TK_ARCHIVED: { label: "Archivée Ticket Resto", tone: "green" },
};

export const CLAIM_CODES: Record<string, { code: string; label: string; en: string }> = {
  CA: { code: "CA", label: "Confusion d'articles", en: "Item Confusion" },
  DP: { code: "DP", label: "Différence de prix", en: "Price Difference" },
  M: { code: "M", label: "Manque", en: "Shortage" },
  RT: { code: "RT", label: "Retour", en: "Return" },
  RV: { code: "RV", label: "Revente", en: "Resale" },
};

export const WAIVER_REASONS: Record<string, string> = {
  EXTENDED_TERM: "Délai de paiement prolongé",
  SPECIAL_DISCOUNT: "Remise / Ristourne spéciale accordée",
  NO_STAMP_AUTH: "Livraison autorisée sans cachet",
  OTHER_APPROVAL: "Autre accord direction",
};

export const WAIVER_ALLOWED_DEPTS = new Set<DeptKey>([
  "DISPATCH",
  "COLLECTION",
  "PROCESSING",
  "PAYMENT_PREP",
  "CONTROLLING",
]);

export const PAYMENT_INSTRUMENTS = [
  { value: "ESPECES", label: "Espèces" },
  { value: "CHEQUE", label: "Chèque" },
  { value: "TRAITE", label: "Traite (Effet)" },
  { value: "TICKET_RESTO", label: "Ticket Resto" },
  { value: "VIREMENT", label: "Virement" },
];

export const ATTACHMENT_CATEGORIES: Record<string, string> = {
  COPY: "Copie facture cachetée",
  BRV: "Bon de Réception (BRV)",
  CLAIM: "Fiche de réclamation",
  RS_CERT: "Attestation RS",
  WAIVER: "Accord dérogation",
  OTHER: "Autre justificatif",
};

export const ACTION_LABELS: Record<string, string> = {
  IMPORT_SAGE_X3: "Import Sage X3 (14 col.)",
  IMPORT_UPDATE: "Mise à jour Import X3",
  DISPATCH_MANUAL: "Dispatch manuel",
  FILING_CHECKBOX: "Vérification Décharge / Réception",
  FILING_ARCHIVE: "Archivage dossier incomplet",
  TRANSFER: "Transfert inter-département",
  DRIVER_FOLLOWUP: "Relance Chauffeur",
  CLAIM_UPDATE: "Mise à jour Réclamation",
  CLAIM_CLOSE: "Clôture d'anomalie",
  PROCESSING_AUDIT: "Audit Facture vs BRV",
  CONSOLIDATE: "Création Facture Consolidée",
  STATEMENT_DISPATCH: "Envoi Relevé Général (15j)",
  STATEMENT_ISSUE: "Incident signalé client",
  PAYMENT_COLLECTED: "Encaissement Traite / Chèque",
  POSTING_SAGE_X3: "Imputation Sage X3 (RS / Avoir)",
  CASHIER_SETTLE: "Encaissement direct Caisse",
  WAIVER_REQUEST: "Demande Dérogation Commerciale",
  WAIVER_APPROVE: "Dérogation Approuvée (Controlling)",
  WAIVER_REJECT: "Dérogation Refusée (Controlling)",
  ATTACHMENT_ADD: "Pièce jointe ajoutée",
  ATTACHMENT_DELETE: "Pièce jointe supprimée",
  REMARK_UPDATE: "Remarque / Note modifiée",
  FILING_BATCH_TRANSFER: "Transfert groupé vers Traitement",
  ARCHIVE_GMS_COPY: "Copie archivée (Archive GMS)",
  FILING_TO_COLLECTION: "Archivée & transférée → Recouvrement",
  TK_HANDOVER_ACCEPT: "Passation Ticket Resto acceptée",
  TK_UPDATE: "Calcul Ticket Resto mis à jour",
  TK_TRANSFER_NEXT: "Ticket Resto transféré (Écart négatif)",
  TK_ARCHIVE: "Ticket Resto archivé (Soldé 0,000)",
};

/** Détection insensible à la casse des mots-clés Ticket Resto (TR, MN, TK, TIKE RESTO, TICKET RESTO) */
export function detectTicketResto(remark: string): boolean {
  if (!remark) return false;
  return /(?:^|[\s\-_,;/()[\]])(TR|MN|TK)(?:$|[\s\-_,;/()[\]])|TIKE\s*RESTO|TICKET\s*RESTO/i.test(remark);
}
