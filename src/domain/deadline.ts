import { STATUS_OPEN } from './constants';
import type { Category, PlatformRules, Ticket, Urgency } from './types';

export function computeDeadlineAt(
  createdAtIso: string,
  urgency: Urgency,
  category: Category | undefined,
  rules: PlatformRules
): string {
  const createdMs = Date.parse(createdAtIso);
  const hours =
    urgency === 'critical'
      ? rules.criticalDeadlineHours
      : (category?.deadlineHours ?? 10 * 24);
  return new Date(createdMs + hours * 3600 * 1000).toISOString();
}

export function recomputeDeadlineOnUrgencyChange(
  ticket: Ticket,
  newUrgency: Urgency,
  nowIso: string,
  category: Category | undefined,
  rules: PlatformRules
): string {
  const fromCreation = computeDeadlineAt(ticket.createdAt, newUrgency, category, rules);
  if (newUrgency === 'critical') {
    const candidateFromNow = new Date(
      Date.parse(nowIso) + rules.criticalDeadlineHours * 3600 * 1000
    ).toISOString();
    // Min of current deadline and new critical window (from creation or now, whichever tighter without instantaneously expiring an old ticket unfairly if already within current deadline)
    const minMs = Math.min(
      Date.parse(ticket.deadlineAt),
      Math.max(Date.parse(fromCreation), Date.parse(candidateFromNow) > Date.parse(ticket.deadlineAt) ? Date.parse(ticket.deadlineAt) : Date.parse(candidateFromNow))
    );
    return new Date(minMs).toISOString();
  }
  return fromCreation;
}

export function isTicketOverdue(ticket: Ticket, nowIso: string): boolean {
  if (!STATUS_OPEN.includes(ticket.status)) return false;
  return Date.parse(nowIso) > Date.parse(ticket.deadlineAt);
}

export function computeOverdueHours(ticket: Ticket, nowIso: string): number {
  if (!isTicketOverdue(ticket, nowIso)) return 0;
  const diffMs = Date.parse(nowIso) - Date.parse(ticket.deadlineAt);
  return Math.max(0, Math.round((diffMs / (3600 * 1000)) * 10) / 10);
}

export function computeAgeHours(ticket: Ticket, nowIso: string): number {
  const diffMs = Math.max(0, Date.parse(nowIso) - Date.parse(ticket.createdAt));
  return Math.round((diffMs / (3600 * 1000)) * 10) / 10;
}
