const nf = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const nf0 = new Intl.NumberFormat("fr-FR");

export const tnd = (n: number | null | undefined) => (n == null ? "—" : nf.format(n).replace(/\u202f|\u00a0/g, " "));
export const tndFull = (n: number | null | undefined) => `${tnd(n)} TND`;
export const int = (n: number) => nf0.format(n).replace(/\u202f|\u00a0/g, " ");

export const date = (d: string | Date | null | undefined) =>
  d ? new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—";

export const dateTime = (d: string | Date | null | undefined) =>
  d ? new Date(d).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

export function duration(hours: number) {
  const h = Math.abs(hours);
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`;
  if (h < 24) return `${Math.round(h)} h`;
  const d = Math.floor(h / 24);
  const r = Math.round(h - d * 24);
  return r ? `${d}j ${r}h` : `${d}j`;
}

export const slaLabel = (h: number) => (h % 24 === 0 ? `${h / 24}j` : `${h}h`);

/** Y-axis formatter displaying exact TND values below 1 000 instead of rounding to "0k" */
export function formatAxisTnd(v: number): string {
  if (!Number.isFinite(v) || v === 0) return "0";
  const abs = Math.abs(v);
  if (abs >= 1000) {
    const k = v / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return String(Math.round(v));
}
