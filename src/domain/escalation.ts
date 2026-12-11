import { ESCALATION_LADDER, STATUS_OPEN } from './constants';
import type { Activity, Category, EscalationLevel, PlatformRules, Ticket } from './types';

export function nextEscalationLevel(level: EscalationLevel): EscalationLevel | null {
  const idx = ESCALATION_LADDER.indexOf(level);
  if (idx === -1 || idx >= ESCALATION_LADDER.length - 1) return null;
  return ESCALATION_LADDER[idx + 1];
}

export function findLastEscalationAt(ticket: Ticket, activities: Activity[]): string {
  const esc = activities
    .filter((a) => a.ticketId === ticket.id && a.type === 'escalated')
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return esc[0]?.at ?? ticket.deadlineAt;
}

export function evaluateEscalations(
  tickets: Ticket[],
  activities: Activity[],
  categories: Category[],
  rules: PlatformRules,
  nowIso: string
): Array<{ ticketId: string; from: EscalationLevel; to: EscalationLevel }> {
  const nowMs = Date.parse(nowIso);
  const results: Array<{ ticketId: string; from: EscalationLevel; to: EscalationLevel }> = [];

  for (const ticket of tickets) {
    if (!STATUS_OPEN.includes(ticket.status)) continue;
    if (nowMs <= Date.parse(ticket.deadlineAt)) continue;

    let currentLevel = ticket.escalationLevel;
    const cat = categories.find((c) => c.id === ticket.category);
    const stepHours =
      ticket.urgency === 'critical'
        ? rules.criticalDeadlineHours
        : Math.max(24, Math.round((cat?.deadlineHours ?? 72) / 2));

    const lastEscMs = Date.parse(findLastEscalationAt(ticket, activities));
    const hoursSinceLast = (nowMs - lastEscMs) / (3600 * 1000);

    // At least one step if past deadline and currently at 'service', or stepHours elapsed since last escalation
    const shouldStep =
      (currentLevel === 'service' && nowMs > Date.parse(ticket.deadlineAt)) ||
      hoursSinceLast >= stepHours;

    if (!shouldStep) continue;

    // Advance up to the number of steps warranted by elapsed time (bounded)
    const stepsToTake =
      currentLevel === 'service'
        ? 1 + Math.floor(Math.max(0, (nowMs - Date.parse(ticket.deadlineAt)) / (3600 * 1000)) / stepHours)
        : Math.floor(hoursSinceLast / stepHours);

    let targetLevel = currentLevel;
    for (let i = 0; i < Math.max(1, stepsToTake); i++) {
      if (!rules.escalationEnabled[targetLevel]) break;
      const next = nextEscalationLevel(targetLevel);
      if (!next) break;
      targetLevel = next;
    }

    if (targetLevel !== currentLevel) {
      results.push({ ticketId: ticket.id, from: currentLevel, to: targetLevel });
    }
  }

  return results;
}
