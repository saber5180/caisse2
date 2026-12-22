import "server-only";
import { prisma } from "./db";
import { computeSla, type Rule, type Sla } from "./sla";

export type InvoiceDTO = {
  number: string;
  date: string;
  dueDate: string | null;
  clientCode: string;
  clientName: string;
  driverCode: string;
  driverName: string;
  amount: number;
  paymentMode: string;
  physicalReturnStatus: string;
  dechargeChecked: boolean;
  receptionChecked: boolean;
  remark: string;
  customerType: "GMS" | "MISC";
  isTicketResto: boolean;
  driverAlert: boolean;
  department: string;
  status: string;
  deptEnteredAt: string;
  driverFollowUpNote: string;
  claimCode: string | null;
  claimLabel: string | null;
  claimFormReceived: boolean;
  signedInvoiceCopyReceived: boolean;
  claimResolutionNote: string;
  claimClosedAt: string | null;
  brvAmount: number | null;
  lineAuditDone: boolean;
  waiverStatus: string;
  waiverReason: string | null;
  waiverManager: string | null;
  waiverDueDate: string | null;
  waiverAmount: number | null;
  waiverNote: string | null;
  waiverRequestedBy: string | null;
  waiverApprovedBy: string | null;
  waiverApprovedAt: string | null;
  statementId: string | null;
  statementNumber: string | null;
  countdownStart: string | null;
  countdownDays: number;
  rsAmount: number;
  rsCertificateReceived: boolean;
  creditNoteNumber: string | null;
  creditNoteAmount: number;
  netAmountReceived: number | null;
  paymentInstrument: string | null;
  paymentReference: string | null;
  settledBy: string | null;
  settledAt: string | null;
  attachmentCount: number;
  sla: Sla;
};

export type StatementDTO = {
  id: string;
  number: string;
  clientCode: string;
  clientName: string;
  status: string;
  createdBy: string;
  dispatchedAt: string | null;
  dueDate: string | null;
  collectedAt: string | null;
  postedAt: string | null;
  paymentRef: string | null;
  paymentMode: string | null;
  issueNote: string | null;
  createdAt: string;
  count: number;
  totalGross: number;
  totalRs: number;
  totalCreditNote: number;
  totalNet: number;
  invoices: {
    number: string;
    date: string;
    amount: number;
    brvAmount: number | null;
    rsAmount: number;
    creditNoteAmount: number;
    netAmountReceived: number | null;
    status: string;
    waiverStatus: string;
  }[];
};

export type AttachmentDTO = {
  id: string;
  invoiceNumber: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  category: string;
  dataUrl: string;
  uploadedBy: string;
  department: string;
  createdAt: string;
};

export async function getRules(): Promise<Record<string, Rule>> {
  const rows = await prisma.slaRule.findMany();
  return Object.fromEntries(rows.map((r) => [r.key, r]));
}

export async function getInvoices(filter?: { department?: string; includeSettled?: boolean }): Promise<InvoiceDTO[]> {
  const [rules, rows] = await Promise.all([
    getRules(),
    prisma.invoice.findMany({
      where: filter?.department
        ? filter.department === "DISPATCH"
          ? undefined // Dispatch sees all imported & routed flow for supervision
          : { department: filter.department }
        : undefined,
      include: {
        statement: { select: { number: true } },
        _count: { select: { attachments: true } },
      },
      orderBy: [{ date: "desc" }, { number: "asc" }],
    }),
  ]);
  const now = Date.now();
  return rows.map((i) => ({
    number: i.number,
    date: i.date.toISOString(),
    dueDate: i.dueDate?.toISOString() ?? null,
    clientCode: i.clientCode,
    clientName: i.clientName,
    driverCode: i.driverCode,
    driverName: i.driverName,
    amount: Number(i.amount),
    paymentMode: i.paymentMode,
    physicalReturnStatus: i.physicalReturnStatus,
    dechargeChecked: i.dechargeChecked,
    receptionChecked: i.receptionChecked,
    remark: i.remark,
    customerType: (i.customerType === "GMS" ? "GMS" : "MISC") as "GMS" | "MISC",
    isTicketResto: i.isTicketResto,
    driverAlert: i.driverAlert,
    department: i.department,
    status: i.status,
    deptEnteredAt: i.deptEnteredAt.toISOString(),
    driverFollowUpNote: i.driverFollowUpNote,
    claimCode: i.claimCode,
    claimLabel: i.claimLabel,
    claimFormReceived: i.claimFormReceived,
    signedInvoiceCopyReceived: i.signedInvoiceCopyReceived,
    claimResolutionNote: i.claimResolutionNote,
    claimClosedAt: i.claimClosedAt?.toISOString() ?? null,
    brvAmount: i.brvAmount == null ? null : Number(i.brvAmount),
    lineAuditDone: i.lineAuditDone,
    waiverStatus: i.waiverStatus,
    waiverReason: i.waiverReason,
    waiverManager: i.waiverManager,
    waiverDueDate: i.waiverDueDate?.toISOString() ?? null,
    waiverAmount: i.waiverAmount == null ? null : Number(i.waiverAmount),
    waiverNote: i.waiverNote,
    waiverRequestedBy: i.waiverRequestedBy,
    waiverApprovedBy: i.waiverApprovedBy,
    waiverApprovedAt: i.waiverApprovedAt?.toISOString() ?? null,
    statementId: i.statementId,
    statementNumber: i.statement?.number ?? null,
    countdownStart: i.countdownStart?.toISOString() ?? null,
    countdownDays: i.countdownDays,
    rsAmount: Number(i.rsAmount),
    rsCertificateReceived: i.rsCertificateReceived,
    creditNoteNumber: i.creditNoteNumber,
    creditNoteAmount: Number(i.creditNoteAmount),
    netAmountReceived: i.netAmountReceived == null ? null : Number(i.netAmountReceived),
    paymentInstrument: i.paymentInstrument,
    paymentReference: i.paymentReference,
    settledBy: i.settledBy,
    settledAt: i.settledAt?.toISOString() ?? null,
    attachmentCount: i._count.attachments,
    sla: computeSla(i, rules, now),
  }));
}

export async function getStatements(): Promise<StatementDTO[]> {
  const rows = await prisma.consolidatedStatement.findMany({
    include: { invoices: true },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((s) => ({
    id: s.id,
    number: s.number,
    clientCode: s.clientCode,
    clientName: s.clientName,
    status: s.status,
    createdBy: s.createdBy,
    dispatchedAt: s.dispatchedAt?.toISOString() ?? null,
    dueDate: s.dueDate?.toISOString() ?? null,
    collectedAt: s.collectedAt?.toISOString() ?? null,
    postedAt: s.postedAt?.toISOString() ?? null,
    paymentRef: s.paymentRef,
    paymentMode: s.paymentMode,
    issueNote: s.issueNote,
    createdAt: s.createdAt.toISOString(),
    count: s.invoices.length,
    totalGross: s.invoices.reduce((acc, i) => acc + Number(i.waiverStatus === "APPROVED" && i.waiverAmount != null ? i.waiverAmount : i.amount), 0),
    totalRs: s.invoices.reduce((acc, i) => acc + Number(i.rsAmount), 0),
    totalCreditNote: s.invoices.reduce((acc, i) => acc + Number(i.creditNoteAmount), 0),
    totalNet: s.invoices.reduce(
      (acc, i) =>
        acc +
        (i.netAmountReceived != null
          ? Number(i.netAmountReceived)
          : Math.max(0, Number(i.amount) - Number(i.rsAmount) - Number(i.creditNoteAmount))),
      0
    ),
    invoices: s.invoices.map((i) => ({
      number: i.number,
      date: i.date.toISOString(),
      amount: Number(i.amount),
      brvAmount: i.brvAmount == null ? null : Number(i.brvAmount),
      rsAmount: Number(i.rsAmount),
      creditNoteAmount: Number(i.creditNoteAmount),
      netAmountReceived: i.netAmountReceived == null ? null : Number(i.netAmountReceived),
      status: i.status,
      waiverStatus: i.waiverStatus,
    })),
  }));
}

export async function getImportReports(take = 10) {
  const rows = await prisma.importReport.findMany({ orderBy: { createdAt: "desc" }, take });
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}
export type ImportReportDTO = Awaited<ReturnType<typeof getImportReports>>[number];

export async function getGmsCustomers() {
  const rows = await prisma.gmsCustomer.findMany({ orderBy: { name: "asc" } });
  return rows.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() }));
}
export type GmsCustomerDTO = Awaited<ReturnType<typeof getGmsCustomers>>[number];

export async function getUsersList() {
  const rows = await prisma.user.findMany({
    select: { id: true, username: true, fullName: true, department: true, active: true, createdAt: true },
    orderBy: [{ department: "asc" }, { username: "asc" }],
  });
  return rows.map((u) => ({ ...u, createdAt: u.createdAt.toISOString() }));
}
export type UserDTO = Awaited<ReturnType<typeof getUsersList>>[number];
