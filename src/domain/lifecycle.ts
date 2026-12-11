import type { I18nText, TicketStatus } from './types';

export const ALLOWED_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  new: ['assigned', 'rejected', 'in_progress'],
  assigned: ['in_progress', 'rejected'],
  in_progress: ['resolved'],
  reopened: ['in_progress', 'assigned'],
  resolved: ['closed', 'reopened'],
  rejected: [],
  closed: [],
};

export function canTransition(from: TicketStatus, to: TicketStatus): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function validateTransition(input: {
  from: TicketStatus;
  to: TicketStatus;
  proofPhotoUrl?: string | null;
  rejectionReason?: I18nText | null;
}): { ok: true } | { ok: false; field: string; message: string } {
  if (!canTransition(input.from, input.to)) {
    return {
      ok: false,
      field: 'status',
      message: `Transition from ${input.from} to ${input.to} is not allowed`,
    };
  }
  if (input.to === 'resolved' && !input.proofPhotoUrl) {
    return {
      ok: false,
      field: 'proofPhotoUrl',
      message: 'A proof-of-fix photo is required to resolve a ticket.',
    };
  }
  if (input.to === 'rejected') {
    const fr = input.rejectionReason?.fr?.trim();
    const ar = input.rejectionReason?.ar?.trim();
    if (!fr && !ar) {
      return {
        ok: false,
        field: 'rejectionReason',
        message: 'A public rejection reason is required.',
      };
    }
  }
  return { ok: true };
}
