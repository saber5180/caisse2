import "server-only";
import { prisma } from "./db";
import { computeSla, type Rule, type Sla } from "./sla";

export type InvoiceDTO = {
  number: string; date: string; dueDate: string | null; clientCode: string; clientName: string; driver: string;
  paymentMode: string; amount: number; balance: number; brvAmount: number | null; module: "DIVERS" | "GMS";
  stage: string; responsible: string; pendingService: string | null; pendingStage: string | null;
  slaStart: string; lotId: string | null; lotNumber: string | null; sla: Sla;
};

export type LotDTO = {
  id: string; number: string; client: string; status: string; createdAt: string; paidAt: string | null;
  imputedAt: string | null; count: number; total: number; pending: number;
  invoices: { number: string; date: string; amount: number; balance: number; brvAmount: number | null; stage: string; pendingService: string | null }[];
};

export async function getRules(): Promise<Record<string, Rule>> {
  const r = await prisma.slaRule.findMany();
  return Object.fromEntries(r.map((x) => [x.key, x]));
}

export async function getInvoices(module?: "DIVERS" | "GMS"): Promise<InvoiceDTO[]> {
  const [rules, rows] = await Promise.all([
    getRules(),
    prisma.invoice.findMany({
      where: module ? { module } : undefined,
      include: { lot: { select: { number: true } } },
      orderBy: [{ date: "asc" }, { number: "asc" }, { clientName: "asc" }],
    }),
  ]);
  const now = Date.now();
  return rows.map((i) => ({
    number: i.number, date: i.date.toISOString(), dueDate: i.dueDate?.toISOString() ?? null,
    clientCode: i.clientCode, clientName: i.clientName, driver: i.driver, paymentMode: i.paymentMode,
    amount: Number(i.amount), balance: Number(i.balance), brvAmount: i.brvAmount == null ? null : Number(i.brvAmount),
    module: i.module as "DIVERS" | "GMS", stage: i.stage, responsible: i.responsible,
    pendingService: i.pendingService, pendingStage: i.pendingStage, slaStart: i.slaStart.toISOString(),
    lotId: i.lotId, lotNumber: i.lot?.number ?? null,
    sla: computeSla(i.stage, i.responsible, i.slaStart, rules, now),
  }));
}

export async function getLots(): Promise<LotDTO[]> {
  const lots = await prisma.lot.findMany({ include: { invoices: true }, orderBy: { createdAt: "desc" } });
  return lots.map((l) => ({
    id: l.id, number: l.number, client: l.client, status: l.status, createdAt: l.createdAt.toISOString(),
    paidAt: l.paidAt?.toISOString() ?? null, imputedAt: l.imputedAt?.toISOString() ?? null,
    count: l.invoices.length, total: l.invoices.reduce((s, i) => s + Number(i.balance), 0),
    pending: l.invoices.filter((i) => i.pendingService).length,
    invoices: l.invoices.map((i) => ({
      number: i.number, date: i.date.toISOString(), amount: Number(i.amount), balance: Number(i.balance),
      brvAmount: i.brvAmount == null ? null : Number(i.brvAmount), stage: i.stage, pendingService: i.pendingService,
    })),
  }));
}

export async function getPaidToday() {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const r = await prisma.importReport.findMany({ where: { createdAt: { gte: start } } });
  return { count: r.reduce((s, x) => s + x.removed, 0), amount: r.reduce((s, x) => s + Number(x.removedAmount), 0) };
}

export async function getImportReports(take = 10) {
  const r = await prisma.importReport.findMany({ orderBy: { createdAt: "desc" }, take });
  return r.map((x) => ({ ...x, removedAmount: Number(x.removedAmount), createdAt: x.createdAt.toISOString() }));
}
export type ImportReportDTO = Awaited<ReturnType<typeof getImportReports>>[number];
