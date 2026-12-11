import { computeAgeHours, computeOverdueHours, isTicketOverdue } from './deadline';
import type { Ticket, TicketComputed, Urgency } from './types';

const URGENCY_WEIGHT: Record<Urgency, number> = {
  critical: 100,
  high: 60,
  medium: 30,
  low: 10,
};

export function computePriorityScore(
  ticket: Ticket,
  nowIso: string
): number {
  const ageHours = computeAgeHours(ticket, nowIso);
  const overdue = isTicketOverdue(ticket, nowIso);
  return (
    URGENCY_WEIGHT[ticket.urgency] +
    Math.min(ticket.reportCount, 50) * 2 +
    Math.min(ageHours / 24, 30) +
    (overdue ? 40 : 0)
  );
}

export function computeTicketMeta(ticket: Ticket, nowIso: string): TicketComputed {
  return {
    isOverdue: isTicketOverdue(ticket, nowIso),
    overdueHours: computeOverdueHours(ticket, nowIso),
    ageHours: computeAgeHours(ticket, nowIso),
    priorityScore: computePriorityScore(ticket, nowIso),
  };
}
