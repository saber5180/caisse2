# FactoTrack V3 — Caisse & Trésorerie Design System (`MASTER.md`)

> Synthesized using the **`ui-ux-pro-max`** design intelligence skill (`ui-reasoning.csv` #10 Fintech Banking, #19 Data-Dense Dashboard, #20 B2B SaaS Enterprise; `colors.csv` #6–#8; `typography.csv` #31 Financial Trust + #9 Developer Mono; `stacks/shadcn.csv` #4–#10).

## 1. Visual Direction & Principles
- **Aesthetic:** Swiss Institutional Finance / Enterprise Caisse Register (high-density clarity, calm neutral surfaces, crisp hairline borders, zero generic gradients).
- **Primary Currency:** Tunisian Dinar (`TND`, strictly 3 decimal places `#,##0.000`).
- **Dual Mode:** First-class **Light Mode** (`#F8FAFC`) and **Dark Mode** (`#090D16`), verified for ≥ 4.5:1 contrast.

## 2. Typography Pairing
| Role | Font Family | CSS Variable | Usage |
|---|---|---|---|
| **UI & Headings** | `IBM Plex Sans` (400–700) | `--font-ibm-plex` | Titles, labels, navigation, status badges, prose |
| **Financial & Codes** | `JetBrains Mono` (400–700) | `--font-jetbrains-mono` | All `TND` amounts, `NUM_FACTURE`, client codes, references, tabular alignment |

## 3. Semantic Color Tokens
| Token | Light Mode | Dark Mode | Purpose |
|---|---|---|---|
| `--surface-canvas` | `#F8FAFC` | `#090D16` | Page background |
| `--surface-card` | `#FFFFFF` | `#0F172A` | Cards, panels, tables, sidebar |
| `--surface-subtle` | `#F1F5F9` | `#162033` | Table headers, elevated surfaces, scope boxes |
| `--border-hairline` | `#E2E8F0` | `#1E293B` | `1px` crisp structural borders |
| `--brand-primary` | `#0F265C` | `#3B82F6` | Sovereign Navy / Cobalt |
| `--brand-gold` | `#D4AF37` | `#F59E0B` | Champagne Gold crest rim, accents & waiver highlights |
| `--sidebar-sovereign` | `#060B18` | `#060B18` | Signature Sovereign Navy navigation rail (both modes) |
| `--cash-in` | `#059669` | `#10B981` | Collected cash, settled invoices, RS verified |
| `--status-warn` | `#D97706` | `#F59E0B` | Pending commercial waivers, approaching SLA |
| `--status-danger` | `#E11D48` | `#F43F5E` | Overdue SLA, missing documents, claims |

- **Signature Accent Bar (`.accent-bar`):** `2.5px` horizontal gradient `linear-gradient(to right, #0F265C, #2563EB, #D4AF37)` crowning the Auth Card, Sovereign Sidebar, Caisse Terminal, Invoice Drawer, and all Modals.

### Payment Instrument Palette (Caisse & Charts)
- **Espèces (`ESPECES`):** Emerald `#059669`
- **Chèque (`CHEQUE`):** Sovereign Navy `#0F265C` (dark: `#3B82F6`)
- **Traite (`TRAITE`):** Champagne Gold `#D4AF37` (dark: `#F59E0B`)
- **Ticket Resto (`TICKET_RESTO`):** Purple `#7C3AED`
- **Virement (`VIREMENT`):** Teal `#0D9488`

## 4. Caisse Template Layout (`app/(app)/caisse/page.tsx`)
1. **Header Bar:** Title, live `Caisse ouverte` indicator, direct Excel & PDF Journal export buttons.
2. **4 Executive Treasury KPIs:** Top `border-t-2` semantic accent, Lucide icon tile, `font-mono` 3-decimal TND figure, transaction count.
3. **Cash Flow Analytics Row (Recharts):**
   - Left (`1.4fr`): Clean BarChart of collections by payment instrument.
   - Right (`1fr`): Donut PieChart of treasury mix + exact tabular legend.
4. **Split Cash Register Workspace (`xl:grid-cols-[1fr_390px]`):**
   - Left: Switchable dense ledger (`À Encaisser`, `Ticket Resto`, `Journal Soldées`) with search, instrument filter, and one-click load into register.
   - Right: Sticky **Terminal d'Encaissement Rapide** with tactile 5-instrument selector grid, reference, RS & Credit Note inputs, attestation checkbox, live emerald Net à Encaisser readout, validation action, and PDF handover slip printing.

## 5. Anti-Patterns & Pre-Delivery Checklist
- [x] **No emoji icons** — Lucide SVG icons exclusively across all controls and badges.
- [x] **No layout-shifting hover scales** — color/border/opacity transitions (`150–200ms`) only.
- [x] **`cursor-pointer`** applied to every interactive card, row, and button.
- [x] **`prefers-reduced-motion: reduce`** respected globally in `globals.css`.
- [x] **Tabular numerals (`tabular-nums`)** + `JetBrains Mono` on all monetary figures and codes.
- [x] **Native dark mode** via `html.dark { color-scheme: dark; }` and theme-aware Recharts props.

