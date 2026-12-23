"use client";
import { useRef, useState, useTransition } from "react";
import { FileSpreadsheet, UploadCloud, X, CheckCircle2, RefreshCw, AlertTriangle, Ticket, ShieldAlert, ShoppingCart, Users, FileWarning } from "lucide-react";
import clsx from "clsx";
import { importSageX3V3, type ImportSummary } from "@/app/actions";
import { Modal } from "./ui";
import { int } from "@/lib/format";
import { useToast } from "./Toast";

export default function ImportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [drag, setDrag] = useState(false);
  const [res, setRes] = useState<{ ok: boolean; error?: string; report?: ImportSummary } | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();

  const close = () => { setFile(null); setRes(null); onClose(); };
  const run = () => start(async () => {
    const fd = new FormData();
    fd.append("file", file!);
    const r = await importSageX3V3(fd);
    setRes(r);
    if (r.ok && r.report) toast("success", `Import terminé · ${r.report.created} créées, ${r.report.updated} mises à jour`);
    else toast("error", r.error ?? "Erreur d'import");
  });

  return (
    <Modal open={open} onClose={close} width="max-w-2xl">
      <div className="flex items-start justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
        <div>
          <h3 className="text-base font-bold text-slate-950 dark:text-white">Import quotidien Sage X3 (14 colonnes)</h3>
          <p className="text-[12.5px] text-slate-500 dark:text-slate-400">Format Excel (.xlsx, .xls) ou CSV UTF-8 · Clé unique <code className="font-mono font-semibold text-[#0F265C] dark:text-blue-400">NUM_FACTURE</code></p>
        </div>
        <button onClick={close} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="size-4" /></button>
      </div>

      {!res?.ok ? (
        <>
          <div
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) setFile(f); }}
            onClick={() => input.current?.click()}
            className={clsx("mt-4 flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-8 text-center transition",
              drag ? "border-[#0F265C] bg-blue-50/60 dark:border-blue-500 dark:bg-blue-500/10" : "border-slate-200 bg-slate-50/50 hover:border-[#0F265C]/60 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950/50 dark:hover:border-blue-500/60 dark:hover:bg-slate-950")}>
            <input ref={input} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            {file ? (
              <>
                <FileSpreadsheet className="size-9 text-emerald-700 dark:text-emerald-400" />
                <div className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100">{file.name}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">{(file.size / 1024).toFixed(1)} Ko · cliquez pour changer</div>
              </>
            ) : (
              <>
                <UploadCloud className="size-8 text-[#0F265C] dark:text-blue-400" />
                <div className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100">Glissez-déposez l&apos;export Sage X3 ici</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">ou cliquez pour parcourir (.xlsx, .xls, .csv)</div>
              </>
            )}
          </div>

          <div className="mt-4 rounded-md border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Algorithme de Routage Intelligent (5 priorités)</div>
            <ol className="mt-2 grid gap-1.5 text-[11.5px] text-slate-700 dark:text-slate-300 sm:grid-cols-2">
              <li><b className="text-[#0F265C] dark:text-blue-400">0. Unicité :</b> MAJ sans doublon, historique conservé</li>
              <li><b className="text-rose-700 dark:text-rose-400">1. Réclamation :</b> CA, DP, M, RT, RV → Réclamations</li>
              <li><b className="text-purple-700 dark:text-purple-400">2. Ticket Resto :</b> TR, MN, TK, TIKE RESTO → Onglet TR</li>
              <li><b className="text-amber-700 dark:text-amber-400">3. Non reçue :</b> NON_RECU → Recouvrement (Alerte chauffeur)</li>
              <li><b className="text-[#0F265C] dark:text-blue-400">4. Client GMS :</b> Suivi Classement (Décharge/BRV pré-cochés)</li>
              <li><b className="text-slate-800 dark:text-slate-200">5. Client Divers :</b> Recouvrement (Lien direct Caisse)</li>
            </ol>
          </div>

          {res && !res.ok && (
            <div className="mt-3 flex items-center gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertTriangle className="size-4 shrink-0" />{res.error}
            </div>
          )}

          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
            <a href="/sample-sage-x3.csv" download className="text-xs font-semibold text-[#0F265C] hover:underline dark:text-blue-400" onClick={(e) => e.stopPropagation()}>
              Télécharger le modèle 14 colonnes (.csv)
            </a>
            <div className="flex gap-2">
              <button onClick={close} className="btn-ghost">Annuler</button>
              <button onClick={run} disabled={!file || pending} className="btn-primary">
                {pending ? <RefreshCw className="size-3.5 animate-spin" /> : <UploadCloud className="size-3.5" />}
                {pending ? "Routage en cours…" : "Importer & Router"}
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="mt-4 animate-in space-y-4">
          <div className="flex items-center gap-3 rounded-md border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
            <CheckCircle2 className="size-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <div>
              <div className="text-sm font-semibold">Import &amp; Routage Intelligent terminés</div>
              <div className="text-xs text-emerald-800 dark:text-emerald-300">
                {int(res.report!.totalRows)} lignes analysées · <b>{int(res.report!.created)}</b> nouvelles · <b>{int(res.report!.updated)}</b> existantes mises à jour (0 doublon)
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {[
              { icon: ShieldAlert, label: "P1 · Réclamations", v: res.report!.routedClaims, c: "text-rose-700 dark:text-rose-400" },
              { icon: Ticket, label: "P2 · Ticket Resto (TR)", v: res.report!.routedTicketResto, c: "text-purple-700 dark:text-purple-400" },
              { icon: FileWarning, label: "P3 · Non reçues (Chauffeur)", v: res.report!.routedNonRecu, c: "text-amber-700 dark:text-amber-400" },
              { icon: ShoppingCart, label: "P4 · GMS (Classement)", v: res.report!.routedGms, c: "text-[#1E3A8A] dark:text-blue-400" },
              { icon: Users, label: "P5 · Clients Divers", v: res.report!.routedMisc, c: "text-slate-700 dark:text-slate-300" },
              { icon: RefreshCw, label: "Mises à jour (Unicité)", v: res.report!.updated, c: "text-emerald-700 dark:text-emerald-400" },
            ].map((k) => (
              <div key={k.label} className="rounded-md border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/60">
                <k.icon className={clsx("size-4", k.c)} />
                <div className="mt-1.5 text-xl font-bold num text-slate-950 dark:text-white">{int(k.v)}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{k.label}</div>
              </div>
            ))}
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-4 dark:border-slate-800">
            <button onClick={close} className="btn-primary">Fermer</button>
          </div>
        </div>
      )}
    </Modal>
  );
}
