# FactoTrack — Gestion & Contrôle des Factures Sage X3

Next.js 15 (App Router, Server Actions) · PostgreSQL · Prisma · Tailwind CSS 4

Modules : **Clients Divers** (contrôle caisse, 7 colonnes), **GMS** (circuit 4 services + Dossiers Globaux), **Tour de Contrôle Controlling** (SLA, alertes rouges, saturation, audit, paramétrage).

## Démarrage

```bash
# 1. PostgreSQL (exemple Docker)
docker run -d --name pg -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgres:16

# 2. Configurer .env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/sage_factures?schema=public"

# 3. Installer, créer le schéma, données de démo
npm install
npm run db:push
npm run db:seed

# 4. Lancer
npm run dev   # http://localhost:3000
```

Connexion : saisir un nom et choisir un service (chaque profil est redirigé vers son tableau de bord).

## Règles métier implémentées

| Règle | Où |
|---|---|
| Import .xlsx/.xls/.csv, détection auto des colonnes | `app/actions.ts → importSage` |
| Séparation GMS / Divers par mode de paiement (paramétrable) | idem + `/controlling/settings` |
| Suppression des factures absentes du fichier (zéro historique) | idem |
| Anti-doublon & MAJ automatique des soldes partiels | idem |
| Double statut (étape + responsabilité), transfert avec Accepter / Refuser (motif obligatoire) | `moveInvoices`, `acceptInvoices`, `refuseInvoice` |
| Chrono SLA reste chez l'émetteur jusqu'à acceptation | `lib/sla.ts` + `slaStart` |
| Classement : Aucun doc → Recouvrement 3j · Décharge seule → Archive 5j · Décharge+BRV → Traitement | `InvoiceDrawer` |
| Traitement : saisie BRV, écart auto en TND, routage Prépa / Commercial / Recouvrement | `saveBrv` |
| Préparation : Dossier Global (N° de lot auto, 1 client), bordereau PDF/Excel, suivi 45j | `createLot`, `lib/exporters.ts` |
| Imputation : acceptation du lot, confirmation d'imputation → clôture au prochain import | `confirmImputation` |
| Alertes rouges imputées au service responsable, jauges de saturation, audit horodaté, bilan d'import | `/controlling` |

> ⚠️ Rappel : importer un fichier remplace l'état — toute facture absente du fichier est considérée payée et supprimée. Le fichier `public/sample-sage-x3.csv` ne contient que 6 lignes : l'importer sur la base de démo supprimera les autres factures.

Format monétaire : TND à 3 décimales (`1 250,000 TND`).
