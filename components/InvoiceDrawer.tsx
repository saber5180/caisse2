"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import clsx from "clsx";
import {
  X, Printer, Check, ShieldAlert, FileCheck2, Truck, Wallet, Paperclip, Trash2, Download,
  History, ShieldCheck, AlertTriangle, ArrowRight, Archive, Send, Upload,
} from "lucide-react";
import type { InvoiceDTO } from "@/lib/data";
import type { SessionUser } from "@/lib/auth";
import {
  ACTION_LABELS, ATTACHMENT_CATEGORIES, CLAIM_CODES, DEPARTMENTS, DEPT_ORDER,
  PAYMENT_INSTRUMENTS, WAIVER_ALLOWED_DEPTS, WAIVER_REASONS, type DeptKey,
} from "@/lib/constants";
import { date, dateTime, tnd, tndFull } from "@/lib/format";
import {
  acceptTicketRestoHandover, archiveTicketResto, closeClaimAnomaly, collectionTransfer,
  decideCommercialWaiver, deleteAttachment, filingAction, filingTransferToProcessing,
  getInvoiceDetailExtras, manualDispatchInvoices, postInvoiceInSageX3, reportStatementIssue,
  requestCommercialWaiver, saveDriverFollowUp, saveInvoiceRemark, saveProcessingAudit,
  saveTicketRestoCalculation, settleMiscAtCashier, ticketRestoRouteNext, updateClaimDetails,
  updateFilingCheckboxes, uploadAttachment, type InvoiceExtrasDTO,
} from "@/app/actions";
import { exportHandoverSlipPdf } from "@/lib/exporters";
import { ClaimCodeBadge, CustomerBadge, DeptBadge, SlaPill, StatusBadge, WaiverBadge } from "./ui";
import { useToast } from "./Toast";

type R = { ok: boolean; message?: string; error?: string };

export default function InvoiceDrawer({
  inv, user, onClose, readOnly = false,
}: {
  inv: InvoiceDTO | null; user: SessionUser; onClose: () => void; readOnly?: boolean;
}) {
  const [extras, setExtras] = useState<InvoiceExtrasDTO | null>(null);
  const [pending, start] = useTransition();
  const [tab, setTab] = useState<"actions" | "waiver" | "files" | "audit">("actions");
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  // Local interactive states initialized when inv changes
  const [dispatchTarget, setDispatchTarget] = useState<DeptKey>("FILING");
  const [driverNote, setDriverNote] = useState("");
  const [markRecu, setMarkRecu] = useState(false);

  // Cashier / Posting RS & Credit Note fields
  const [instrument, setInstrument] = useState("ESPECES");
  const [payRef, setPayRef] = useState("");
  const [rsVal, setRsVal] = useState("0");
  const [rsCert, setRsCert] = useState(false);
  const [cnNum, setCnNum] = useState("");
  const [cnAmt, setCnAmt] = useState("0");

  // Claims fields
  const [claimCode, setClaimCode] = useState("M");
  const [claimForm, setClaimForm] = useState(false);
  const [signedCopy, setSignedCopy] = useState(false);
  const [claimNote, setClaimNote] = useState("");

  // Processing fields
  const [brv, setBrv] = useState("");
  const [lineAudit, setLineAudit] = useState(false);
  const [procNote, setProcNote] = useState("");

  // Payment Prep issue report
  const [issueTarget, setIssueTarget] = useState<"CLAIMS" | "COLLECTION" | "PROCESSING">("CLAIMS");
  const [issueNote, setIssueNote] = useState("");

  // Commercial Waiver fields
  const [wReason, setWReason] = useState("EXTENDED_TERM");
  const [wManager, setWManager] = useState("");
  const [wDue, setWDue] = useState("");
  const [wAmount, setWAmount] = useState("");
  const [wNote, setWNote] = useState("");
  const [wCtrlNote, setWCtrlNote] = useState("");

  // Attachment category
  const [attCat, setAttCat] = useState("COPY");

  // V3.1 Remarque / Note & Ticket Resto state
  const [remarkText, setRemarkText] = useState("");
  const [tkReliquatStr, setTkReliquatStr] = useState("");
  const [tkGrossStr, setTkGrossStr] = useState("");
  const [tkRateStr, setTkRateStr] = useState("12");

  useEffect(() => {
    setExtras(null);
    setTab("actions");
    if (!inv) return;
    setRemarkText(inv.remark || "");
    setTkReliquatStr((inv.tkReliquat ?? inv.amount).toFixed(3));
    setTkGrossStr(inv.tkGrossAmount != null ? inv.tkGrossAmount.toFixed(3) : "");
    setTkRateStr(String(inv.tkDiscountRate ?? 12));
    setDriverNote(inv.driverFollowUpNote || "");
    setMarkRecu(false);
    setInstrument(inv.isTicketResto ? "TICKET_RESTO" : inv.paymentInstrument || inv.paymentMode || "ESPECES");
    setPayRef(inv.paymentReference || "");
    setRsVal(String(inv.rsAmount || 0));
    setRsCert(inv.rsCertificateReceived);
    setCnNum(inv.creditNoteNumber || "");
    setCnAmt(String(inv.creditNoteAmount || 0));
    setClaimCode(inv.claimCode || "M");
    setClaimForm(inv.claimFormReceived);
    setSignedCopy(inv.signedInvoiceCopyReceived);
    setClaimNote(inv.claimResolutionNote || "");
    setBrv(inv.brvAmount != null ? String(inv.brvAmount) : String(inv.amount));
    setLineAudit(inv.lineAuditDone);
    setProcNote("");
    setIssueNote("");
    setWReason(inv.waiverReason || "EXTENDED_TERM");
    setWManager(inv.waiverManager || "");
    setWDue(inv.waiverDueDate ? inv.waiverDueDate.slice(0, 10) : "");
    setWAmount(inv.waiverAmount != null ? String(inv.waiverAmount) : "");
    setWNote(inv.waiverNote || "");
    setWCtrlNote("");
    getInvoiceDetailExtras(inv.number).then(setExtras);
  }, [inv]);

  if (!inv) return null;

  const isControlling = user.department === "CONTROLLING";
  const canAct = !readOnly && inv.status !== "PAID_SETTLED" && !inv.tkArchived && (isControlling || user.department === inv.department);
  const canRequestWaiver = !readOnly && inv.status !== "PAID_SETTLED" && !inv.tkArchived && WAIVER_ALLOWED_DEPTS.has(user.department);
  const canEditRemark = !readOnly && !inv.tkArchived && (isControlling || user.department === inv.department);

  const tkReliquatNum = Number(tkReliquatStr.replace(",", ".")) || 0;
  const tkGrossNum = Number(tkGrossStr.replace(",", ".")) || 0;
  const tkRateNum = Number(tkRateStr.replace(",", "."));
  const safeTkRate = Number.isFinite(tkRateNum) && tkRateNum >= 0 && tkRateNum <= 100 ? tkRateNum : 12;
  const tkDiscountAmt = Math.round(((tkGrossNum * safeTkRate) / 100) * 1000) / 1000;
  const tkNetAmt = Math.round((tkGrossNum - tkDiscountAmt) * 1000) / 1000;
  const tkDiffAmt = Math.round((tkNetAmt - tkReliquatNum) * 1000) / 1000;

  const effectiveGross = inv.waiverStatus === "APPROVED" && inv.waiverAmount != null ? inv.waiverAmount : inv.amount;
  const rsNum = Number(rsVal.replace(",", ".")) || 0;
  const cnNumVal = Number(cnAmt.replace(",", ".")) || 0;
  const computedNet = Math.max(0, Math.round((effectiveGross - rsNum - cnNumVal) * 1000) / 1000);

  const brvNum = Number(brv.replace(",", "."));
  const brvEcart = brv !== "" && Number.isFinite(brvNum) ? Math.round((effectiveGross - brvNum) * 1000) / 1000 : null;

  const run = (fn: () => Promise<R>, closeAfter = false) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        toast("success", r.message ?? "Enregistré");
        if (closeAfter) onClose();
        else getInvoiceDetailExtras(inv.number).then(setExtras);
      } else {
        toast("error", r.error ?? "Erreur");
      }
    });

  const handleUpload = (file: File | null) => {
    if (!file) return;
    const fd = new FormData();
    fd.append("invoiceNumber", inv.number);
    fd.append("category", attCat);
    fd.append("file", file);
    run(() => uploadAttachment(fd), false);
  };

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-slate-950/35 dark:bg-black/65" onClick={onClose} />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-2xl animate-slide flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0F172A]">
        <div className="accent-bar shrink-0" />
        {/* Header */}
        <div className="border-b border-slate-200 bg-[#F8FAFC] px-6 py-4 dark:border-slate-800 dark:bg-[#090D16]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <CustomerBadge type={inv.customerType} isTicketResto={inv.isTicketResto} />
                <DeptBadge dept={inv.department} />
                <StatusBadge status={inv.status} />
                <WaiverBadge status={inv.waiverStatus} />
                <ClaimCodeBadge code={inv.claimCode} label={inv.claimLabel} />
              </div>
              <h3 className="mt-2 font-mono text-xl font-bold text-slate-950 dark:text-white">{inv.number}</h3>
              <div className="text-[12.5px] text-slate-600 dark:text-slate-400">
                <b className="text-slate-900 dark:text-slate-200">{inv.clientName}</b> ({inv.clientCode}) · Chauffeur : <b className="text-slate-900 dark:text-slate-200">{inv.driverName || "—"}</b> {inv.driverCode && `(${inv.driverCode})`}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => exportHandoverSlipPdf([inv], DEPARTMENTS[user.department].short, inv.department === "CASHIER_DONE" ? "Caisse" : DEPARTMENTS[inv.department as DeptKey]?.short ?? inv.department, user.fullName)}
                className="btn-ghost px-2.5 py-1.5 text-xs"
                title="Imprimer Bordereau de Passation PDF"
              >
                <Printer className="size-3.5 text-[#1E3A8A] dark:text-blue-400" />Bordereau
              </button>
              <button onClick={onClose} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white">
                <X className="size-5" />
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-end justify-between gap-4 border-t border-slate-200/80 pt-3 dark:border-slate-800">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Montant TTC</div>
              <div className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white num">
                {tnd(inv.amount)} <span className="text-sm font-medium text-slate-400">TND</span>
              </div>
              {inv.waiverStatus === "APPROVED" && inv.waiverAmount != null && (
                <div className="text-xs font-semibold text-purple-700 dark:text-purple-400">Montant dérogation approuvé : {tndFull(inv.waiverAmount)}</div>
              )}
            </div>
            <div className="text-right text-xs text-slate-600 dark:text-slate-400 num">
              <div>Facture : <b className="text-slate-900 dark:text-slate-200">{date(inv.date)}</b> · Éch. : <b className="text-slate-900 dark:text-slate-200">{date(inv.waiverStatus === "APPROVED" && inv.waiverDueDate ? inv.waiverDueDate : inv.dueDate)}</b></div>
              <div className="mt-1 flex justify-end"><SlaPill sla={inv.sla} /></div>
            </div>
          </div>

          {/* Drawer Tabs */}
          <div className="mt-3 flex gap-1 border-t border-slate-200/80 pt-3 dark:border-slate-800">
            {[
              { k: "actions", label: "Traitement & Actions" },
              { k: "waiver", label: inv.waiverStatus !== "NONE" ? "Dérogation ●" : "Dérogation Comm." },
              { k: "files", label: `Pièces jointes (${extras?.attachments.length ?? inv.attachmentCount})` },
              { k: "audit", label: `Audit (${extras?.logs.length ?? "…"})` },
            ].map((t) => (
              <button
                key={t.k}
                onClick={() => setTab(t.k as typeof tab)}
                className={clsx(
                  "rounded-md px-3 py-1.5 text-xs font-semibold transition",
                  tab === t.k ? "bg-[#0F265C] text-white dark:bg-blue-600" : "text-slate-600 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="scroll-thin flex-1 overflow-y-auto p-6 space-y-5">
          {/* TAB 1: DEPARTMENT ACTIONS */}
          {tab === "actions" && (
            <>
              {/* Metadata summary */}
              <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-slate-200 bg-slate-50/60 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950/50 sm:grid-cols-4">
                <div><div className="text-slate-400">Mode prévu</div><div className="font-semibold text-slate-900 dark:text-slate-100">{inv.paymentMode || "—"}</div></div>
                <div>
                  <div className="text-slate-400">Retour physique</div>
                  <div className={clsx("font-semibold", inv.physicalReturnStatus === "NON_RECU" ? "text-rose-700 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400")}>
                    {inv.physicalReturnStatus}
                  </div>
                </div>
                <div><div className="text-slate-400">Décharge (cachet)</div><div className="font-semibold text-slate-900 dark:text-slate-100">{inv.dechargeChecked ? "OUI ✓" : "NON ✗"}</div></div>
                <div><div className="text-slate-400">Réception (BRV)</div><div className="font-semibold text-slate-900 dark:text-slate-100">{inv.receptionChecked ? "OUI ✓" : "NON ✗"}</div></div>
                {inv.remark && <div className="col-span-2 border-t border-slate-200/70 pt-2 dark:border-slate-800 sm:col-span-4"><span className="text-slate-400">Remarque X3 : </span><span className="font-medium text-slate-800 dark:text-slate-200">{inv.remark}</span></div>}
              </div>

              {/* V3.1 Remarque / Note Box — Directly above physical verification / action buttons */}
              <section className="space-y-2 rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#1E3A8A] dark:text-blue-400">
                    Remarque / Note interne
                  </label>
                  {readOnly && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                      Lecture seule
                    </span>
                  )}
                </div>
                <textarea
                  value={remarkText}
                  disabled={!canEditRemark || pending}
                  onChange={(e) => setRemarkText(e.target.value)}
                  placeholder="Saisissez une remarque ou note interne (conservée lors des transferts et dans les archives)…"
                  className="input min-h-14 text-xs disabled:bg-slate-50 disabled:text-slate-500 dark:disabled:bg-slate-900"
                />
                {canEditRemark && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={pending || remarkText.trim() === (inv.remark || "").trim()}
                      onClick={() => run(() => saveInvoiceRemark(inv.number, remarkText))}
                      className="btn-primary px-3 py-1 text-xs"
                    >
                      <Check className="size-3.5" />
                      Enregistrer la note
                    </button>
                  </div>
                )}
              </section>

              {/* Controlling Pending Waiver Banner right at top */}
              {isControlling && inv.waiverStatus === "PENDING" && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 dark:border-amber-500/40 dark:bg-amber-500/10">
                  <div className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-300">
                    <AlertTriangle className="size-4" />Dérogation Commerciale en attente d&apos;approbation
                  </div>
                  <div className="mt-1 text-xs text-amber-900 dark:text-amber-200">
                    <b>{WAIVER_REASONS[inv.waiverReason ?? ""] ?? inv.waiverReason}</b> · Accord : <b>{inv.waiverManager}</b>
                    {inv.waiverDueDate && <> · Nouvelle échéance : <b>{date(inv.waiverDueDate)}</b></>}
                    {inv.waiverAmount != null && <> · Montant : <b>{tndFull(inv.waiverAmount)}</b></>}
                  </div>
                  {inv.waiverNote && <div className="mt-1 text-xs italic text-amber-800 dark:text-amber-300/90">« {inv.waiverNote} »</div>}
                  <div className="mt-3 flex gap-2">
                    <button disabled={pending} onClick={() => run(() => decideCommercialWaiver(inv.number, "APPROVED"))} className="btn-success flex-1 text-xs"><Check className="size-3.5" />Approuver (débloquer)</button>
                    <button disabled={pending} onClick={() => run(() => decideCommercialWaiver(inv.number, "REJECTED"))} className="btn-danger flex-1 text-xs"><X className="size-3.5" />Refuser</button>
                  </div>
                </div>
              )}

              {/* Settled banner */}
              {inv.status === "PAID_SETTLED" && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
                  <div className="text-sm font-bold text-emerald-800 dark:text-emerald-300">Facture Payée / Soldée</div>
                  <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    <div>Encaissée via : <b>{inv.settledBy === "CASHIER" ? "Caisse Directe" : "Imputation Sage X3"}</b></div>
                    <div>Instrument : <b>{inv.paymentInstrument || "—"}</b></div>
                    <div>Réf : <b>{inv.paymentReference || "—"}</b></div>
                    <div>RS : <b className="num">{tndFull(inv.rsAmount)}</b> ({inv.rsCertificateReceived ? "Attest. reçue" : "Sans attest."})</div>
                    <div>Avoir : <b className="num">{tndFull(inv.creditNoteAmount)}</b> {inv.creditNoteNumber && `(${inv.creditNoteNumber})`}</div>
                    <div>Net reçu : <b className="num text-emerald-800 dark:text-emerald-300">{tndFull(inv.netAmountReceived)}</b></div>
                  </div>
                </div>
              )}

              {/* STEP 1: DISPATCH */}
              {canAct && (inv.department === "DISPATCH" || isControlling) && (
                <section className="space-y-3 rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#1E3A8A] dark:text-blue-400">Dispatch manuel / Intervention Controlling</h4>
                  <div className="flex gap-2">
                    <select value={dispatchTarget} onChange={(e) => setDispatchTarget(e.target.value as DeptKey)} className="input flex-1">
                      {DEPT_ORDER.filter((k) => k !== "CONTROLLING").map((k) => (
                        <option key={k} value={k}>{DEPARTMENTS[k].label}</option>
                      ))}
                    </select>
                    <button disabled={pending} onClick={() => run(() => manualDispatchInvoices([inv.number], dispatchTarget), true)} className="btn-primary">
                      Transférer <ArrowRight className="size-3.5" />
                    </button>
                  </div>
                </section>
              )}

              {/* STEP 2: FILING FOLLOW-UP (GMS & TICKET RESTO) */}
              {canAct && inv.department === "FILING" && !inv.isTicketResto && (
                <section className="space-y-3 rounded-lg border border-blue-200 bg-blue-50/30 p-4 dark:border-blue-500/30 dark:bg-blue-500/10">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#1E3A8A] dark:text-blue-400">2. Suivi Classement (Vérification Physique GMS)</h4>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-md border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-950/70">
                      <input type="checkbox" checked={inv.dechargeChecked} disabled={pending}
                        onChange={(e) => run(() => updateFilingCheckboxes(inv.number, e.target.checked, inv.receptionChecked))}
                        className="size-4 accent-[#1E3A8A]" />
                      <div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">Décharge (Cachet magasin)</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">Décocher si cachet absent</div>
                      </div>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-md border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-950/70">
                      <input type="checkbox" checked={inv.receptionChecked} disabled={pending}
                        onChange={(e) => run(() => updateFilingCheckboxes(inv.number, inv.dechargeChecked, e.target.checked))}
                        className="size-4 accent-[#1E3A8A]" />
                      <div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">Réception (BRV)</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">Bon de Réception Valorisé</div>
                      </div>
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button disabled={pending || (!inv.dechargeChecked || !inv.receptionChecked) && !(inv.waiverStatus === "APPROVED" && inv.waiverReason === "NO_STAMP_AUTH")}
                      onClick={() => run(() => filingTransferToProcessing([inv.number]), true)}
                      className="btn-success flex-1 text-xs">
                      <FileCheck2 className="size-3.5" />Regrouper &amp; Transférer → Service Traitement
                    </button>
                    <button disabled={pending} onClick={() => run(() => filingAction(inv.number, "TO_COLLECTION"), true)} className="btn-warning text-xs">
                      <Truck className="size-3.5" />→ Recouvr. (Archiver dans Incomplets)
                    </button>
                  </div>
                </section>
              )}

              {/* STEP 2B: SUIVI TICKET RESTO (Handover acceptance + 12% discount + DIFF. TK) */}
              {canAct && inv.department === "FILING" && inv.isTicketResto && (
                <section className="space-y-3 rounded-lg border border-purple-200 bg-purple-50/30 p-4 dark:border-purple-500/30 dark:bg-purple-500/10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-purple-900 dark:text-purple-300">
                      Suivi Ticket Resto (Passation &amp; Remise 12 %)
                    </h4>
                    <span className={clsx("rounded border px-2 py-0.5 text-[10.5px] font-semibold",
                      inv.tkHandoverStatus === "ACCEPTED"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                        : "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300")}>
                      {inv.tkHandoverStatus === "ACCEPTED" ? "TK Accepté" : "Attente passation"}
                    </span>
                  </div>

                  {inv.tkHandoverStatus !== "ACCEPTED" ? (
                    <div className="space-y-2.5 rounded-md border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                      <p>Les champs de montant Ticket Resto sont verrouillés jusqu&apos;à l&apos;acceptation de la passation.</p>
                      <button
                        disabled={pending}
                        onClick={() => run(() => acceptTicketRestoHandover(inv.number))}
                        className="btn-primary w-full text-xs"
                      >
                        <Check className="size-3.5" />✓ Accepter passation
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                        <div>
                          <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Montant Fact.</label>
                          <div className="mt-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs font-bold num dark:border-slate-700 dark:bg-slate-950">
                            {tnd(inv.amount)} TND
                          </div>
                        </div>
                        <div>
                          <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Reliquat</label>
                          <input value={tkReliquatStr} onChange={(e) => setTkReliquatStr(e.target.value)} className="input mt-1 font-mono num" />
                        </div>
                        <div>
                          <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Montant TK Brut</label>
                          <input value={tkGrossStr} onChange={(e) => setTkGrossStr(e.target.value)} placeholder="0.000" className="input mt-1 font-mono num" />
                        </div>
                        <div>
                          <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Remise TK (%)</label>
                          <input value={tkRateStr} onChange={(e) => setTkRateStr(e.target.value)} className="input mt-1 font-mono num" />
                        </div>
                        <div>
                          <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Remise TK</label>
                          <div className="mt-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-amber-800 num dark:border-slate-700 dark:bg-slate-950 dark:text-amber-300">
                            {tnd(tkDiscountAmt)} TND
                          </div>
                        </div>
                        <div>
                          <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Montant TK avec Remise</label>
                          <div className="mt-1 rounded-md border border-blue-200 bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-[#1E3A8A] num dark:border-blue-500/30 dark:bg-slate-950 dark:text-blue-300">
                            {tnd(tkNetAmt)} TND
                          </div>
                        </div>
                      </div>

                      <div className={clsx("flex items-center justify-between rounded-md border px-3 py-2 text-xs font-semibold",
                        Math.abs(tkDiffAmt) < 0.0005
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                          : tkDiffAmt < 0
                            ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                            : "border-blue-200 bg-blue-50 text-[#1E3A8A] dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300")}>
                        <span>DIFF. TK (TK Net − Reliquat)</span>
                        <span className="font-mono text-sm font-bold num">
                          {Math.abs(tkDiffAmt) < 0.0005 ? "0,000 TND" : `${tkDiffAmt < 0 ? "− " : "+ "}${tnd(Math.abs(tkDiffAmt))} TND`}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          disabled={pending}
                          onClick={() => run(() => saveTicketRestoCalculation(inv.number, { reliquat: tkReliquatNum, grossAmount: tkGrossNum, discountRate: safeTkRate }))}
                          className="btn-ghost text-xs"
                        >
                          Enregistrer
                        </button>
                        {Math.abs(tkDiffAmt) < 0.0005 && (
                          <button
                            disabled={pending}
                            onClick={() => run(() => archiveTicketResto(inv.number, { reliquat: tkReliquatNum, grossAmount: tkGrossNum, discountRate: safeTkRate }), true)}
                            className="btn-success flex-1 text-xs"
                          >
                            <Archive className="size-3.5" />→ Archiver TK (0,000 TND)
                          </button>
                        )}
                        {tkDiffAmt < 0 && (
                          <button
                            disabled={pending}
                            onClick={() => run(() => ticketRestoRouteNext(inv.number, { reliquat: tkReliquatNum, grossAmount: tkGrossNum, discountRate: safeTkRate }), true)}
                            className="btn-danger flex-1 text-xs"
                          >
                            <ArrowRight className="size-3.5" />→ Transférer Service Suivant
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </section>
              )}

              {/* STEP 3: COLLECTION (GMS discrepancies + Misc Customers + Ticket Resto + Direct Cashier) */}
              {canAct && inv.department === "COLLECTION" && (
                <div className="space-y-4">
                  {/* Mandatory Driver Follow-up */}
                  <section className="space-y-2.5 rounded-lg border border-amber-200 bg-amber-50/40 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
                    <div className="flex items-center justify-between">
                      <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                        <Truck className="size-3.5" />Suivi Chauffeur obligatoire : {inv.driverName || "Non assigné"} {inv.driverCode && `(${inv.driverCode})`}
                      </h4>
                      {inv.driverAlert && <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">ALERTE NON_RECU</span>}
                    </div>
                    <textarea value={driverNote} onChange={(e) => setDriverNote(e.target.value)} placeholder="Compte-rendu d'appel chauffeur, date de régularisation promise…" className="input min-h-16" />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {inv.physicalReturnStatus === "NON_RECU" && (
                        <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                          <input type="checkbox" checked={markRecu} onChange={(e) => setMarkRecu(e.target.checked)} className="size-3.5 accent-[#1E3A8A]" />
                          Marquer la copie physique comme REÇUE
                        </label>
                      )}
                      <button disabled={pending || !driverNote.trim()} onClick={() => run(() => saveDriverFollowUp(inv.number, driverNote, markRecu))} className="btn-primary ml-auto text-xs">
                        Enregistrer la relance
                      </button>
                    </div>
                  </section>

                  {/* Routing actions */}
                  {inv.customerType === "GMS" ? (
                    <section className="space-y-2.5 rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Régularisation GMS</h4>
                      <div className="flex flex-wrap gap-2">
                        <button disabled={pending} onClick={() => run(() => collectionTransfer(inv.number, "FILING"), true)} className="btn-primary flex-1 text-xs">
                          Régularisée → Suivi Classement
                        </button>
                        <button disabled={pending} onClick={() => run(() => collectionTransfer(inv.number, "PROCESSING"), true)} className="btn-success flex-1 text-xs">
                          Complète → Traitement (Étape 5)
                        </button>
                      </div>
                    </section>
                  ) : (
                    /* DIRECT LINK TO CASHIER (NO STEP 7!) */
                    <section className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/40 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                      <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-300">
                        <Wallet className="size-3.5" />Lien Direct Caisse (Client Divers · Sans Étape 7)
                      </h4>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                        <div>
                          <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Mode d&apos;encaissement</label>
                          <select value={instrument} onChange={(e) => setInstrument(e.target.value)} className="input mt-1">
                            {PAYMENT_INSTRUMENTS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Réf. Chèque / Bordereau</label>
                          <input value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="ex. CHQ-4412" className="input mt-1" />
                        </div>
                        <div>
                          <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Retenue Source (RS)</label>
                          <input value={rsVal} onChange={(e) => setRsVal(e.target.value)} className="input mt-1 num" />
                        </div>
                        <div>
                          <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">N° Avoir (optionnel)</label>
                          <input value={cnNum} onChange={(e) => setCnNum(e.target.value)} placeholder="AV2026-…" className="input mt-1" />
                        </div>
                        <div>
                          <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Montant Avoir (TND)</label>
                          <input value={cnAmt} onChange={(e) => setCnAmt(e.target.value)} className="input mt-1 num" />
                        </div>
                        <div>
                          <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Net Encaissé (TND)</label>
                          <div className="mt-1 rounded-md border border-emerald-300 bg-white px-3 py-1.5 text-sm font-bold text-emerald-800 num dark:border-emerald-500/40 dark:bg-slate-950 dark:text-emerald-300">{tnd(computedNet)}</div>
                        </div>
                      </div>
                      <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                        <input type="checkbox" checked={rsCert} onChange={(e) => setRsCert(e.target.checked)} className="size-3.5 accent-[#1E3A8A]" />
                        Attestation de Retenue à la Source (RS) reçue
                      </label>
                      <button
                        disabled={pending}
                        onClick={() => run(() => settleMiscAtCashier(inv.number, {
                          paymentInstrument: instrument, paymentReference: payRef, rsAmount: rsNum,
                          rsCertificateReceived: rsCert, creditNoteNumber: cnNum, creditNoteAmount: cnNumVal, netAmountReceived: computedNet,
                        }), true)}
                        className="btn-success w-full text-xs"
                      >
                        <Check className="size-3.5" />Valider l&apos;encaissement Caisse → Statut Payée / Soldée
                      </button>
                    </section>
                  )}

                  {/* Send to Claims */}
                  <section className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Litige marchandise / prix ?</span>
                    <select value={claimCode} onChange={(e) => setClaimCode(e.target.value)} className="input w-48">
                      {Object.values(CLAIM_CODES).map((c) => <option key={c.code} value={c.code}>{c.code} — {c.label}</option>)}
                    </select>
                    <button disabled={pending} onClick={() => run(() => collectionTransfer(inv.number, "CLAIMS", claimCode), true)} className="btn-danger ml-auto text-xs">
                      <ShieldAlert className="size-3.5" />Transférer aux Réclamations
                    </button>
                  </section>
                </div>
              )}

              {/* STEP 4: CLAIMS DEPARTMENT */}
              {canAct && inv.department === "CLAIMS" && (
                <section className="space-y-3 rounded-lg border border-rose-200 bg-rose-50/30 p-4 dark:border-rose-500/30 dark:bg-rose-500/10">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-rose-900 dark:text-rose-300">4. Traitement Réclamation (Codes Sage X3)</h4>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-md border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-950/70">
                      <input type="checkbox" checked={claimForm} onChange={(e) => setClaimForm(e.target.checked)} className="size-4 accent-[#1E3A8A]" />
                      <span className="text-xs font-semibold dark:text-slate-100">1. Fiche de réclamation reçue *</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-md border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-950/70">
                      <input type="checkbox" checked={signedCopy} onChange={(e) => setSignedCopy(e.target.checked)} className="size-4 accent-[#1E3A8A]" />
                      <span className="text-xs font-semibold dark:text-slate-100">2. Copie facture signée &amp; cachetée *</span>
                    </label>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <div>
                      <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Code Sage X3</label>
                      <select value={claimCode} onChange={(e) => setClaimCode(e.target.value)} className="input mt-1">
                        {Object.values(CLAIM_CODES).map((c) => <option key={c.code} value={c.code}>{c.code} — {c.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">N° Avoir Sage X3</label>
                      <input value={cnNum} onChange={(e) => setCnNum(e.target.value)} placeholder="AV2026-…" className="input mt-1" />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Montant Avoir (TND)</label>
                      <input value={cnAmt} onChange={(e) => setCnAmt(e.target.value)} className="input mt-1 num" />
                    </div>
                  </div>
                  <textarea value={claimNote} onChange={(e) => setClaimNote(e.target.value)} placeholder="Note de résolution / détail de l'avoir…" className="input min-h-14" />
                  <div className="flex flex-wrap gap-2">
                    <button disabled={pending} onClick={() => run(() => updateClaimDetails(inv.number, {
                      claimCode, claimFormReceived: claimForm, signedInvoiceCopyReceived: signedCopy,
                      creditNoteNumber: cnNum, creditNoteAmount: cnNumVal, claimResolutionNote: claimNote,
                    }))} className="btn-ghost text-xs">
                      Enregistrer le dossier
                    </button>
                    {inv.customerType === "GMS" ? (
                      <>
                        <button disabled={pending || !inv.claimFormReceived || !inv.signedInvoiceCopyReceived}
                          onClick={() => run(() => closeClaimAnomaly(inv.number, "PROCESSING"), true)}
                          className="btn-success flex-1 text-xs">
                          Clôturer l&apos;anomalie → Traitement
                        </button>
                        <button disabled={pending || !inv.claimFormReceived || !inv.signedInvoiceCopyReceived}
                          onClick={() => run(() => closeClaimAnomaly(inv.number, "PAYMENT_PREP"), true)}
                          className="btn-primary text-xs">
                          Clôturer → Prépa Règlement
                        </button>
                      </>
                    ) : (
                      <button disabled={pending || !inv.claimFormReceived || !inv.signedInvoiceCopyReceived}
                        onClick={() => run(() => closeClaimAnomaly(inv.number, "CASHIER"), true)}
                        className="btn-success flex-1 text-xs">
                        Clôturer l&apos;anomalie → Caisse Directe
                      </button>
                    )}
                  </div>
                  {(!inv.claimFormReceived || !inv.signedInvoiceCopyReceived) && (
                    <p className="text-[11px] text-rose-700 dark:text-rose-400">Enregistrez d&apos;abord les 2 cases obligatoires cochées pour activer la clôture.</p>
                  )}
                </section>
              )}

              {/* STEP 5: PROCESSING (GMS Audit Facture vs BRV) */}
              {canAct && inv.department === "PROCESSING" && (
                <section className="space-y-3 rounded-lg border border-blue-200 bg-blue-50/30 p-4 dark:border-blue-500/30 dark:bg-blue-500/10">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#1E3A8A] dark:text-blue-400">5. Audit Ligne par Ligne &amp; Montant (Facture X3 vs BRV)</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Montant Référence (TTC / Dérog.)</div>
                      <div className="mt-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-bold num dark:border-slate-700 dark:bg-slate-950 dark:text-white">{tnd(effectiveGross)} TND</div>
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Montant BRV Validé (TND)</label>
                      <input value={brv} onChange={(e) => setBrv(e.target.value)} className="input mt-1 font-semibold num" />
                    </div>
                  </div>
                  {brvEcart != null && (
                    <div className={clsx("flex items-center justify-between rounded-md border px-3 py-2 text-xs font-semibold",
                      brvEcart === 0 ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300" : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300")}>
                      <span>Écart calculé (Facture − BRV)</span>
                      <span className="text-sm num">{tndFull(brvEcart)}</span>
                    </div>
                  )}
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                    <input type="checkbox" checked={lineAudit} onChange={(e) => setLineAudit(e.target.checked)} className="size-4 accent-[#1E3A8A]" />
                    Audit ligne par ligne validé (prête pour Facture Consolidée)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button disabled={pending} onClick={() => run(() => saveProcessingAudit(inv.number, brvNum, lineAudit))} className="btn-primary text-xs">
                      <Check className="size-3.5" />Enregistrer l&apos;audit
                    </button>
                    {brvEcart != null && brvEcart !== 0 && (
                      <>
                        <button disabled={pending} onClick={() => run(() => saveProcessingAudit(inv.number, brvNum, false, "CLAIMS", "DP", procNote), true)} className="btn-danger text-xs">
                          Écart → Réclamations
                        </button>
                        <button disabled={pending} onClick={() => run(() => saveProcessingAudit(inv.number, brvNum, false, "COLLECTION", undefined, procNote), true)} className="btn-warning text-xs">
                          Écart → Recouvrement
                        </button>
                      </>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Pour consolider : sélectionnez plusieurs factures validées du même client GMS dans le tableau et cliquez « Créer Facture Consolidée ».</p>
                </section>
              )}

              {/* STEP 6: PAYMENT PREPARATION — Report customer issue */}
              {canAct && inv.department === "PAYMENT_PREP" && (
                <section className="space-y-3 rounded-lg border border-purple-200 bg-purple-50/30 p-4 dark:border-purple-500/30 dark:bg-purple-500/10">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-purple-900 dark:text-purple-300">6. Incident signalé par le client GMS</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300">Le Relevé Général <b>{inv.statementNumber}</b> et le compte à rebours 15j se gèrent depuis le panneau des Relevés Généraux. Si le client signale un problème sur cette facture, renvoyez-la immédiatement :</p>
                  <div className="flex gap-2">
                    <select value={issueTarget} onChange={(e) => setIssueTarget(e.target.value as typeof issueTarget)} className="input w-48">
                      <option value="CLAIMS">4. Réclamations</option>
                      <option value="COLLECTION">3. Recouvrement</option>
                      <option value="PROCESSING">5. Traitement</option>
                    </select>
                    <input value={issueNote} onChange={(e) => setIssueNote(e.target.value)} placeholder="Motif signalé par le client…" className="input flex-1" />
                  </div>
                  <button disabled={pending || !issueNote.trim()} onClick={() => run(() => reportStatementIssue(inv.number, issueTarget, issueNote), true)} className="btn-danger text-xs">
                    <Send className="size-3.5" />Signaler et renvoyer la facture
                  </button>
                </section>
              )}

              {/* STEP 7: SAGE X3 POSTING (RS, Credit Notes, Net, RS Cert Checkbox) */}
              {canAct && inv.department === "POSTING" && (
                <section className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/30 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-300">7. Imputation Sage X3 · Retenue à la Source (RS) &amp; Avoir</h4>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    <div>
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Montant Brut (TND)</div>
                      <div className="mt-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-bold num dark:border-slate-700 dark:bg-slate-950 dark:text-white">{tnd(effectiveGross)}</div>
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Retenue Source RS (TND)</label>
                      <input value={rsVal} onChange={(e) => setRsVal(e.target.value)} className="input mt-1 num" />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Montant Avoir (TND)</label>
                      <input value={cnAmt} onChange={(e) => setCnAmt(e.target.value)} className="input mt-1 num" />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">N° Avoir</label>
                      <input value={cnNum} onChange={(e) => setCnNum(e.target.value)} placeholder="AV2026-…" className="input mt-1" />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Réf. Traite / Chèque</label>
                      <input value={payRef} onChange={(e) => setPayRef(e.target.value)} className="input mt-1" />
                    </div>
                    <div>
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Montant Net Reçu (TND)</div>
                      <div className="mt-1 rounded-md border border-emerald-300 bg-white px-3 py-1.5 text-sm font-bold text-emerald-800 num dark:border-emerald-500/40 dark:bg-slate-950 dark:text-emerald-300">{tnd(computedNet)}</div>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-200">
                    <input type="checkbox" checked={rsCert} onChange={(e) => setRsCert(e.target.checked)} className="size-4 accent-[#1E3A8A]" />
                    Attestation de Retenue à la Source (RS) reçue
                  </label>
                  <button
                    disabled={pending}
                    onClick={() => run(() => postInvoiceInSageX3(inv.number, {
                      rsAmount: rsNum, rsCertificateReceived: rsCert, creditNoteNumber: cnNum,
                      creditNoteAmount: cnNumVal, netAmountReceived: computedNet, paymentReference: payRef,
                    }), true)}
                    className="btn-success w-full text-xs"
                  >
                    <Check className="size-3.5" />Confirmer l&apos;imputation Sage X3 → Statut Payée / Soldée
                  </button>
                </section>
              )}
            </>
          )}

          {/* TAB 2: COMMERCIAL WAIVER */}
          {tab === "waiver" && (
            <div className="space-y-4">
              {inv.waiverStatus !== "NONE" && (
                <div className={clsx("space-y-1.5 rounded-lg border p-4 text-xs",
                  inv.waiverStatus === "APPROVED" ? "border-purple-200 bg-purple-50 text-purple-950 dark:border-purple-500/30 dark:bg-purple-500/10 dark:text-purple-200"
                    : inv.waiverStatus === "PENDING" ? "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200"
                    : "border-rose-200 bg-rose-50 text-rose-950 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200")}>
                  <div className="flex items-center justify-between">
                    <span className="font-bold">Statut actuel</span>
                    <WaiverBadge status={inv.waiverStatus} />
                  </div>
                  <div>Motif : <b>{WAIVER_REASONS[inv.waiverReason ?? ""] ?? inv.waiverReason}</b></div>
                  <div>Responsable Commercial : <b>{inv.waiverManager}</b></div>
                  {inv.waiverDueDate && <div>Nouvelle échéance : <b>{date(inv.waiverDueDate)}</b></div>}
                  {inv.waiverAmount != null && <div>Montant approuvé : <b className="num">{tndFull(inv.waiverAmount)}</b></div>}
                  {inv.waiverNote && <div>Justification : {inv.waiverNote}</div>}
                  <div className="text-[11px] opacity-75">
                    Demandée par {inv.waiverRequestedBy}{inv.waiverApprovedBy ? ` · Décision par ${inv.waiverApprovedBy} (${dateTime(inv.waiverApprovedAt)})` : ""}
                  </div>
                  {isControlling && inv.waiverStatus === "PENDING" && (
                    <div className="mt-3 space-y-2 border-t border-amber-200 pt-3 dark:border-amber-500/30">
                      <input value={wCtrlNote} onChange={(e) => setWCtrlNote(e.target.value)} placeholder="Commentaire Controlling (optionnel)…" className="input bg-white dark:bg-slate-950" />
                      <div className="flex gap-2">
                        <button disabled={pending} onClick={() => run(() => decideCommercialWaiver(inv.number, "APPROVED", wCtrlNote))} className="btn-success flex-1 text-xs">
                          <ShieldCheck className="size-3.5" />Approuver la dérogation
                        </button>
                        <button disabled={pending} onClick={() => run(() => decideCommercialWaiver(inv.number, "REJECTED", wCtrlNote))} className="btn-danger flex-1 text-xs">
                          Refuser
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {canRequestWaiver ? (
                <section className="space-y-3 rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#1E3A8A] dark:text-blue-400">
                    {inv.waiverStatus === "NONE" ? "Activer une Dérogation Commerciale" : "Mettre à jour la demande de dérogation"}
                  </h4>
                  <div className="space-y-2.5">
                    <div>
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">1. Motif obligatoire *</label>
                      <select value={wReason} onChange={(e) => setWReason(e.target.value)} className="input mt-1">
                        {Object.entries(WAIVER_REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">2. Nom du Responsable Commercial ayant donné l&apos;accord *</label>
                      <input value={wManager} onChange={(e) => setWManager(e.target.value)} placeholder="ex. M. Tarek Bouslama (Dir. Commercial)" className="input mt-1" />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">3a. Nouvelle date d&apos;échéance</label>
                        <input type="date" value={wDue} onChange={(e) => setWDue(e.target.value)} className="input mt-1" />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">3b. Montant approuvé (TND)</label>
                        <input value={wAmount} onChange={(e) => setWAmount(e.target.value)} placeholder={String(inv.amount)} className="input mt-1 num" />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Note justificative obligatoire *</label>
                      <textarea value={wNote} onChange={(e) => setWNote(e.target.value)} placeholder="Détail de l'accord direction / commercial…" className="input mt-1 min-h-20" />
                    </div>
                  </div>
                  <button
                    disabled={pending || !wManager.trim() || !wNote.trim()}
                    onClick={() => run(() => requestCommercialWaiver(inv.number, {
                      reason: wReason, manager: wManager, newDueDate: wDue || undefined,
                      approvedAmount: wAmount ? Number(wAmount.replace(",", ".")) : null, note: wNote,
                    }))}
                    className="btn-primary w-full text-xs"
                  >
                    <ShieldCheck className="size-3.5" />
                    {isControlling ? "Activer et approuver immédiatement" : "Soumettre au Controlling (badge Dérogation en attente)"}
                  </button>
                </section>
              ) : (
                <p className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  La demande de dérogation commerciale est ouverte aux départements Dispatch, Recouvrement, Traitement, Préparation Règlement et Controlling.
                </p>
              )}
            </div>
          )}

          {/* TAB 3: DIRECT ATTACHMENTS */}
          {tab === "files" && (
            <div className="space-y-4">
              <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">Ajouter une pièce jointe (PDF / Photo · max 4 Mo)</div>
                <div className="flex flex-wrap gap-2">
                  <select value={attCat} onChange={(e) => setAttCat(e.target.value)} className="input flex-1">
                    {Object.entries(ATTACHMENT_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  <input ref={fileRef} type="file" accept=".pdf,image/*" hidden onChange={(e) => { handleUpload(e.target.files?.[0] ?? null); e.target.value = ""; }} />
                  <button disabled={pending} onClick={() => fileRef.current?.click()} className="btn-primary text-xs">
                    <Upload className="size-3.5" />Téléverser un document
                  </button>
                </div>
              </div>

              {!extras ? (
                <div className="h-20 animate-pulse rounded-md bg-slate-100 dark:bg-slate-800" />
              ) : extras.attachments.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">Aucune pièce jointe sur cette facture.</p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {extras.attachments.map((a) => (
                    <div key={a.id} className="flex items-center gap-3 p-3 text-xs">
                      <Paperclip className="size-4 shrink-0 text-[#1E3A8A] dark:text-blue-400" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold text-slate-900 dark:text-slate-100">{a.fileName}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {ATTACHMENT_CATEGORIES[a.category] ?? a.category} · {(a.sizeBytes / 1024).toFixed(0)} Ko · {a.uploadedBy} · {dateTime(a.createdAt)}
                        </div>
                      </div>
                      <a href={a.dataUrl} download={a.fileName} className="btn-ghost px-2 py-1 text-[11px]"><Download className="size-3" />Ouvrir</a>
                      {(isControlling || a.department === user.department) && (
                        <button disabled={pending} onClick={() => run(() => deleteAttachment(a.id))} className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400">
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: AUDIT TRAIL */}
          {tab === "audit" && (
            <div>
              <h4 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                <History className="size-3.5" />Piste d&apos;audit complète horodatée
              </h4>
              {!extras ? (
                <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />)}</div>
              ) : (
                <ol className="relative space-y-3 border-l-2 border-slate-200 pl-4 dark:border-slate-800">
                  {extras.logs.map((l) => (
                    <li key={l.id} className="relative">
                      <span className="absolute -left-[21px] top-1 size-2.5 rounded-full bg-[#0F265C] ring-4 ring-white dark:bg-blue-500 dark:ring-[#0F172A]" />
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{ACTION_LABELS[l.action] ?? l.action}</span>
                        <span className="shrink-0 text-[11px] text-slate-400 num dark:text-slate-500">{dateTime(l.createdAt)}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Par <b>{l.userName}</b> {l.userDept && `(${l.userDept})`}
                        {l.fromDept && l.toDept && l.fromDept !== l.toDept && <> · {l.fromDept} → {l.toDept}</>}
                      </div>
                      {l.details && <div className="mt-1 rounded bg-slate-50 px-2.5 py-1.5 text-[11.5px] text-slate-700 dark:bg-slate-950/70 dark:text-slate-300">{l.details}</div>}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
