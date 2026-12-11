import type { Area, EscalationLevel, Role, Ticket, User } from './types';

export function getAreaPath(areaId: string, areas: Area[]): Area[] {
  const byId = new Map(areas.map((a) => [a.id, a]));
  const path: Area[] = [];
  let cur = byId.get(areaId);
  while (cur) {
    path.unshift(cur);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return path;
}

export function getDescendantAreaIds(rootAreaId: string, areas: Area[]): Set<string> {
  const result = new Set<string>([rootAreaId]);
  let added = true;
  while (added) {
    added = false;
    for (const area of areas) {
      if (area.parentId && result.has(area.parentId) && !result.has(area.id)) {
        result.add(area.id);
        added = true;
      }
    }
  }
  return result;
}

export function getChildAreas(parentAreaId: string, areas: Area[]): Area[] {
  return areas.filter((a) => a.parentId === parentAreaId && a.active);
}

export function roleToEscalationLevel(role: Role): EscalationLevel | null {
  switch (role) {
    case 'service_agent':
    case 'service_manager':
      return 'service';
    case 'commune_official':
      return 'commune';
    case 'daira_official':
      return 'daira';
    case 'wilaya_official':
      return 'wilaya';
    case 'ministry':
      return 'ministry';
    default:
      return null;
  }
}

export function isAreaInUserScope(user: User, areaId: string, areas: Area[]): boolean {
  if (user.role === 'platform_admin' || user.role === 'ministry') return true;
  const descendants = getDescendantAreaIds(user.areaId, areas);
  return descendants.has(areaId);
}

export function isInScope(user: User, ticket: Ticket, areas: Area[]): boolean {
  switch (user.role) {
    case 'platform_admin':
      return true;
    case 'service_agent':
      return ticket.assigneeId === user.id;
    case 'service_manager':
      return ticket.serviceId === user.serviceId;
    case 'commune_official':
      return ticket.communeId === user.areaId;
    case 'daira_official':
    case 'wilaya_official':
    case 'ministry': {
      const allowedAreas = getDescendantAreaIds(user.areaId, areas);
      return allowedAreas.has(ticket.communeId);
    }
  }
}

export function isEscalatedToUser(user: User, ticket: Ticket, areas: Area[]): boolean {
  if (!isInScope(user, ticket, areas)) return false;
  const lvl = roleToEscalationLevel(user.role);
  if (!lvl) return false;
  if (user.role === 'commune_official') {
    return (
      ticket.escalationLevel === 'commune' ||
      ticket.escalationLevel === 'daira' ||
      ticket.escalationLevel === 'wilaya' ||
      ticket.escalationLevel === 'ministry'
    );
  }
  if (user.role === 'daira_official') {
    return (
      ticket.escalationLevel === 'daira' ||
      ticket.escalationLevel === 'wilaya' ||
      ticket.escalationLevel === 'ministry'
    );
  }
  if (user.role === 'wilaya_official') {
    return ticket.escalationLevel === 'wilaya' || ticket.escalationLevel === 'ministry';
  }
  return ticket.escalationLevel === lvl;
}
