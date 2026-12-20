"use client";
import { useMemo, useState, useTransition } from "react";
import clsx from "clsx";
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getPaginationRowModel,
  flexRender, type ColumnDef, type SortingState, type VisibilityState,
} from "@tanstack/react-table";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell, CartesianGrid } from "recharts";
import {
  Search, UploadCloud, FileSpreadsheet, FileText, Check, ArrowUpDown, ArrowUp, ArrowDown,
  Columns3, BarChart3, Boxes, ChevronRight, UserCheck, Package, Download, Rows3, Rows4,
} from "lucide-react";
import type { InvoiceDTO, LotDTO } from "@/lib/data";
import type { SessionUser } from "@/lib/auth";
import { DIVERS_COLUMNS, STAGES, SERVICES, stagesOf } from "@/lib/constants";
import { date, int, tnd } from "@/lib/format";
import { acceptInvoices, acceptLot, confirmImputation, createLot, markLotPaid, moveInvoices, saveBrv } from "@/app/actions";
import { exportInvoicesPdf, exportInvoicesXlsx, exportLotPdf, exportLotXlsx } from "@/lib/exporters";
import { Empty, SlaPill, StageBadge, svc } from "./ui";
import InvoiceDrawer from "./InvoiceDrawer";
import ImportModal from "./ImportModal";
import { useToast } from "./Toast";

type Props = { module: "DIVERS" | "GMS"; invoices: InvoiceDTO[]; lots: LotDTO[]; user: SessionUser; paidToday: { count: number; amount: number } };
type Queue = "all" | "new" | "pending" | "running" | "archive" | "late";

export default function Board({ module, invoices, lots, user, paidToday }: Props) {
  const [q, setQ] = useState("");
  const [queue, setQueue] = useState<Queue>("all");
  const [stage, setStage] = useState<string | null>(null);
  const [mine, setMine] = useState(user.service !== "CONTROLLING" && user.service !== "CAISSE");
  const [openNo, setOpenNo] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [showLots, setShowLots] = useState(user.service === "PREPARATION" || user.service === "IMPUTATION");
  const [showCharts, setShowCharts] = useState(true);
  const [dense, setDense] = useState(true);
  const [colMenu, setColMenu] = useState(false);
  const [sorting, setSorting] = useState<SortingState>([{ id: "date", desc: false }]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({ paymentMode: false });
  const [brvDraft, setBrvDraft] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const toast = useToast();

  const ctrl = user.service === "CONTROLLING";
  const open = invoices.find((i) => i.number === openNo) ?? null;

  const isMine = (i: InvoiceDTO) => i.responsible === user.service || i.pendingService === user.service;
  const scope = useMemo(() => (mine ? invoices.filter(isMine) : invoices), [invoices, mine]); // eslint-disable-line

  const queueFn: Record<Queue, (i: InvoiceDTO) => boolean> = {
    all: () => true,
    new: (i) => i.stage === "SHEET1" || i.stage === "CAISSE_GMS",
    pending: (i) => !!i.pendingService && (ctrl || i.pendingService === user.service || !mine),
    running: (i) => !i.pendingService && i.sla.status !== "late" && i.sla.status !== "none",
    archive: (i) => i.stage === "ARCHIVE_DECHARGE",
    late: (i) => i.sla.status === "late",
  };

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return scope.filter((i) =>
      queueFn[queue](i) && (!stage || i.stage === stage) &&
      (!s || [i.number, i.clientCode, i.clientName, i.driver, i.lotNumber ?? ""].some((v) => v.toLowerCase().includes(s))));
  }, [scope, q, queue, stage]); // eslint-disable-line

  const sum = (a: InvoiceDTO[]) => a.reduce((s, i) => s + i.balance, 0);
  const late = scope.filter((i) => i.sla.status === "late");
  const toAccept = invoices.filter((i) => i.pendingService && (ctrl || i.pendingService === user.service));
  const stageList = stagesOf(module);
  const title = module === "GMS" ? "Module GMS" : "Clients Divers";

  const selected = filtered.filter((i) => sel.has(i.number));
  const selAcceptable = selected.filter((i) => i.pendingService && (ctrl || i.pendingService === user.service));
  const selLotable = selected.filter((i) => i.stage === "PREPARATION" && !i.pendingService);
  const lotClients = new Set(selLotable.map((i) => i.clientName));
  const toggle = (n: string) => setSel((s) => { const x = new Set(s); x.has(n) ? x.delete(n) : x.add(n); return x; });

  const act = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) => start(async () => {
    const r = await fn();
    r.ok ? (toast("success", r.message ?? "Enregistré"), setSel(new Set())) : toast("error", r.error ?? "Erreur");
  });

  // Chart data
  const stageChart = useMemo(() =>
    stageList
      .map((s) => {
        const rows = scope.filter((i) => i.stage === s);
        return { key: s, name: STAGES[s].label.replace(" · Nouvelles", ""), amount: Math.round(sum(rows)), count: rows.length };
      })
      .filter((d) => d.count > 0),
    [scope, stageList]
  );

  const slaChart = useMemo(() => [
    { name: "Dans les délais", value: scope.filter((i) => i.sla.status === "ok").length, color: "#059669" },
    { name: "Proche limite", value: scope.filter((i) => i.sla.status === "warn").length, color: "#d97706" },
    { name: "SLA dépassé", value: late.length, color: "#e11d48" },
  ], [scope, late.length]);

  const columns = useMemo<ColumnDef<InvoiceDTO>[]>(() => [
    {
      id: "select",
      enableSorting: false,
      enableHiding: false,
      header: () => (
        <input type="checkbox" className="size-3.5 accent-zinc-950"
          checked={filtered.length > 0 && filtered.every((i) => sel.has(i.number))}
          onChange={(e) => setSel(e.target.checked ? new Set(filtered.map((i) => i.number)) : new Set())} />
      ),
      cell: ({ row }) => (
        <input type="checkbox" className="size-3.5 accent-zinc-950"
          checked={sel.has(row.original.number)}
          onClick={(e) => e.stopPropagation()}
          onChange={() => toggle(row.original.number)} />
      ),
    },
    {
      accessorKey: "number",
      header: "N° Facture",
      cell: ({ row }) => {
        const i = row.original;
        return (
          <div className="flex items-center gap-2">
            {i.sla.status === "late" && <span className="size-1.5 shrink-0 rounded-full bg-rose-600" />}
            <div>
              <div className="font-mono text-[12px] font-semibold text-zinc-950">{i.number}</div>
              {i.lotNumber && <div className="text-[10px] font-medium text-teal-700">{i.lotNumber}</div>}
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "date",
      header: "Date / Éch.",
      cell: ({ row }) => (
        <div className="num text-[12px] leading-tight">
          <div className="text-zinc-900">{date(row.original.date)}</div>
          <div className="text-[11px] text-zinc-400">{date(row.original.dueDate)}</div>
        </div>
      ),
    },
    {
      accessorKey: "clientName",
      header: "Client",
      cell: ({ row }) => (
        <div className="max-w-[200px] truncate">
          <div className="truncate text-[13px] font-medium text-zinc-900">{row.original.clientName}</div>
          <div className="text-[11px] text-zinc-400">{row.original.clientCode}</div>
        </div>
      ),
    },
    {
      accessorKey: "driver",
      header: "Chauffeur",
      cell: ({ row }) => <span className="text-[12px] text-zinc-600">{row.original.driver || "—"}</span>,
    },
    {
      accessorKey: "paymentMode",
      header: "Mode",
      cell: ({ row }) => <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-700">{row.original.paymentMode}</span>,
    },
    {
      accessorKey: "balance",
      header: "Solde TND",
      cell: ({ row }) => {
        const i = row.original;
        return (
          <div className="text-right num">
            <div className="text-[13px] font-semibold text-zinc-950">{tnd(i.balance)}</div>
            {i.balance < i.amount && <div className="text-[10px] text-zinc-400 line-through">{tnd(i.amount)}</div>}
          </div>
        );
      },
    },
    ...(module === "GMS" ? [{
      accessorKey: "brvAmount",
      header: "BRV (éditable)",
      cell: ({ row }: { row: { original: InvoiceDTO } }) => {
        const i = row.original;
        const canEditBrv = i.stage === "TRAITEMENT" && !i.pendingService && (ctrl || user.service === i.responsible);
        if (!canEditBrv) return <span className="block text-right text-[12px] text-zinc-500 num">{i.brvAmount != null ? tnd(i.brvAmount) : "—"}</span>;
        const val = brvDraft[i.number] ?? (i.brvAmount != null ? String(i.brvAmount) : "");
        return (
          <input
            value={val}
            placeholder="Saisir BRV…"
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => setBrvDraft((d) => ({ ...d, [i.number]: e.target.value }))}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.stopPropagation();
              const n = Number(val.replace(",", "."));
              if (!Number.isFinite(n) || n < 0) return toast("error", "Montant BRV invalide");
              const ecart = Math.round((i.amount - n) * 1000) / 1000;
              if (ecart === 0) act(() => saveBrv(i.number, n));
              else { setOpenNo(i.number); toast("info", `Écart de ${tnd(ecart)} TND — choisissez Commercial ou Recouvrement`); }
            }}
            className="w-28 rounded border border-zinc-300 bg-white px-2 py-1 text-right text-[12px] font-medium num focus:border-zinc-950 focus:outline-none"
          />
        );
      },
    }] as ColumnDef<InvoiceDTO>[] : []),
    {
      accessorKey: "stage",
      header: module === "DIVERS" ? "Colonne (éditable)" : "Étape",
      cell: ({ row }) => {
        const i = row.original;
        const canInlineMove = module === "DIVERS" && !i.pendingService && (ctrl || user.service === i.responsible);
        if (canInlineMove) {
          return (
            <select
              value={i.stage}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => {
                const next = e.target.value;
                if (next && next !== i.stage) act(() => moveInvoices([i.number], next));
              }}
              className="rounded border border-zinc-200 bg-white px-2 py-1 text-[12px] font-medium text-zinc-800 hover:border-zinc-400 focus:border-zinc-950 focus:outline-none"
            >
              {i.stage === "SHEET1" && <option value="SHEET1">Sheet1 · Nouvelles</option>}
              {DIVERS_COLUMNS.map((c) => <option key={c} value={c}>{STAGES[c].label}</option>)}
            </select>
          );
        }
        return <StageBadge stage={i.stage} />;
      },
    },
    {
      accessorKey: "responsible",
      header: "Responsable",
      cell: ({ row }) => {
        const i = row.original;
        return (
          <div className="text-[12px]">
            {i.pendingService ? (
              <span className="font-medium text-amber-700">{svc(i.responsible)} → {svc(i.pendingService)}</span>
            ) : (
              <span className="text-zinc-700">{svc(i.responsible)}</span>
            )}
          </div>
        );
      },
    },
    {
      id: "sla",
      accessorFn: (r) => r.sla.remainingH ?? 999999,
      header: "Chrono SLA",
      cell: ({ row }) => <SlaPill sla={row.original.sla} pending={!!row.original.pendingService} />,
    },
    {
      id: "action",
      enableSorting: false,
      enableHiding: false,
      header: () => <span className="block text-right">Action</span>,
      cell: ({ row }) => {
        const i = row.original;
        const canAccept = i.pendingService && (ctrl || i.pendingService === user.service);
        const canAct = !i.pendingService && (ctrl || i.responsible === user.service);
        const label = canAccept ? "Accepter" : !canAct ? "Détails"
          : ({ SHEET1: "Dispatcher", CLASSEMENT: "Classer", TRAITEMENT: "Contrôler", CAISSE_GMS: "Transférer", SANS_DOC: "Traiter", ARCHIVE_DECHARGE: "Traiter", ECART_COMMERCIAL: "Régulariser", ECART_RECOUVREMENT: "Régulariser" } as Record<string, string>)[i.stage] ?? "Détails";
        return (
          <div className="text-right" onClick={(e) => canAccept && e.stopPropagation()}>
            {canAccept ? (
              <button disabled={pending} onClick={() => act(() => acceptInvoices([i.number]))} className="btn-success px-2.5 py-1 text-[12px]"><Check className="size-3.5" />Accepter</button>
            ) : (
              <span className={clsx("inline-flex items-center rounded px-2 py-1 text-[12px] font-medium", canAct && label !== "Détails" ? "bg-zinc-100 text-zinc-900 group-hover:bg-zinc-950 group-hover:text-white" : "text-zinc-500")}>
                {label}
              </span>
            )}
          </div>
        );
      },
    },
  ], [filtered, sel, module, ctrl, user.service, pending, brvDraft]); // eslint-disable-line

  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting, columnVisibility },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 50 } },
  });

  const queues: { k: Queue; label: string; n: number }[] = [
    { k: "all", label: "Toutes", n: scope.length },
    { k: "new", label: module === "GMS" ? "Caisse GMS" : "Sheet1", n: scope.filter(queueFn.new).length },
    { k: "pending", label: "À Accepter", n: scope.filter(queueFn.pending).length },
    { k: "running", label: "En cours", n: scope.filter(queueFn.running).length },
    ...(module === "GMS" ? [{ k: "archive" as Queue, label: "Archive 5j", n: scope.filter(queueFn.archive).length }] : []),
    { k: "late", label: "Retards SLA", n: late.length },
  ];

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4">
        <div>
          <div className="flex items-center gap-1.5 text-[12px] text-zinc-500">
            <span>{SERVICES[user.service].label}</span>
            <ChevronRight className="size-3" />
            <span className="font-medium text-zinc-900">{title}</span>
          </div>
          <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-zinc-950">{title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setShowCharts((v) => !v)} className="btn-ghost">
            <BarChart3 className="size-3.5" />{showCharts ? "Masquer graphiques" : "Graphiques"}
          </button>
          <button onClick={() => exportInvoicesXlsx(filtered, title)} className="btn-ghost">
            <FileSpreadsheet className="size-3.5 text-emerald-700" />Export Excel
          </button>
          <button onClick={() => exportInvoicesPdf(filtered, title)} className="btn-ghost">
            <FileText className="size-3.5 text-rose-700" />Export PDF
          </button>
          {(user.service === "CAISSE" || ctrl) && (
            <button onClick={() => setImportOpen(true)} className="btn-primary">
              <UploadCloud className="size-3.5" />Importer Sage X3
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Total en cours" amount={`${tnd(sum(scope))} TND`} count={`${int(scope.length)} factures`} onClick={() => { setQueue("all"); setStage(null); }} />
        <Kpi label="Alertes / SLA dépassé" amount={`${tnd(sum(late))} TND`} count={`${int(late.length)} factures en retard`} tone={late.length > 0 ? "danger" : "neutral"} onClick={() => setQueue("late")} />
        <Kpi label="À accepter (transferts)" amount={`${int(toAccept.length)} factures`} count="En attente d'accusé réception" tone={toAccept.length > 0 ? "warn" : "neutral"} onClick={() => { setMine(false); setQueue("pending"); }} />
        <Kpi label="Payées Sage X3 (jour)" amount={`− ${tnd(paidToday.amount)} TND`} count={`${int(paidToday.count)} factures clôturées`} tone="success" />
      </div>

      {/* Clean Financial Charts */}
      {showCharts && (
        <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
          <div className="card p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-[13px] font-semibold text-zinc-950">Exposition par étape (TND)</h2>
                <p className="text-[11px] text-zinc-500">Montant restant dû par étape active · cliquez une barre pour filtrer</p>
              </div>
              <span className="text-[12px] font-medium text-zinc-500 num">{tnd(sum(scope))} TND</span>
            </div>
            <div className="h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stageChart} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f4f4f5" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#71717a" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#71717a" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} width={42} />
                  <Tooltip
                    cursor={{ fill: "#f4f4f5" }}
                    contentStyle={{ borderRadius: 6, border: "1px solid #e4e4e7", fontSize: 12 }}
                    formatter={(v) => [`${tnd(Number(v ?? 0))} TND`, "Solde"]}
                  />
                  <Bar dataKey="amount" radius={[4, 4, 0, 0]} maxBarSize={38} onClick={(d) => d?.key && setStage(stage === d.key ? null : String(d.key))}>
                    {stageChart.map((d) => (
                      <Cell key={d.key} cursor="pointer" fill={stage === d.key ? "#09090b" : "#3f3f46"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card p-4">
            <div className="mb-3">
              <h2 className="text-[13px] font-semibold text-zinc-950">Santé des délais SLA</h2>
              <p className="text-[11px] text-zinc-500">Répartition du portefeuille actif</p>
            </div>
            <div className="h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={slaChart} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f4f4f5" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: "#71717a" }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "#3f3f46" }} axisLine={false} tickLine={false} width={104} />
                  <Tooltip cursor={{ fill: "#f4f4f5" }} contentStyle={{ borderRadius: 6, border: "1px solid #e4e4e7", fontSize: 12 }} />
                  <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={24}>
                    {slaChart.map((d) => <Cell key={d.name} fill={d.color} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* GMS Lots Panel */}
      {module === "GMS" && (
        <div className="card overflow-hidden">
          <button onClick={() => setShowLots((v) => !v)} className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-zinc-50/70">
            <div className="flex items-center gap-2.5">
              <Boxes className="size-4 text-zinc-600" />
              <span className="text-[13px] font-semibold text-zinc-950">Dossiers Globaux de paiement (Lots)</span>
              <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium text-zinc-600 num">{lots.filter((l) => l.status !== "IMPUTE").length} actifs</span>
            </div>
            <ChevronRight className={clsx("size-4 text-zinc-400 transition", showLots && "rotate-90")} />
          </button>
          {showLots && (
            <div className="scroll-thin flex gap-3 overflow-x-auto border-t border-zinc-200 bg-zinc-50/60 p-4">
              {lots.length === 0 && <div className="py-4 text-[13px] text-zinc-500">Aucun dossier global. Sélectionnez des factures en Préparation d&apos;un même client pour créer un lot.</div>}
              {lots.map((l) => {
                const days = Math.floor((Date.now() - +new Date(l.createdAt)) / 864e5);
                return (
                  <div key={l.id} className="w-72 shrink-0 rounded-md border border-zinc-200 bg-white p-3.5">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-mono text-[13px] font-semibold text-zinc-950">{l.number}</div>
                        <div className="text-[12px] text-zinc-600">{l.client}</div>
                      </div>
                      <span className={clsx("rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase",
                        l.status === "ENVOYE" ? "border-sky-200 bg-sky-50 text-sky-800" : l.status === "REGLE" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-zinc-200 bg-zinc-100 text-zinc-600")}>
                        {l.status === "ENVOYE" ? "Envoyé" : l.status === "REGLE" ? "Réglé" : "Imputé"}
                      </span>
                    </div>
                    <div className="mt-2.5 text-lg font-semibold text-zinc-950 num">{tnd(l.total)} <span className="text-xs font-normal text-zinc-400">TND</span></div>
                    <div className="text-[11px] text-zinc-500">{l.count} factures · {date(l.createdAt)} {l.status === "ENVOYE" && `· J+${days}/45`}</div>
                    <div className="mt-3 flex gap-1.5">
                      <button onClick={() => exportLotPdf(l)} className="btn-ghost flex-1 py-1 text-[12px]"><Download className="size-3" />PDF</button>
                      <button onClick={() => exportLotXlsx(l)} className="btn-ghost flex-1 py-1 text-[12px]"><Download className="size-3" />Excel</button>
                    </div>
                    {l.status === "ENVOYE" && (ctrl || user.service === "PREPARATION") && (
                      <button disabled={pending} onClick={() => act(() => markLotPaid(l.id))} className="btn-success mt-2 w-full py-1 text-[12px]"><Check className="size-3.5" />Règlement reçu → Imputation</button>
                    )}
                    {l.status === "REGLE" && (ctrl || user.service === "IMPUTATION") && (
                      l.pending > 0
                        ? <button disabled={pending} onClick={() => act(() => acceptLot(l.id))} className="btn-primary mt-2 w-full py-1 text-[12px]"><UserCheck className="size-3.5" />Accepter le lot ({l.pending})</button>
                        : <button disabled={pending} onClick={() => act(() => confirmImputation(l.id))} className="btn-primary mt-2 w-full py-1 text-[12px]"><Check className="size-3.5" />Confirmer imputation Sage X3</button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Excel-like Data Grid */}
      <div className="card overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 px-3 py-2.5">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-zinc-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrer par N° Facture, client, code, chauffeur, lot…" className="input pl-8" />
          </div>

          {!ctrl && (
            <label className="flex cursor-pointer select-none items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-[12px] font-medium text-zinc-700 hover:bg-zinc-50">
              <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} className="size-3.5 accent-zinc-950" />
              Mon service
            </label>
          )}

          <button onClick={() => setDense((d) => !d)} className="btn-ghost px-2.5" title="Densité">
            {dense ? <Rows4 className="size-3.5" /> : <Rows3 className="size-3.5" />}
            <span className="hidden sm:inline">{dense ? "Compact" : "Confort"}</span>
          </button>

          <div className="relative">
            <button onClick={() => setColMenu((v) => !v)} className="btn-ghost px-2.5">
              <Columns3 className="size-3.5" />Colonnes
            </button>
            {colMenu && (
              <div className="absolute right-0 z-30 mt-1.5 w-48 rounded-md border border-zinc-200 bg-white p-1.5 shadow-lg">
                {table.getAllLeafColumns().filter((c) => c.getCanHide()).map((col) => (
                  <label key={col.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-[12px] text-zinc-700 hover:bg-zinc-50">
                    <input type="checkbox" checked={col.getIsVisible()} onChange={col.getToggleVisibilityHandler()} className="size-3.5 accent-zinc-950" />
                    {typeof col.columnDef.header === "string" ? col.columnDef.header : col.id}
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Queue Tabs */}
        <div className="scroll-thin flex items-center gap-1 overflow-x-auto border-b border-zinc-200 bg-zinc-50/70 px-3 py-1.5">
          {queues.map((x) => (
            <button key={x.k} onClick={() => setQueue(x.k)}
              className={clsx("flex shrink-0 items-center gap-1.5 rounded px-2.5 py-1 text-[12px] font-medium transition",
                queue === x.k ? (x.k === "late" ? "bg-rose-600 text-white" : "bg-zinc-950 text-white") : "text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-950")}>
              {x.label}
              <span className={clsx("rounded px-1 text-[11px] num", queue === x.k ? "bg-white/20" : x.k === "late" && x.n ? "bg-rose-100 text-rose-700" : "bg-zinc-200/80 text-zinc-700")}>{x.n}</span>
            </button>
          ))}
          <div className="mx-1 h-4 w-px bg-zinc-200" />
          <select value={stage ?? ""} onChange={(e) => setStage(e.target.value || null)}
            className="rounded border border-zinc-200 bg-white px-2 py-1 text-[12px] font-medium text-zinc-700 focus:border-zinc-950 focus:outline-none">
            <option value="">Toutes les étapes ({scope.length})</option>
            {stageList.map((s) => (
              <option key={s} value={s}>{STAGES[s].label} ({scope.filter((i) => i.stage === s).length})</option>
            ))}
          </select>
        </div>

        {/* Bulk Action Bar */}
        {selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 bg-zinc-950 px-4 py-2 text-[12px] text-white">
            <span className="font-semibold">{selected.length} sélectionnée(s)</span>
            <span className="text-zinc-400 num">· {tnd(sum(selected))} TND</span>
            <div className="ml-auto flex gap-2">
              {selAcceptable.length > 0 && (
                <button disabled={pending} onClick={() => act(() => acceptInvoices(selAcceptable.map((i) => i.number)))} className="btn-success py-1 text-[12px]"><Check className="size-3.5" />Accepter ({selAcceptable.length})</button>
              )}
              {module === "GMS" && selLotable.length > 0 && (ctrl || user.service === "PREPARATION") && (
                <button disabled={pending || lotClients.size > 1} onClick={() => act(() => createLot(selLotable.map((i) => i.number)))} className="btn bg-white py-1 text-[12px] text-zinc-950 hover:bg-zinc-200">
                  <Package className="size-3.5" />{lotClients.size > 1 ? "Clients multiples" : `Créer un Dossier Global (${selLotable.length})`}
                </button>
              )}
              <button onClick={() => setSel(new Set())} className="px-2 text-zinc-400 hover:text-white">Effacer</button>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="scroll-thin max-h-[620px] overflow-auto">
          <table className="w-full border-collapse text-left">
            <thead className="sticky top-0 z-10 bg-zinc-50 shadow-[inset_0_-1px_0_#e4e4e7]">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((h) => {
                    const sorted = h.column.getIsSorted();
                    return (
                      <th key={h.id}
                        onClick={h.column.getCanSort() ? h.column.getToggleSortingHandler() : undefined}
                        className={clsx("whitespace-nowrap border-r border-zinc-200/70 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 last:border-r-0",
                          h.column.getCanSort() && "cursor-pointer select-none hover:bg-zinc-100 hover:text-zinc-900")}>
                        <div className={clsx("flex items-center gap-1", h.id === "balance" || h.id === "brvAmount" ? "justify-end" : "")}>
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          {h.column.getCanSort() && (
                            sorted === "asc" ? <ArrowUp className="size-3 text-zinc-950" />
                              : sorted === "desc" ? <ArrowDown className="size-3 text-zinc-950" />
                              : <ArrowUpDown className="size-3 text-zinc-300" />
                          )}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-zinc-100 bg-white">
              {table.getRowModel().rows.map((row) => {
                const i = row.original;
                return (
                  <tr key={row.id} onClick={() => setOpenNo(i.number)}
                    className={clsx("group cursor-pointer transition-colors hover:bg-zinc-50",
                      sel.has(i.number) && "bg-zinc-100/80",
                      i.sla.status === "late" && "bg-rose-50/40 hover:bg-rose-50/70")}>
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className={clsx("border-r border-zinc-100 px-3 last:border-r-0", dense ? "py-1.5" : "py-2.5")}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && <Empty title="Aucune facture" text="Modifiez vos filtres ou importez le dernier export Sage X3." />}
        </div>

        {/* Spreadsheet Footer / Summary + Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 bg-zinc-50/80 px-4 py-2 text-[12px] text-zinc-600">
          <div className="flex items-center gap-4 num">
            <span><b>{int(filtered.length)}</b> lignes</span>
            <span>Total affiché : <b className="text-zinc-950">{tnd(sum(filtered))} TND</b></span>
          </div>
          <div className="flex items-center gap-2">
            <select value={table.getState().pagination.pageSize} onChange={(e) => table.setPageSize(Number(e.target.value))}
              className="rounded border border-zinc-200 bg-white px-2 py-1 text-[12px]">
              {[25, 50, 100, 500].map((n) => <option key={n} value={n}>{n} / page</option>)}
            </select>
            <span className="num">Page {table.getState().pagination.pageIndex + 1} / {Math.max(1, table.getPageCount())}</span>
            <button onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} className="btn-ghost px-2 py-1 text-[12px]">Préc.</button>
            <button onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} className="btn-ghost px-2 py-1 text-[12px]">Suiv.</button>
          </div>
        </div>
      </div>

      <InvoiceDrawer inv={open} user={user} onClose={() => setOpenNo(null)} />
      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
}

function Kpi({ label, amount, count, tone = "neutral", onClick }: { label: string; amount: string; count: string; tone?: "neutral" | "danger" | "warn" | "success"; onClick?: () => void }) {
  return (
    <button onClick={onClick}
      className={clsx("card p-4 text-left transition hover:border-zinc-300",
        tone === "danger" && "border-rose-200 bg-rose-50/30",
        tone === "warn" && "border-amber-200 bg-amber-50/30")}>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{label}</div>
      <div className={clsx("mt-1.5 text-2xl font-semibold tracking-tight num",
        tone === "danger" ? "text-rose-700" : tone === "success" ? "text-emerald-700" : "text-zinc-950")}>{amount}</div>
      <div className="mt-0.5 text-[12px] text-zinc-500 num">{count}</div>
    </button>
  );
}
