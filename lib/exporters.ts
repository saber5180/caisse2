"use client";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { InvoiceDTO, StatementDTO } from "@/lib/data";
import { DEPARTMENTS, STATUSES, type DeptKey } from "@/lib/constants";
import { date, tnd } from "@/lib/format";

const deptLabel = (d: string) => (d === "CASHIER_DONE" ? "Caisse (Encaissée)" : DEPARTMENTS[d as DeptKey]?.short ?? d);
const statusLabel = (s: string) => STATUSES[s]?.label ?? s;

/** Export Updated Global Sheet (.xlsx) — Exact 14 Sage X3 columns + Live FactoTrack V3 columns */
export function exportUpdatedGlobalSheetXlsx(rows: InvoiceDTO[], filePrefix = "FactoTrack_Global_Sheet") {
  const data = rows.map((i) => ({
    NUM_FACTURE: i.number,
    DATE_FACTURE: i.date.slice(0, 10),
    CODE_CLIENT: i.clientCode,
    NOM_CLIENT: i.clientName,
    CODE_CHAUFFEUR: i.driverCode,
    NOM_CHAUFFEUR: i.driverName,
    MONTANT_TTC: Number(i.amount.toFixed(3)),
    MODE_REGLEMENT_PREVU: i.paymentMode,
    DATE_ECHEANCE: i.dueDate ? i.dueDate.slice(0, 10) : "",
    STATUT_RETOUR_PHYSIQUE: i.physicalReturnStatus,
    DECHARGE: i.dechargeChecked ? "OUI" : "NON",
    RECEPTION: i.receptionChecked ? "OUI" : "NON",
    RECLAMATION: i.claimCode ?? "",
    REMARQUE: i.remark,
    // Colonnes de suivi FactoTrack V3
    CIRCUIT: i.customerType === "GMS" ? "GMS" : "Client Divers",
    TICKET_RESTO: i.isTicketResto ? "OUI" : "NON",
    DEPARTEMENT_ACTUEL: deptLabel(i.department),
    STATUT_WORKFLOW: statusLabel(i.status),
    DEROGATION: i.waiverStatus === "NONE" ? "" : `${i.waiverStatus}${i.waiverManager ? ` (${i.waiverManager})` : ""}`,
    MONTANT_BRV: i.brvAmount != null ? Number(i.brvAmount.toFixed(3)) : "",
    RELEVE_CONSOLIDE: i.statementNumber ?? "",
    RETENUE_SOURCE_RS: Number(i.rsAmount.toFixed(3)),
    ATTESTATION_RS: i.rsCertificateReceived ? "OUI" : "NON",
    NUM_AVOIR: i.creditNoteNumber ?? "",
    MONTANT_AVOIR: Number(i.creditNoteAmount.toFixed(3)),
    NET_RECU_TND: i.netAmountReceived != null ? Number(i.netAmountReceived.toFixed(3)) : "",
    MODE_ENCAISSEMENT: i.paymentInstrument ?? "",
    REF_PAIEMENT: i.paymentReference ?? "",
    DATE_REGLEMENT: i.settledAt ? i.settledAt.slice(0, 10) : "",
  }));

  const ws = XLSX.utils.json_to_sheet(data);
  ws["!cols"] = Object.keys(data[0] ?? {}).map((k) => ({ wch: Math.max(15, k.length + 2) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Export_Sage_X3");
  XLSX.writeFile(wb, `${filePrefix}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

function pdfHeader(doc: jsPDF, title: string, subtitle: string) {
  // Corporate Blue #1E3A8A (30, 58, 138)
  doc.setFillColor(30, 58, 138);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 26, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(title, 14, 11);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(subtitle, 14, 19);
  doc.setTextColor(15, 23, 42);
}

export function exportInvoicesPdf(rows: InvoiceDTO[], title: string) {
  const doc = new jsPDF({ orientation: "landscape" });
  const total = rows.reduce((s, r) => s + r.amount, 0);
  pdfHeader(
    doc,
    `FactoTrack V3 — ${title}`,
    `Édité le ${new Date().toLocaleString("fr-FR")} · ${rows.length} factures · Total TTC : ${tnd(total)} TND`
  );
  autoTable(doc, {
    startY: 32,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [30, 58, 138] },
    head: [["N° Facture", "Date", "Client", "Circuit", "Chauffeur", "Montant TTC", "Département", "Statut", "Dérogation"]],
    body: rows.map((i) => [
      i.number,
      date(i.date),
      i.clientName,
      i.customerType === "GMS" ? "GMS" : i.isTicketResto ? "Divers (TR)" : "Divers",
      i.driverName || "—",
      tnd(i.amount),
      deptLabel(i.department),
      statusLabel(i.status),
      i.waiverStatus === "NONE" ? "—" : i.waiverStatus,
    ]),
    columnStyles: { 5: { halign: "right" } },
  });
  doc.save(`${title.replace(/\s+/g, "_")}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

/** Relevé Général (General Statement) — One-click PDF for GMS Payment Preparation */
export function exportGeneralStatementPdf(st: StatementDTO) {
  const doc = new jsPDF();
  pdfHeader(
    doc,
    `RELEVÉ GÉNÉRAL DE PAIEMENT — ${st.number}`,
    `Client : ${st.clientName} (${st.clientCode}) · Émis le ${date(st.dispatchedAt ?? st.createdAt)} · Échéance : ${date(st.dueDate)}`
  );
  autoTable(doc, {
    startY: 34,
    styles: { fontSize: 9 },
    headStyles: { fillColor: [30, 58, 138] },
    head: [["N° Facture", "Date", "Montant Brut (TND)", "Montant BRV", "RS / Avoir", "Net à Payer (TND)"]],
    body: st.invoices.map((i) => {
      const ded = i.rsAmount + i.creditNoteAmount;
      const net = i.netAmountReceived ?? Math.max(0, i.amount - ded);
      return [i.number, date(i.date), tnd(i.amount), i.brvAmount != null ? tnd(i.brvAmount) : "—", ded > 0 ? `-${tnd(ded)}` : "0,000", tnd(net)];
    }),
    foot: [["TOTAL GÉNÉRAL", `${st.count} factures`, tnd(st.totalGross), "", `-${tnd(st.totalRs + st.totalCreditNote)}`, `${tnd(st.totalNet)} TND`]],
    footStyles: { fillColor: [241, 245, 249], textColor: [30, 58, 138], fontStyle: "bold" },
    columnStyles: { 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" } },
  });

  const y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14;
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Merci de préparer le règlement (Traite / Chèque) sous 15 jours en rappelant la référence ${st.number}.`, 14, y);
  doc.text("Préparé par (Préparation Règlement) :", 14, y + 16);
  doc.text("Accusé de réception Siège Client (Cachet & Signature) :", 110, y + 16);
  doc.setDrawColor(203, 213, 225);
  doc.rect(14, y + 20, 80, 24);
  doc.rect(110, y + 20, 86, 24);
  doc.save(`Releve_General_${st.number}.pdf`);
}

export function exportGeneralStatementXlsx(st: StatementDTO) {
  const data = st.invoices.map((i) => ({
    NUM_FACTURE: i.number,
    DATE_FACTURE: i.date.slice(0, 10),
    MONTANT_BRUT_TND: Number(i.amount.toFixed(3)),
    MONTANT_BRV_TND: i.brvAmount != null ? Number(i.brvAmount.toFixed(3)) : "",
    RS_TND: Number(i.rsAmount.toFixed(3)),
    AVOIR_TND: Number(i.creditNoteAmount.toFixed(3)),
    NET_TND: Number((i.netAmountReceived ?? Math.max(0, i.amount - i.rsAmount - i.creditNoteAmount)).toFixed(3)),
  }));
  data.push({
    NUM_FACTURE: "TOTAL GENERAL",
    DATE_FACTURE: st.number,
    MONTANT_BRUT_TND: Number(st.totalGross.toFixed(3)),
    MONTANT_BRV_TND: "",
    RS_TND: Number(st.totalRs.toFixed(3)),
    AVOIR_TND: Number(st.totalCreditNote.toFixed(3)),
    NET_TND: Number(st.totalNet.toFixed(3)),
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), st.number);
  XLSX.writeFile(wb, `Releve_General_${st.number}.xlsx`);
}

/** Bordereau de Passation / Remise inter-départements (Handover Slip for mutual signature) */
export function exportHandoverSlipPdf(
  invoices: InvoiceDTO[],
  fromDepartment: string,
  toDepartment: string,
  operatorName: string
) {
  const doc = new jsPDF();
  const total = invoices.reduce((s, i) => s + i.amount, 0);
  const slipNo = `PASS-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${String(Math.floor(Math.random() * 900) + 100)}`;

  pdfHeader(
    doc,
    `BORDEREAU DE PASSATION INTER-DÉPARTEMENTS — ${slipNo}`,
    `De : ${fromDepartment}  →  Vers : ${toDepartment}  ·  Émis le ${new Date().toLocaleString("fr-FR")} par ${operatorName}`
  );

  autoTable(doc, {
    startY: 34,
    styles: { fontSize: 8.5 },
    headStyles: { fillColor: [30, 58, 138] },
    head: [["N° Facture", "Date", "Client", "Chauffeur", "Déch. / BRV", "Montant TTC (TND)", "Remarque / Code"]],
    body: invoices.map((i) => [
      i.number,
      date(i.date),
      i.clientName,
      i.driverName || "—",
      `${i.dechargeChecked ? "OUI" : "NON"} / ${i.receptionChecked ? "OUI" : "NON"}`,
      tnd(i.amount),
      i.claimCode ? `[${i.claimCode}] ${i.claimLabel}` : i.isTicketResto ? "Ticket Resto" : i.remark.slice(0, 32),
    ]),
    foot: [["TOTAL", `${invoices.length} dossier(s)`, "", "", "", `${tnd(total)} TND`, ""]],
    footStyles: { fillColor: [241, 245, 249], textColor: [30, 58, 138], fontStyle: "bold" },
    columnStyles: { 5: { halign: "right" } },
  });

  const y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14;
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text(`Remis par (${fromDepartment})`, 14, y);
  doc.text(`Reçu et vérifié par (${toDepartment})`, 112, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Nom : ${operatorName}`, 14, y + 6);
  doc.text("Nom & Signature :", 112, y + 6);
  doc.text("Date / Heure & Signature :", 14, y + 12);
  doc.text("Date / Heure & Cachet :", 112, y + 12);
  doc.setDrawColor(203, 213, 225);
  doc.rect(14, y + 15, 84, 28);
  doc.rect(112, y + 15, 84, 28);

  doc.save(`Bordereau_Passation_${slipNo}.pdf`);
}
