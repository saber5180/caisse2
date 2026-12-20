"use client";
import { useEffect, useState, useTransition } from "react";
import clsx from "clsx";
import { X, ArrowRight, Check, Undo2, FileX2, FileCheck2, Files, Scale, Building2, HandCoins, History, User, Truck, CalendarDays, Hourglass } from "lucide-react";
import type { InvoiceDTO } from "@/lib/data";
import type { SessionUser } from "@/lib/auth";
import { ACTION_LABELS, DIVERS_COLUMNS, STAGES } from "@/lib/constants";
import { date, dateTime, duration, tnd, tndFull } from "@/lib/format";
import { acceptInvoices, getAudit, moveInvoices, refuseInvoice, saveBrv, type AuditDTO } from "@/app/actions";
import { SlaPill, StageBadge, TONES, svc } from "./ui";
import { useToast } from "./Toast";

type R = { ok: boolean; message?: string; error?: string };

export default function InvoiceDrawer({ inv, user, onClose }: { inv: InvoiceDTO | null; user: SessionUser; onClose: () => void }) {
  const [audit, setAudit] = useState<AuditDTO | null>(null);
  const [pending, start] = useTransition();
  const [refuse, setRefuse] = useState<string | null>(null);
  const [brv, setBrv] = useState("");
  const toast = useToast();

  useEffect(() => {
    setAudit(null); setRefuse(null);
    setBrv(inv?.brvAmount != null ? String(inv.brvAmount) : "");
    if (inv) getAudit(inv.number).then(setAudit);
  }, [inv]);

  if (!inv) return null;
  const ctrl = user.service === "CONTROLLING";
  const canAct = (ctrl || user.service === inv.responsible) && !inv.pendingService;
  const canAccept = !!inv.pendingService && (ctrl || user.service === inv.pendingService);

  const run = (fn: () => Promise<R>, close = true) => start(async () => {
    const r = await fn();
    if (r.ok) { toast("success", r.message ?? "Enregistré"); if (close) onClose(); }
    else toast("error", r.error ?? "Erreur");
  });
  const move = (to: string, reason?: string) => run(() => moveInvoices([inv.number], to, reason));

  const brvNum = Number(brv.replace(",", "."));
  const ecart = brv !== "" && Number.isFinite(brvNum) ? Math.round((inv.amount - brvNum) * 1000) / 1000 : null;

  const ActionBtn = ({ icon: Icon, title, sub, onClick, tone = "indigo" }: { icon: typeof Check; title: string; sub: string; onClick: () => void; tone?: string }) => (
    <button disabled={pending} onClick={onClick}
      className="group flex w-full items-center gap-3 rounded-xl bg-white p-3 text-left ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-indigo-300 disabled:opacity-50">
      <div className={clsx("grid size-10 shrink-0 place-items-center rounded-xl", TONES[tone].bg, TONES[tone].text)}><Icon className="size-5" /></div>
      <div className="min-w-0 flex-1"><div className="text-sm font-semibold">{title}</div><div className="text-xs text-slate-500">{sub}</div></div>
      <ArrowRight className="size-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-indigo-500" />
    </button>
  );

  let actions: React.ReactNode = null;
  if (canAct) {
    const s = inv.stage;
    if (inv.module === "DIVERS") {
      actions = (
        <div className="grid grid-cols-2 gap-2">
          {DIVERS_COLUMNS.filter((c) => c !== s).map((c) => {
            const d = STAGES[c];
            const external = d.service !== inv.responsible;
            return (
              <button key={c} disabled={pending} onClick={() => move(c)}
                className={clsx("rounded-xl p-3 text-left ring-1 ring-inset transition hover:-translate-y-0.5 hover:shadow-sm", TONES[d.tone].bg, TONES[d.tone].ring)}>
                <div className={clsx("text-sm font-semibold", TONES[d.tone].text)}>{d.label}</div>
                <div className="text-[11px] text-slate-500">{external ? `→ ${svc(d.service)} (accusé réception)` : d.hint}</div>
              </button>
            );
          })}
        </div>
      );
    } else if (s === "CAISSE_GMS") {
      actions = <ActionBtn icon={ArrowRight} title="Transférer au Classement" sub="Accusé de réception requis" onClick={() => move("CLASSEMENT")} />;
    } else if (s === "CLASSEMENT") {
      actions = (
        <div className="space-y-2">
          <ActionBtn tone="rose" icon={FileX2} title="Aucun document" sub="Transfert auto → Recouvrement · chrono 3 jours" onClick={() => move("SANS_DOC", "Ni décharge, ni réception")} />
          <ActionBtn tone="orange" icon={Files} title="Décharge seule (sans BRV)" sub="Archive → Recouvrement · chrono 5 jours" onClick={() => move("ARCHIVE_DECHARGE", "Décharge sans BRV")} />
          <ActionBtn tone="emerald" icon={FileCheck2} title="Décharge + BRV · dossier complet" sub="Tri auto & envoi au Traitement de Facture" onClick={() => move("TRAITEMENT", "Dossier complet")} />
        </div>
      );
    } else if (s === "SANS_DOC" || s === "ARCHIVE_DECHARGE") {
      actions = <ActionBtn tone="emerald" icon={FileCheck2} title={s === "SANS_DOC" ? "Documents récupérés" : "BRV récupéré"} sub="Retour au Service Classement" onClick={() => move("CLASSEMENT", "Documents récupérés au magasin")} />;
    } else if (s === "TRAITEMENT") {
      actions = (
        <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="text-xs font-medium text-slate-500">Montant Facture TTC</div>
              <div className="mt-1 rounded-xl bg-white px-3.5 py-2.5 text-sm font-semibold ring-1 ring-slate-200 num">{tnd(inv.amount)}</div>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500">Montant BRV validé</label>
              <input autoFocus value={brv} onChange={(e) => setBrv(e.target.value)} inputMode="decimal" placeholder="0,000" className="input mt-1 font-semibold num" />
            </div>
          </div>
          {ecart != null && (
            <div className={clsx("mt-3 flex items-center justify-between rounded-xl px-4 py-3 animate-in", ecart === 0 ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900")}>
              <span className="flex items-center gap-2 text-sm font-medium"><Scale className="size-4" />Écart calculé</span>
              <span className="text-lg font-bold num">{tndFull(ecart)}</span>
            </div>
          )}
          <div className="mt-3 space-y-2">
            {ecart === 0 && <button disabled={pending} className="btn-success w-full" onClick={() => run(() => saveBrv(inv.number, brvNum))}><Check className="size-4" />Conforme → Préparation Règlement</button>}
            {ecart != null && ecart !== 0 && (
              <div className="grid grid-cols-2 gap-2">
                <button disabled={pending} className="btn-ghost" onClick={() => run(() => saveBrv(inv.number, brvNum, "COMMERCIAL"))}><Building2 className="size-4 text-fuchsia-600" />Commercial<span className="text-[10px] font-normal text-slate-400">remise/avoir</span></button>
                <button disabled={pending} className="btn-ghost" onClick={() => run(() => saveBrv(inv.number, brvNum, "RECOUVREMENT"))}><HandCoins className="size-4 text-amber-600" />Recouvrement<span className="text-[10px] font-normal text-slate-400">manquant</span></button>
              </div>
            )}
          </div>
        </div>
      );
    } else if (s === "ECART_COMMERCIAL" || s === "ECART_RECOUVREMENT") {
      actions = (
        <div className="space-y-2">
          <ActionBtn tone="emerald" icon={Check} title="Écart régularisé" sub={s === "ECART_COMMERCIAL" ? "Avoir émis → Préparation Règlement" : "Refacturé au chauffeur → Préparation Règlement"} onClick={() => move("PREPARATION", "Écart régularisé")} />
          <ActionBtn tone="violet" icon={Undo2} title="Renvoyer au Traitement" sub="Nouveau contrôle Facture vs BRV" onClick={() => move("TRAITEMENT", "Re-contrôle demandé")} />
        </div>
      );
    } else if (s === "PREPARATION") {
      actions = <p className="rounded-xl bg-teal-50 p-3 text-sm text-teal-800">Sélectionnez cette facture dans la liste avec d'autres factures <b>{inv.clientName}</b> puis cliquez « Créer un Dossier Global ».</p>;
    } else if (s === "LOT_ENVOYE" || s === "IMPUTATION") {
      actions = <p className="rounded-xl bg-cyan-50 p-3 text-sm text-cyan-800">Cette facture est gérée via son Dossier Global <b>{inv.lotNumber}</b> (panneau « Dossiers Globaux »).</p>;
    }
  }

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-slate-900/30 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-xl animate-slide flex-col bg-white shadow-2xl">
        <div className="border-b border-slate-100 p-6">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">{inv.module === "GMS" ? "Facture GMS" : "Facture Client Divers"}</div>
              <h3 className="mt-1 font-mono text-xl font-bold">{inv.number}</h3>
            </div>
            <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X className="size-5" /></button>
          </div>
          <div className="mt-4 flex items-end justify-between">
            <div>
              <div className="text-3xl font-bold tracking-tight num">{tnd(inv.balance)} <span className="text-base font-semibold text-slate-400">TND</span></div>
              {inv.balance < inv.amount && <div className="text-xs text-amber-700">Paiement partiel · facture initiale {tndFull(inv.amount)}</div>}
            </div>
            <SlaPill sla={inv.sla} pending={!!inv.pendingService} />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Étape actuelle</div>
              <div className="mt-1.5"><StageBadge stage={inv.stage} /></div>
            </div>
            <div className={clsx("rounded-xl p-3", inv.pendingService ? "bg-amber-50" : "bg-slate-50")}>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Responsabilité</div>
              <div className="mt-1.5 text-sm font-semibold">
                {inv.pendingService
                  ? <span className="flex items-center gap-1.5 text-amber-800"><Hourglass className="size-3.5" />En attente d'acceptation par {svc(inv.pendingService)}</span>
                  : <>En cours chez {svc(inv.responsible)}</>}
              </div>
            </div>
          </div>
        </div>

        <div className="scroll-thin flex-1 space-y-6 overflow-y-auto p-6">
          <div className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
            {[
              [User, "Client", `${inv.clientName} · ${inv.clientCode}`],
              [Truck, "Chauffeur", inv.driver || "—"],
              [CalendarDays, "Date / Échéance", `${date(inv.date)} → ${date(inv.dueDate)}`],
              [Scale, "Mode de paiement", inv.paymentMode],
              ...(inv.brvAmount != null ? [[FileCheck2, "Montant BRV", tndFull(inv.brvAmount)]] : []),
              ...(inv.lotNumber ? [[Files, "Dossier Global", inv.lotNumber]] : []),
            ].map(([Icon, l, v]) => {
              const I = Icon as typeof User;
              return (
                <div key={l as string} className="flex gap-2.5">
                  <I className="mt-0.5 size-4 text-slate-400" />
                  <div><div className="text-xs text-slate-500">{l as string}</div><div className="font-medium">{v as string}</div></div>
                </div>
              );
            })}
          </div>

          {canAccept && (
            <div className="rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 p-4 ring-1 ring-amber-200 animate-in">
              <div className="text-sm font-semibold text-amber-900">Transfert de {svc(inv.responsible)} → {STAGES[inv.pendingStage!]?.label}</div>
              <p className="mt-0.5 text-xs text-amber-800">Tant que vous n'acceptez pas, la responsabilité et le chrono SLA restent chez {svc(inv.responsible)}.</p>
              {refuse === null ? (
                <div className="mt-3 flex gap-2">
                  <button disabled={pending} className="btn-success flex-1" onClick={() => run(() => acceptInvoices([inv.number]))}><Check className="size-4" />Accepter</button>
                  <button disabled={pending} className="btn-ghost flex-1" onClick={() => setRefuse("")}><Undo2 className="size-4" />Refuser / Renvoyer</button>
                </div>
              ) : (
                <div className="mt-3 space-y-2">
                  <textarea autoFocus value={refuse} onChange={(e) => setRefuse(e.target.value)} placeholder="Motif du refus (obligatoire)…" className="input min-h-20" />
                  <div className="flex gap-2">
                    <button className="btn-ghost" onClick={() => setRefuse(null)}>Annuler</button>
                    <button disabled={pending || !refuse.trim()} className="btn-danger flex-1" onClick={() => run(() => refuseInvoice(inv.number, refuse))}>Confirmer le refus</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {actions && (
            <section>
              <h4 className="mb-3 text-sm font-bold">Actions</h4>
              {actions}
            </section>
          )}
          {!actions && !canAccept && inv.pendingService && (
            <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">En attente d'accusé de réception par <b>{svc(inv.pendingService)}</b>.</p>
          )}

          <section>
            <h4 className="mb-3 flex items-center gap-2 text-sm font-bold"><History className="size-4" />Journal d'audit</h4>
            {!audit ? (
              <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-100" />)}</div>
            ) : (
              <ol className="relative space-y-4 border-l-2 border-slate-100 pl-5">
                {[...audit.logs].reverse().map((l) => (
                  <li key={l.id} className="relative">
                    <span className={clsx("absolute -left-[27px] top-1 size-3 rounded-full ring-4 ring-white",
                      l.action === "REFUSE" ? "bg-rose-500" : l.action === "ACCEPT" ? "bg-emerald-500" : l.action === "TRANSFER_REQUEST" ? "bg-amber-500" : "bg-indigo-500")} />
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="text-sm font-semibold">{ACTION_LABELS[l.action] ?? l.action}</div>
                      <div className="shrink-0 text-xs text-slate-400">{dateTime(l.createdAt)}</div>
                    </div>
                    <div className="text-xs text-slate-500">
                      {l.fromService && l.toService && l.fromService !== l.toService && <>{svc(l.fromService)} → {svc(l.toService)} · </>}
                      {l.toStage && l.fromStage !== l.toStage && <>{STAGES[l.toStage]?.label} · </>}
                      par {l.userName}
                      {l.durationMs != null && <> · temps passé {duration(l.durationMs / 3.6e6)}</>}
                    </div>
                    {l.reason && <div className="mt-1 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">{l.reason}</div>}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
