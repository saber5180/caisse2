"use client";
import { useRef, useState, useTransition } from "react";
import { FileSpreadsheet, UploadCloud, X, CheckCircle2, Trash2, RefreshCw, Copy, ShoppingCart, Users, AlertTriangle } from "lucide-react";
import clsx from "clsx";
import { importSage, type ImportResult } from "@/app/actions";
import { Modal } from "./ui";
import { int, tnd } from "@/lib/format";
import { useToast } from "./Toast";

export default function ImportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [drag, setDrag] = useState(false);
  const [res, setRes] = useState<ImportResult | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();

  const close = () => { setFile(null); setRes(null); onClose(); };
  const run = () => start(async () => {
    const fd = new FormData();
    fd.append("file", file!);
    const r = await importSage(fd);
    setRes(r);
    if (r.ok) toast("success", `Import terminé · ${r.report!.added} nouvelles, ${r.report!.removed} réglées`);
    else toast("error", r.error!);
  });

  return (
    <Modal open={open} onClose={close} width="max-w-2xl">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-lg font-bold">Importer l'export Sage X3</h3>
          <p className="text-sm text-slate-500">Fichier des factures non réglées (.xlsx, .xls ou .csv)</p>
        </div>
        <button onClick={close} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X className="size-5" /></button>
      </div>

      {!res?.ok ? (
        <>
          <div
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) setFile(f); }}
            onClick={() => input.current?.click()}
            className={clsx("mt-5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition",
              drag ? "border-indigo-500 bg-indigo-50" : "border-slate-200 hover:border-indigo-300 hover:bg-slate-50")}>
            <input ref={input} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            {file ? (
              <>
                <FileSpreadsheet className="size-10 text-emerald-600" />
                <div className="mt-3 font-semibold">{file.name}</div>
                <div className="text-sm text-slate-500">{(file.size / 1024).toFixed(1)} Ko · cliquez pour changer</div>
              </>
            ) : (
              <>
                <div className="grid size-14 place-items-center rounded-2xl bg-indigo-50 text-indigo-600"><UploadCloud className="size-7" /></div>
                <div className="mt-3 font-semibold">Glissez-déposez votre fichier ici</div>
                <div className="text-sm text-slate-500">ou cliquez pour parcourir</div>
              </>
            )}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-600 sm:grid-cols-4">
            {["Séparation GMS / Divers", "Suppression des payées", "Protection anti-doublon", "MAJ soldes partiels"].map((t, i) => (
              <div key={t} className="flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-2"><span className="grid size-4 place-items-center rounded-full bg-indigo-600 text-[10px] font-bold text-white">{i + 1}</span>{t}</div>
            ))}
          </div>
          {res && !res.ok && <div className="mt-4 flex gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-700"><AlertTriangle className="size-4 shrink-0" />{res.error}</div>}
          <div className="mt-6 flex items-center justify-between">
            <a href="/sample-sage-x3.csv" download className="text-sm font-medium text-indigo-600 hover:underline" onClick={(e) => e.stopPropagation()}>Télécharger un modèle</a>
            <div className="flex gap-2">
              <button onClick={close} className="btn-ghost">Annuler</button>
              <button onClick={run} disabled={!file || pending} className="btn-primary">
                {pending ? <RefreshCw className="size-4 animate-spin" /> : <UploadCloud className="size-4" />}
                {pending ? "Synchronisation…" : "Lancer la synchronisation"}
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="mt-5 animate-in">
          <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-4 text-emerald-800">
            <CheckCircle2 className="size-6" />
            <div><div className="font-semibold">Synchronisation réussie</div><div className="text-sm">{int(res.report!.totalRows)} lignes lues dans le fichier</div></div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              { icon: CheckCircle2, label: "Nouvelles factures", v: res.report!.added, c: "text-indigo-600" },
              { icon: ShoppingCart, label: "→ Module GMS", v: res.report!.gms, c: "text-violet-600" },
              { icon: Users, label: "→ Clients Divers", v: res.report!.divers, c: "text-sky-600" },
              { icon: Trash2, label: `Payées supprimées · ${tnd(res.report!.removedAmount)} TND`, v: res.report!.removed, c: "text-emerald-600" },
              { icon: RefreshCw, label: "Soldes mis à jour", v: res.report!.updated, c: "text-amber-600" },
              { icon: Copy, label: "Doublons ignorés", v: res.report!.duplicates, c: "text-slate-500" },
            ].map((k) => (
              <div key={k.label} className="rounded-xl p-3 ring-1 ring-slate-200">
                <k.icon className={clsx("size-4", k.c)} />
                <div className="mt-2 text-2xl font-bold num">{int(k.v)}</div>
                <div className="text-xs text-slate-500">{k.label}</div>
              </div>
            ))}
          </div>
          {res.report!.unknownModes.length > 0 && (
            <div className="mt-4 flex gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
              <AlertTriangle className="size-4 shrink-0" />
              Modes de paiement non paramétrés (classés en Divers) : <b>{res.report!.unknownModes.join(", ")}</b>. Le Controlling peut les configurer.
            </div>
          )}
          <div className="mt-6 flex justify-end"><button onClick={close} className="btn-primary">Terminer</button></div>
        </div>
      )}
    </Modal>
  );
}
