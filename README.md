# FactoTrack V3 Final — Gestion & Contrôle des Factures Sage X3

Next.js 15 (App Router, Server Actions) · PostgreSQL · Prisma · TanStack Table v8 · Recharts · Tailwind CSS 4

Architecture en **8 départements isolés**, **Double Workflow (GMS & Clients Divers)**, **Routage Intelligent 14 colonnes Sage X3**, **Dérogations Commerciales**, **Retenue à la Source (RS) / Avoirs**, **Pièces jointes directes**, **Bordereaux PDF** et **Tour de Contrôle 360° Controlling**.

## Comptes par département (Seed démo — mot de passe : `facto2026`)

| Étape | Département | Identifiant | Périmètre |
|---|---|---|---|
| 1 | Dispatch & Contrôle de Flux | `dispatch` | Import Sage X3 (14 col.), routage intelligent, dispatch en masse |
| 2 | Suivi Classement | `classement` | GMS uniquement · 2 cases Décharge & Réception (BRV), archivage |
| 3 | Recouvrement | `recouvrement` | GMS (écarts/non reçues), Clients Divers, onglet Ticket Resto, lien direct Caisse |
| 4 | Réclamations | `reclamation` | Codes X3 (`CA`, `DP`, `M`, `RT`, `RV`), 2 cases obligatoires, avoirs, clôture |
| 5 | Traitement | `traitement` | GMS · Audit ligne par ligne & montant (Facture vs BRV), Facture Consolidée |
| 6 | Préparation Règlement | `prepa` | GMS · Relevé Général PDF/Excel, compte à rebours 15j, collecte Traite/Chèque |
| 7 | Imputation Sage X3 | `imputation` | GMS · Lettrage Traite/Chèque, Brut / RS / Avoir / Net + Attestation RS → Soldée |
| 8 | Controlling (360°) | `controlling` | Supervision 360°, approbation Dérogations Commerciales, admin GMS/Users/Backup |

## Démarrage

```bash
npm install
npm run db:push
npm run db:seed
npm run dev
```

## Variables d'environnement

- `DATABASE_URL` : Chaîne de connexion PostgreSQL (local dans `.env`, cloud Neon/Supabase sur Vercel)
- `SESSION_SECRET` *(optionnel)* : Clé HMAC pour la signature des cookies de session

Devise : **TND à 3 décimales (`#,##0.000`)**. Modèle d'import 14 colonnes disponible dans `public/sample-sage-x3.csv`.
