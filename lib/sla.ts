export type Rule = { key: string; label: string; slaDays: number; capacity: number };
export type SlaStatus = "ok" | "warn" | "late" | "waived" | "done";
export type Sla = {
  limitDays: number | null;
  elapsedDays: number;
  remainingDays: number | null;
  pct: number;
  status: SlaStatus;
  label: string;
};

export function computeSla(
  input: {
    department: string;
    status: string;
    deptEnteredAt: Date;
    waiverStatus: string;
    waiverDueDate: Date | null;
    countdownStart: Date | null;
    countdownDays: number;
  },
  rules: Record<string, Rule>,
  now = Date.now()
): Sla {
  if (input.status === "PAID_SETTLED") {
    return { limitDays: null, elapsedDays: 0, remainingDays: null, pct: 0, status: "done", label: "Soldée" };
  }

  // Approved Commercial Waiver unblocks overdue alerts (uses waiverDueDate if provided)
  if (input.waiverStatus === "APPROVED") {
    if (input.waiverDueDate) {
      const rem = (input.waiverDueDate.getTime() - now) / 864e5;
      return {
        limitDays: null,
        elapsedDays: 0,
        remainingDays: rem,
        pct: rem < 0 ? 100 : Math.max(5, Math.min(95, 100 - (rem / 30) * 100)),
        status: rem < 0 ? "late" : "waived",
        label: rem < 0 ? `Éch. dérogation +${Math.ceil(-rem)}j` : `Dérogation · J-${Math.ceil(rem)}`,
      };
    }
    return { limitDays: null, elapsedDays: 0, remainingDays: null, pct: 0, status: "waived", label: "Dérogation active" };
  }

  // Step 6 Payment Prep 15-day countdown (once statement is dispatched)
  if (input.department === "PAYMENT_PREP" && input.countdownStart) {
    const limitDays = input.countdownDays || 15;
    const elapsedDays = (now - input.countdownStart.getTime()) / 864e5;
    const remainingDays = limitDays - elapsedDays;
    const pct = Math.min(100, Math.max(4, (elapsedDays / limitDays) * 100));
    const status: SlaStatus = remainingDays < 0 ? "late" : pct >= 75 ? "warn" : "ok";
    return {
      limitDays,
      elapsedDays,
      remainingDays,
      pct,
      status,
      label: remainingDays < 0 ? `15j dépassé (+${Math.ceil(-remainingDays)}j)` : `Reste ${Math.ceil(remainingDays)}j / ${limitDays}j`,
    };
  }

  const rule = rules[input.department];
  if (!rule || !rule.slaDays) {
    return { limitDays: null, elapsedDays: 0, remainingDays: null, pct: 0, status: "ok", label: "En cours" };
  }

  const limitDays = rule.slaDays;
  const elapsedDays = (now - input.deptEnteredAt.getTime()) / 864e5;
  const remainingDays = limitDays - elapsedDays;
  const pct = Math.min(100, Math.max(4, (elapsedDays / limitDays) * 100));
  const status: SlaStatus = remainingDays < 0 ? "late" : pct >= 75 ? "warn" : "ok";
  return {
    limitDays,
    elapsedDays,
    remainingDays,
    pct,
    status,
    label: remainingDays < 0 ? `Retard +${Math.ceil(-remainingDays)}j` : `Reste ${Math.max(0, Math.ceil(remainingDays))}j / ${limitDays}j`,
  };
}
