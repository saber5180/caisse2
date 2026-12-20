import { PrismaClient, Prisma } from "@prisma/client";
const prisma = new PrismaClient();

const H = (d) => d * 24;
const rules = [
  ["CAISSE", "Caisse & Classement (entrée)", "SERVICE", H(2), 200],
  ["CLASSEMENT", "Service Classement", "SERVICE", H(2), 200],
  ["TRAITEMENT", "Service Traitement de Facture", "SERVICE", H(3), 300],
  ["PREPARATION", "Préparation de Règlement (envoi lot)", "SERVICE", H(5), 500],
  ["IMPUTATION", "Imputation Règlement Sage X3", "SERVICE", H(2), 200],
  ["RECOUVREMENT", "Recouvrement (écarts / fautes)", "SERVICE", H(3), 200],
  ["COMMERCIAL", "Commercial (avoirs / dérogations)", "SERVICE", H(3), 200],
  ["SANS_DOC", "Litige GMS : Sans document (Recouvrement)", "STAGE", H(3), 200],
  ["ARCHIVE_DECHARGE", "Litige GMS : Archive Décharge / BRV", "STAGE", H(5), 200],
  ["LOT_ENVOYE", "Attente Règlement Siège Client GMS", "STAGE", H(45), 4500],
];
const modes = [
  ["GMS", "Grande & Moyenne Surface", "GMS"],
  ["TRT", "Traite GMS", "GMS"],
  ["VIR30", "Virement 30j GMS", "GMS"],
  ["ESP", "Espèces", "DIVERS"],
  ["CHQ", "Chèque", "DIVERS"],
  ["TR", "Ticket Restaurant", "DIVERS"],
];

const gmsClients = ["Carrefour", "Monoprix", "Aziza", "Magasin Général", "Géant"];
const diversClients = ["Épicerie El Amal", "Café Central", "Superette Ennour", "Boulangerie Yasmine", "Hôtel Le Palace", "Resto Dar Jerba", "Kiosque Bab Saadoun"];
const drivers = ["Ali", "Sami", "Karim", "Mehdi", "Walid", "Anis", "Hatem"];
const pick = (a, i) => a[i % a.length];
const hoursAgo = (h) => new Date(Date.now() - h * 3.6e6);
const dec = (n) => new Prisma.Decimal(n.toFixed(3));

async function main() {
  for (const [key, label, kind, slaHours, capacity] of rules)
    await prisma.slaRule.upsert({ where: { key }, update: {}, create: { key, label, kind, slaHours, capacity } });
  for (const [code, label, module] of modes)
    await prisma.paymentMode.upsert({ where: { code }, update: {}, create: { code, label, module } });

  if ((await prisma.invoice.count()) > 0) { console.log("Invoices already present, skipping demo data."); return; }

  let seq = 227600;
  const mk = async (i, module, stage, responsible, opts = {}) => {
    const number = `FC2650P${seq++}`;
    const amount = module === "GMS" ? 1500 + ((i * 7919) % 12000) + (i % 7) * 0.25 : 120 + ((i * 3571) % 2400) + (i % 5) * 0.5;
    const ageH = opts.ageH ?? (i * 13) % 60;
    const client = module === "GMS" ? pick(gmsClients, i) : pick(diversClients, i);
    await prisma.invoice.create({
      data: {
        number, date: hoursAgo(ageH + 24 * (2 + (i % 6))), dueDate: hoursAgo(-24 * (30 - (i % 20))),
        clientCode: (module === "GMS" ? "GMS" : "CD") + String(100 + (i % 40)).padStart(4, "0"),
        clientName: client, driver: pick(drivers, i), paymentMode: module === "GMS" ? pick(["GMS", "TRT", "VIR30"], i) : pick(["ESP", "CHQ", "TR"], i),
        amount: dec(amount), balance: dec(opts.partial ? amount * 0.6 : amount), brvAmount: opts.brv != null ? dec(opts.brv === true ? amount : opts.brv) : null,
        module, stage, responsible, slaStart: hoursAgo(ageH), pendingService: opts.pending ?? null, pendingStage: opts.pendingStage ?? null,
        logs: { create: [{ action: "IMPORT", toService: "CAISSE", toStage: module === "GMS" ? "CAISSE_GMS" : "SHEET1", userName: "Démo", createdAt: hoursAgo(ageH + 30) }] },
      },
    });
    return number;
  };

  let i = 0;
  // Divers
  for (let k = 0; k < 14; k++) await mk(i++, "DIVERS", "SHEET1", "CAISSE", { ageH: k % 5 });
  const div = [["ATTENTE", "CAISSE"], ["ALERTE", "CAISSE"], ["TICKET_RESTO", "CAISSE"], ["DEROGATION", "COMMERCIAL"], ["AVOIR", "COMMERCIAL"], ["FAUTE_CHAUFFEUR", "RECOUVREMENT"], ["ANOMALIE", "CAISSE"]];
  for (const [s, r] of div) for (let k = 0; k < 4; k++) await mk(i++, "DIVERS", s, r, { partial: k === 1, ageH: [10, 30, 52, 70][k] });
  await mk(i++, "DIVERS", "ATTENTE", "CAISSE", { pending: "COMMERCIAL", pendingStage: "DEROGATION", ageH: 20 });
  // GMS
  for (let k = 0; k < 6; k++) await mk(i++, "GMS", "CAISSE_GMS", "CAISSE", { pending: "CLASSEMENT", pendingStage: "CLASSEMENT", ageH: k * 3 });
  for (let k = 0; k < 8; k++) await mk(i++, "GMS", "CLASSEMENT", "CLASSEMENT", { ageH: [5, 12, 20, 30, 40, 46, 55, 60][k] });
  for (let k = 0; k < 4; k++) await mk(i++, "GMS", "SANS_DOC", "RECOUVREMENT", { ageH: [10, 40, 66, 90][k] });
  for (let k = 0; k < 4; k++) await mk(i++, "GMS", "ARCHIVE_DECHARGE", "RECOUVREMENT", { ageH: [20, 60, 100, 130][k] });
  for (let k = 0; k < 7; k++) await mk(i++, "GMS", "TRAITEMENT", "TRAITEMENT", { ageH: [6, 18, 30, 50, 60, 70, 80][k] });
  await mk(i++, "GMS", "TRAITEMENT", "TRAITEMENT", { pending: "PREPARATION", pendingStage: "PREPARATION", brv: true, ageH: 10 });
  for (let k = 0; k < 3; k++) await mk(i++, "GMS", "ECART_COMMERCIAL", "COMMERCIAL", { brv: 900, ageH: [12, 50, 80][k] });
  for (let k = 0; k < 2; k++) await mk(i++, "GMS", "ECART_RECOUVREMENT", "RECOUVREMENT", { brv: 1200, ageH: [24, 90][k] });
  for (let k = 0; k < 12; k++) await mk(k * 5, "GMS", "PREPARATION", "PREPARATION", { brv: true, ageH: (k * 11) % 130 });
  console.log("Seed done.");
}

main().finally(() => prisma.$disconnect());
