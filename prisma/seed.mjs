import crypto from "crypto";
import { PrismaClient, Prisma } from "@prisma/client";

const prisma = new PrismaClient();
const dec = (n) => new Prisma.Decimal(Number(n).toFixed(3));
const daysAgo = (d) => new Date(Date.now() - d * 864e5);
const daysFromNow = (d) => new Date(Date.now() + d * 864e5);

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

const USERS = [
  ["dispatch", "Amine Mansour", "DISPATCH"],
  ["classement", "Sonia Ben Youssef", "FILING"],
  ["recouvrement", "Karim Jebali", "COLLECTION"],
  ["reclamation", "Nadia Khelifi", "CLAIMS"],
  ["traitement", "Youssef Bouazizi", "PROCESSING"],
  ["prepa", "Meriem Trabelsi", "PAYMENT_PREP"],
  ["imputation", "Hichem Ben Salah", "POSTING"],
  ["controlling", "Saber Ben Slama", "CONTROLLING"],
];

const GMS_CUSTOMERS = [
  ["CL01045", "MAGASIN GENERAL", 15],
  ["CL01088", "AZIZA DISTRIBUTION", 15],
  ["CL01102", "MONOPRIX TUNISIE", 15],
  ["CL01020", "CARREFOUR TUNISIE", 15],
  ["CL01055", "GEANT TUNIS CITY", 15],
];

const SLA_RULES = [
  ["DISPATCH", "1. Dispatch & Contrôle de Flux", 1, 200],
  ["FILING", "2. Suivi Classement (GMS)", 2, 200],
  ["COLLECTION", "3. Recouvrement (GMS & Divers)", 3, 250],
  ["CLAIMS", "4. Réclamations (CA/DP/M/RT/RV)", 5, 150],
  ["PROCESSING", "5. Traitement & Audit BRV (GMS)", 3, 300],
  ["PAYMENT_PREP", "6. Préparation Règlement (15j)", 15, 500],
  ["POSTING", "7. Imputation Sage X3 (Traite/Chèque)", 2, 200],
];

async function main() {
  for (const [username, fullName, department] of USERS) {
    await prisma.user.upsert({
      where: { username },
      update: { fullName, department },
      create: { username, fullName, department, passwordHash: hashPassword("facto2026") },
    });
  }

  for (const [code, name, termDays] of GMS_CUSTOMERS) {
    await prisma.gmsCustomer.upsert({
      where: { code },
      update: { name, termDays },
      create: { code, name, termDays },
    });
  }

  for (const [key, label, slaDays, capacity] of SLA_RULES) {
    await prisma.slaRule.upsert({
      where: { key },
      update: { label, slaDays, capacity },
      create: { key, label, slaDays, capacity },
    });
  }

  if ((await prisma.invoice.count()) > 0) {
    console.log("V3 demo invoices already exist, skipping.");
    return;
  }

  // Consolidated Statements for Step 6 & Step 7
  const stDispatched = await prisma.consolidatedStatement.create({
    data: {
      number: "CONS-2026-0001",
      clientCode: "CL01020",
      clientName: "CARREFOUR TUNISIE",
      status: "DISPATCHED",
      createdBy: "Meriem Trabelsi",
      dispatchedAt: daysAgo(11),
      dueDate: daysFromNow(4),
      paymentMode: "TRAITE",
    },
  });

  const stCollected = await prisma.consolidatedStatement.create({
    data: {
      number: "CONS-2026-0002",
      clientCode: "CL01045",
      clientName: "MAGASIN GENERAL",
      status: "PAYMENT_COLLECTED",
      createdBy: "Meriem Trabelsi",
      dispatchedAt: daysAgo(18),
      dueDate: daysAgo(3),
      collectedAt: daysAgo(1),
      paymentMode: "TRAITE",
      paymentRef: "TRT-MG-88412",
    },
  });

  const invoices = [
    // --- 6 exact examples from Export_Sage_X3 workbook ---
    {
      number: "FC2026-00458", date: daysAgo(1), dueDate: daysFromNow(59), clientCode: "CL01045", clientName: "MAGASIN GENERAL",
      driverCode: "CH-12", driverName: "Mohamed Ben Ali", amount: dec(5057.500), paymentMode: "TRAITE",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: true, remark: "Dossier GMS complet -> Suivi Classement",
      customerType: "GMS", department: "FILING", status: "FILING_CHECK", deptEnteredAt: daysAgo(1),
    },
    {
      number: "FC2026-00459", date: daysAgo(3), dueDate: daysFromNow(57), clientCode: "CL01088", clientName: "AZIZA DISTRIBUTION",
      driverCode: "CH-05", driverName: "Sami Trabelsi", amount: dec(3120.850), paymentMode: "TRAITE",
      physicalReturnStatus: "RECU", dechargeChecked: false, receptionChecked: true, remark: "Cachet décharge manquant -> Bascule Recouvrement",
      customerType: "GMS", department: "FILING", status: "ARCHIVED_HOLD", deptEnteredAt: daysAgo(3),
    },
    {
      number: "FC2026-00460", date: daysAgo(4), dueDate: daysFromNow(56), clientCode: "CL01102", clientName: "MONOPRIX TUNISIE",
      driverCode: "CH-08", driverName: "Karim Gharbi", amount: dec(8450.000), paymentMode: "VIREMENT",
      physicalReturnStatus: "NON_RECU", dechargeChecked: false, receptionChecked: false, remark: "Facture non revenue du chauffeur -> Recouvrement",
      customerType: "GMS", driverAlert: true, department: "COLLECTION", status: "COLLECTION_FOLLOWUP", deptEnteredAt: daysAgo(4),
      driverFollowUpNote: "Chauffeur contacté, dépôt promis demain matin.",
    },
    {
      number: "FC2026-00461", date: daysAgo(2), dueDate: daysFromNow(28), clientCode: "CL02310", clientName: "STE ALIMENTATION DU SUD",
      driverCode: "CH-12", driverName: "Mohamed Ben Ali", amount: dec(1420.300), paymentMode: "CHEQUE",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: true, remark: "Client Divers -> Suivi Service Recouvrement",
      customerType: "MISC", department: "COLLECTION", status: "COLLECTION_FOLLOWUP", deptEnteredAt: daysAgo(2),
    },
    {
      number: "FC2026-00462", date: daysAgo(2), dueDate: daysFromNow(58), clientCode: "CL01045", clientName: "MAGASIN GENERAL",
      driverCode: "CH-05", driverName: "Sami Trabelsi", amount: dec(2890.000), paymentMode: "TRAITE",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: true, remark: "Manque 2 cartons sur BL -> Service Réclamation",
      customerType: "GMS", claimCode: "M", claimLabel: "Manque", claimFormReceived: true, signedInvoiceCopyReceived: false,
      department: "CLAIMS", status: "CLAIM_OPEN", deptEnteredAt: daysAgo(2),
    },
    {
      number: "FC2026-00463", date: daysAgo(1), dueDate: daysFromNow(0), clientCode: "CL02450", clientName: "CAFE RESTAURANT LE PALAIS",
      driverCode: "CH-08", driverName: "Karim Gharbi", amount: dec(650.000), paymentMode: "ESPECES",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: true, remark: "TR - Paiement Ticket Resto -> Suivi Ticket Resto",
      customerType: "MISC", isTicketResto: true, department: "FILING", status: "FILING_CHECK", deptEnteredAt: daysAgo(1),
      tkHandoverStatus: "PENDING", tkReliquat: dec(650.000), tkDiscountRate: new Prisma.Decimal("12.00"),
    },

    // --- Dispatch queue ---
    {
      number: "FC2026-00464", date: daysAgo(0), dueDate: daysFromNow(45), clientCode: "CL01055", clientName: "GEANT TUNIS CITY",
      driverCode: "CH-14", driverName: "Walid Ayari", amount: dec(6240.000), paymentMode: "TRAITE",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: true, remark: "Import du jour à contrôler",
      customerType: "GMS", department: "DISPATCH", status: "IMPORTED", deptEnteredAt: daysAgo(0),
    },
    {
      number: "FC2026-00465", date: daysAgo(0), dueDate: daysFromNow(30), clientCode: "CL02901", clientName: "HOTEL LE DIPLOMATE",
      driverCode: "CH-03", driverName: "Anis Mejri", amount: dec(1890.450), paymentMode: "CHEQUE",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: true, remark: "Nouveau client divers",
      customerType: "MISC", department: "DISPATCH", status: "IMPORTED", deptEnteredAt: daysAgo(0),
    },

    // --- Filing Follow-up (GMS) ---
    {
      number: "FC2026-00466", date: daysAgo(1), dueDate: daysFromNow(55), clientCode: "CL01020", clientName: "CARREFOUR TUNISIE",
      driverCode: "CH-12", driverName: "Mohamed Ben Ali", amount: dec(9120.750), paymentMode: "TRAITE",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: true, remark: "Copies conformes",
      customerType: "GMS", department: "FILING", status: "FILING_CHECK", deptEnteredAt: daysAgo(1),
    },
    {
      number: "FC2026-00467", date: daysAgo(3), dueDate: daysFromNow(52), clientCode: "CL01102", clientName: "MONOPRIX TUNISIE",
      driverCode: "CH-05", driverName: "Sami Trabelsi", amount: dec(4380.200), paymentMode: "VIREMENT",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: false, remark: "BRV manquant au retour",
      customerType: "GMS", department: "FILING", status: "FILING_CHECK", deptEnteredAt: daysAgo(3),
    },

    // --- Collection: Misc + Ticket Resto + Waiver Pending + Waiver Approved ---
    {
      number: "FC2026-00468", date: daysAgo(5), dueDate: daysAgo(1), clientCode: "CL02512", clientName: "SUPERETTE ENNOUR",
      driverCode: "CH-08", driverName: "Karim Gharbi", amount: dec(2150.000), paymentMode: "CHEQUE",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: true, remark: "Demande report d'échéance 15j",
      customerType: "MISC", department: "COLLECTION", status: "COLLECTION_FOLLOWUP", deptEnteredAt: daysAgo(5),
      waiverStatus: "PENDING", waiverReason: "EXTENDED_TERM", waiverManager: "M. Tarek Bouslama (Dir. Com.)",
      waiverDueDate: daysFromNow(14), waiverAmount: dec(2150.000), waiverNote: "Client fidèle, chèque remis au 05/01.",
      waiverRequestedBy: "Karim Jebali",
    },
    {
      number: "FC2026-00469", date: daysAgo(8), dueDate: daysAgo(2), clientCode: "CL02640", clientName: "RESTAURANT DAR EL JELD",
      driverCode: "CH-03", driverName: "Anis Mejri", amount: dec(3420.500), paymentMode: "TRAITE",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: true, remark: "Dérogation validée",
      customerType: "MISC", department: "COLLECTION", status: "COLLECTION_FOLLOWUP", deptEnteredAt: daysAgo(8),
      waiverStatus: "APPROVED", waiverReason: "EXTENDED_TERM", waiverManager: "M. Tarek Bouslama (Dir. Com.)",
      waiverDueDate: daysFromNow(12), waiverAmount: dec(3420.500), waiverNote: "Accord commercial validé Controlling.",
      waiverRequestedBy: "Karim Jebali", waiverApprovedBy: "Saber Ben Slama", waiverApprovedAt: daysAgo(2),
    },
    {
      number: "FC2026-00470", date: daysAgo(2), dueDate: daysFromNow(5), clientCode: "CL02777", clientName: "PATISSERIE YASMINE",
      driverCode: "CH-14", driverName: "Walid Ayari", amount: dec(895.000), paymentMode: "ESPECES",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: true, remark: "TICKET RESTO - Lot 45 tickets",
      customerType: "MISC", isTicketResto: true, department: "FILING", status: "FILING_CHECK", deptEnteredAt: daysAgo(2),
      tkHandoverStatus: "PENDING", tkReliquat: dec(895.000), tkDiscountRate: new Prisma.Decimal("12.00"),
    },

    // --- Claims (CA, DP, RT) ---
    {
      number: "FC2026-00471", date: daysAgo(6), dueDate: daysFromNow(40), clientCode: "CL01088", clientName: "AZIZA DISTRIBUTION",
      driverCode: "CH-05", driverName: "Sami Trabelsi", amount: dec(4710.000), paymentMode: "TRAITE",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: true, remark: "Écart tarifaire promo décembre",
      customerType: "GMS", claimCode: "DP", claimLabel: "Différence de prix", claimFormReceived: true, signedInvoiceCopyReceived: true,
      creditNoteNumber: "AV2026-0112", creditNoteAmount: dec(210.000),
      department: "CLAIMS", status: "CLAIM_OPEN", deptEnteredAt: daysAgo(6),
    },
    {
      number: "FC2026-00472", date: daysAgo(3), dueDate: daysFromNow(20), clientCode: "CL02810", clientName: "EPICERIE EL AMAL",
      driverCode: "CH-12", driverName: "Mohamed Ben Ali", amount: dec(780.250), paymentMode: "ESPECES",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: true, remark: "Retour marchandise endommagée",
      customerType: "MISC", claimCode: "RT", claimLabel: "Retour", claimFormReceived: true, signedInvoiceCopyReceived: true,
      department: "CLAIMS", status: "CLAIM_OPEN", deptEnteredAt: daysAgo(3),
    },

    // --- Processing (Step 5 — GMS Audit BRV & Consolidation) ---
    {
      number: "FC2026-00473", date: daysAgo(3), dueDate: daysFromNow(48), clientCode: "CL01088", clientName: "AZIZA DISTRIBUTION",
      driverCode: "CH-05", driverName: "Sami Trabelsi", amount: dec(6850.000), paymentMode: "TRAITE",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: true, remark: "Dossier complet prêt pour audit",
      customerType: "GMS", brvAmount: dec(6850.000), lineAuditDone: true,
      department: "PROCESSING", status: "PROCESSING_AUDIT", deptEnteredAt: daysAgo(2),
    },
    {
      number: "FC2026-00474", date: daysAgo(3), dueDate: daysFromNow(48), clientCode: "CL01088", clientName: "AZIZA DISTRIBUTION",
      driverCode: "CH-14", driverName: "Walid Ayari", amount: dec(4125.500), paymentMode: "TRAITE",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: true, remark: "2ème facture Aziza à consolider",
      customerType: "GMS", brvAmount: dec(4125.500), lineAuditDone: true,
      department: "PROCESSING", status: "PROCESSING_AUDIT", deptEnteredAt: daysAgo(2),
    },
    {
      number: "FC2026-00475", date: daysAgo(5), dueDate: daysFromNow(42), clientCode: "CL01055", clientName: "GEANT TUNIS CITY",
      driverCode: "CH-12", driverName: "Mohamed Ben Ali", amount: dec(11400.000), paymentMode: "TRAITE",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: true, remark: "Audit BRV à faire (remise 2% à valider)",
      customerType: "GMS", waiverStatus: "PENDING", waiverReason: "SPECIAL_DISCOUNT", waiverManager: "Mme Leila Gharbi",
      waiverAmount: dec(11172.000), waiverNote: "Remise commerciale exceptionnelle 2% fin d'année.", waiverRequestedBy: "Youssef Bouazizi",
      department: "PROCESSING", status: "PROCESSING_AUDIT", deptEnteredAt: daysAgo(4),
    },

    // --- Payment Preparation (Step 6 — 15-day countdown on Consolidated Statement) ---
    {
      number: "FC2026-00476", date: daysAgo(14), dueDate: daysFromNow(30), clientCode: "CL01020", clientName: "CARREFOUR TUNISIE",
      driverCode: "CH-08", driverName: "Karim Gharbi", amount: dec(12450.000), paymentMode: "TRAITE",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: true, remark: "Relevé général envoyé au siège",
      customerType: "GMS", brvAmount: dec(12450.000), lineAuditDone: true,
      statementId: stDispatched.id, countdownStart: daysAgo(11), countdownDays: 15,
      department: "PAYMENT_PREP", status: "PAYMENT_SENT", deptEnteredAt: daysAgo(11),
    },
    {
      number: "FC2026-00477", date: daysAgo(14), dueDate: daysFromNow(30), clientCode: "CL01020", clientName: "CARREFOUR TUNISIE",
      driverCode: "CH-12", driverName: "Mohamed Ben Ali", amount: dec(7820.300), paymentMode: "TRAITE",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: true, remark: "Relevé général envoyé au siège",
      customerType: "GMS", brvAmount: dec(7820.300), lineAuditDone: true,
      statementId: stDispatched.id, countdownStart: daysAgo(11), countdownDays: 15,
      department: "PAYMENT_PREP", status: "PAYMENT_SENT", deptEnteredAt: daysAgo(11),
    },

    // --- Sage X3 Posting (Step 7 — GMS Traite collected, RS & Credit Note input) ---
    {
      number: "FC2026-00478", date: daysAgo(22), dueDate: daysFromNow(10), clientCode: "CL01045", clientName: "MAGASIN GENERAL",
      driverCode: "CH-05", driverName: "Sami Trabelsi", amount: dec(15600.000), paymentMode: "TRAITE",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: true, remark: "Traite TRT-MG-88412 reçue",
      customerType: "GMS", brvAmount: dec(15600.000), lineAuditDone: true,
      statementId: stCollected.id, rsAmount: dec(156.000), rsCertificateReceived: true, creditNoteAmount: dec(0),
      netAmountReceived: dec(15444.000), paymentInstrument: "TRAITE", paymentReference: "TRT-MG-88412",
      department: "POSTING", status: "POSTING_PENDING", deptEnteredAt: daysAgo(1),
    },
    {
      number: "FC2026-00479", date: daysAgo(21), dueDate: daysFromNow(11), clientCode: "CL01045", clientName: "MAGASIN GENERAL",
      driverCode: "CH-12", driverName: "Mohamed Ben Ali", amount: dec(8320.000), paymentMode: "TRAITE",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: true, remark: "Traite TRT-MG-88412 reçue",
      customerType: "GMS", brvAmount: dec(8320.000), lineAuditDone: true,
      statementId: stCollected.id, rsAmount: dec(83.200), rsCertificateReceived: false, creditNoteNumber: "AV2026-0098", creditNoteAmount: dec(120.000),
      netAmountReceived: dec(8116.800), paymentInstrument: "TRAITE", paymentReference: "TRT-MG-88412",
      department: "POSTING", status: "POSTING_PENDING", deptEnteredAt: daysAgo(3),
    },

    // --- Already Paid / Settled (Preserved in Global Sheet!) ---
    {
      number: "FC2026-00450", date: daysAgo(12), dueDate: daysAgo(2), clientCode: "CL02111", clientName: "CAFE CENTRAL TUNIS",
      driverCode: "CH-03", driverName: "Anis Mejri", amount: dec(940.000), paymentMode: "ESPECES",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: true, remark: "Encaissement direct caisse (sans étape 7)",
      customerType: "MISC", netAmountReceived: dec(940.000), paymentInstrument: "ESPECES", paymentReference: "CAISSE-2026-411",
      settledBy: "CASHIER", settledAt: daysAgo(1),
      department: "CASHIER_DONE", status: "PAID_SETTLED", deptEnteredAt: daysAgo(1),
    },
    {
      number: "FC2026-00451", date: daysAgo(30), dueDate: daysAgo(1), clientCode: "CL01102", clientName: "MONOPRIX TUNISIE",
      driverCode: "CH-08", driverName: "Karim Gharbi", amount: dec(9500.000), paymentMode: "VIREMENT",
      physicalReturnStatus: "RECU", dechargeChecked: true, receptionChecked: true, remark: "Imputée Sage X3 avec RS 1%",
      customerType: "GMS", brvAmount: dec(9500.000), lineAuditDone: true,
      rsAmount: dec(95.000), rsCertificateReceived: true, netAmountReceived: dec(9405.000),
      paymentInstrument: "VIREMENT", paymentReference: "VIR-MPX-9921",
      settledBy: "POSTING", settledAt: daysAgo(2),
      department: "POSTING", status: "PAID_SETTLED", deptEnteredAt: daysAgo(2),
    },
  ];

  for (const data of invoices) {
    await prisma.invoice.create({
      data: {
        ...data,
        logs: {
          create: [
            {
              action: "IMPORT_SAGE_X3",
              toDept: data.department,
              toStatus: data.status,
              details: `Import initial · Routage intelligent (${data.customerType}${data.claimCode ? ` / Réclamation ${data.claimCode}` : ""}${data.isTicketResto ? " / Ticket Resto" : ""})`,
              userName: "Amine Mansour",
              userDept: "DISPATCH",
              createdAt: data.date,
            },
          ],
        },
      },
    });
  }

  await prisma.importReport.create({
    data: {
      fileName: "Export_Sage_X3_2026-12-21.xlsx",
      userName: "Amine Mansour",
      totalRows: 6,
      created: 6,
      updated: 0,
      routedClaims: 1,
      routedTicketResto: 1,
      routedNonRecu: 1,
      routedGms: 2,
      routedMisc: 1,
      errors: 0,
    },
  });

  console.log("FactoTrack V3 seed complete (8 users, 5 GMS customers, 24 invoices).");
}

main().finally(() => prisma.$disconnect());
