"use client";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { InvoiceDTO, LotDTO } from "@/lib/data";
import { STAGES, SERVICES, type ServiceKey } from "@/lib/constants";
import { date, tnd } from "@/lib/format";

const svc = (k: string | null) => (k ? SERVICES[k as ServiceKey]?.label ?? k : "");

export function exportInvoicesXlsx(rows: InvoiceDTO[], name: string) {
  const data = rows.map((i) => ({
    "N° Facture": i.number, Date: date(i.date), Échéance: date(i.dueDate), "Code client": i.clientCode, Client: i.clientName,
    Chauffeur: i.driver, "Mode paiement": i.paymentMode, "Montant TTC": i.amount, "Solde TND": i.balance,
    "Montant BRV": i.brvAmount ?? "", Étape: STAGES[i.stage]?.label, Responsable: svc(i.responsible),
    "En attente de": svc(i.pendingService), "SLA": i.sla.status === "late" ? "DÉPASSÉ" : i.sla.status === "warn" ? "Proche" : i.sla.status === "ok" ? "OK" : "—",
  }));
  const ws = XLSX.utils.json_to_sheet(data);
  ws["!cols"] = Object.keys(data[0] ?? {}).map(() => ({ wch: 18 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Factures");
  XLSX.writeFile(wb, `${name}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

function header(doc: jsPDF, title: string, sub: string) {
  doc.setFillColor(79, 70, 229);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 26, "F");
  doc.setTextColor(255); doc.setFontSize(15); doc.setFont("helvetica", "bold");
  doc.text(title, 14, 12);
  doc.setFontSize(9); doc.setFont("helvetica", "normal");
  doc.text(sub, 14, 19);
  doc.setTextColor(30);
}

export function exportInvoicesPdf(rows: InvoiceDTO[], name: string) {
  const doc = new jsPDF({ orientation: "landscape" });
  header(doc, `Liste des factures — ${name}`, `Généré le ${new Date().toLocaleString("fr-FR")} · ${rows.length} factures · Total ${tnd(rows.reduce((s, r) => s + r.balance, 0))} TND`);
  autoTable(doc, {
    startY: 32, styles: { fontSize: 8 }, headStyles: { fillColor: [30, 41, 59] },
    head: [["N° Facture", "Date", "Client", "Chauffeur", "Solde TND", "Étape", "Responsable", "SLA"]],
    body: rows.map((i) => [i.number, date(i.date), i.clientName, i.driver, tnd(i.balance), STAGES[i.stage]?.label ?? "", svc(i.responsible) + (i.pendingService ? ` → ${svc(i.pendingService)}` : ""), i.sla.status === "late" ? "DÉPASSÉ" : i.sla.status]),
    columnStyles: { 4: { halign: "right" } },
  });
  doc.save(`${name}-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportLotPdf(lot: LotDTO) {
  const doc = new jsPDF();
  header(doc, `Bordereau de Paiement — ${lot.number}`, `Client : ${lot.client} · Émis le ${date(lot.createdAt)}`);
  autoTable(doc, {
    startY: 34, headStyles: { fillColor: [30, 41, 59] }, styles: { fontSize: 9 },
    head: [["N° Facture", "Date", "N° BRV", "Montant BRV", "Montant TND"]],
    body: lot.invoices.map((i) => [i.number, date(i.date), `BRV-${i.number.slice(-6)}`, tnd(i.brvAmount), tnd(i.balance)]),
    foot: [["", "", "", "TOTAL GLOBAL À PAYER", `${tnd(lot.total)} TND`]],
    footStyles: { fillColor: [238, 242, 255], textColor: [55, 48, 163], fontStyle: "bold" },
    columnStyles: { 3: { halign: "right" }, 4: { halign: "right" } },
  });
  const y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14;
  doc.setFontSize(9); doc.setTextColor(100);
  doc.text(`Merci de procéder au règlement sous 45 jours. Référence à rappeler : ${lot.number}.`, 14, y);
  doc.text("Cachet & signature :", 140, y + 14);
  doc.save(`${lot.number}.pdf`);
}

export function exportLotXlsx(lot: LotDTO) {
  const data = lot.invoices.map((i) => ({ "N° Facture": i.number, Date: date(i.date), "N° BRV": `BRV-${i.number.slice(-6)}`, "Montant BRV": i.brvAmount ?? "", "Montant TND": i.balance }));
  data.push({ "N° Facture": "TOTAL GLOBAL", Date: "", "N° BRV": "", "Montant BRV": "", "Montant TND": lot.total });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), lot.number);
  XLSX.writeFile(wb, `${lot.number}.xlsx`);
}
