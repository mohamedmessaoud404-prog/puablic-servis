import { isEscalatedToUser, isInScope } from './scope';
import type { Area, Ticket, User } from './types';

export type PermissionAction =
  | 'ticket.view'
  | 'ticket.assign'
  | 'ticket.changeStatus'
  | 'ticket.reject'
  | 'ticket.reroute'
  | 'ticket.changeUrgency'
  | 'ticket.publicComment'
  | 'ticket.internalNote'
  | 'admin.manage';

export function can(
  user: User | null,
  action: PermissionAction,
  ticket?: Ticket,
  areas: Area[] = []
): boolean {
  if (!user || !user.active) return false;

  if (action === 'admin.manage') {
    return user.role === 'platform_admin';
  }

  if (user.role === 'platform_admin') {
    // Admin can view in moderation context, does not perform operations actions
    return action === 'ticket.view';
  }

  if (ticket && areas.length > 0 && !isInScope(user, ticket, areas)) {
    return false;
  }

  switch (action) {
    case 'ticket.view':
      return true;
    case 'ticket.assign':
    case 'ticket.reject':
    case 'ticket.reroute':
      return user.role === 'service_manager' || user.role === 'commune_official';
    case 'ticket.changeStatus':
      return (
        user.role === 'service_agent' ||
        user.role === 'service_manager' ||
        user.role === 'commune_official'
      );
    case 'ticket.changeUrgency':
      return (
        user.role === 'service_manager' ||
        user.role === 'commune_official' ||
        user.role === 'daira_official' ||
        user.role === 'wilaya_official' ||
        user.role === 'ministry'
      );
    case 'ticket.publicComment':
      if (
        user.role === 'service_agent' ||
        user.role === 'service_manager' ||
        user.role === 'commune_official'
      ) {
        return true;
      }
      if (
        user.role === 'daira_official' ||
        user.role === 'wilaya_official' ||
        user.role === 'ministry'
      ) {
        return ticket ? isEscalatedToUser(user, ticket, areas) : true;
      }
      return false;
    case 'ticket.internalNote':
      return true;
    default:
      return false;
  }
}
