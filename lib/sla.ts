export type Rule = { key: string; label: string; kind: string; slaHours: number; capacity: number };
export type SlaStatus = "ok" | "warn" | "late" | "none";
export type Sla = { limitH: number | null; elapsedH: number; remainingH: number | null; pct: number; status: SlaStatus };

export function computeSla(stage: string, responsible: string, slaStart: Date, rules: Record<string, Rule>, now = Date.now()): Sla {
  const elapsedH = (now - slaStart.getTime()) / 3.6e6;
  if (stage === "IMPUTE") return { limitH: null, elapsedH, remainingH: null, pct: 0, status: "none" };
  const rule = rules[stage] ?? rules[responsible];
  if (!rule || !rule.slaHours) return { limitH: null, elapsedH, remainingH: null, pct: 0, status: "none" };
  const limitH = rule.slaHours;
  const remainingH = limitH - elapsedH;
  const pct = Math.min(100, (elapsedH / limitH) * 100);
  return { limitH, elapsedH, remainingH, pct, status: remainingH < 0 ? "late" : pct >= 75 ? "warn" : "ok" };
}
