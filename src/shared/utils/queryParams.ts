import type { TicketFilters } from '@/data/api';
import type { CategoryId, TicketStatus, Urgency } from '@/domain/types';

export function parseTicketFilters(params: URLSearchParams): TicketFilters {
  const q = params.get('q') ?? undefined;
  const statusRaw = params.get('status');
  const categoryRaw = params.get('category');
  const urgencyRaw = params.get('urgency');
  const areaId = params.get('area') ?? undefined;
  const serviceId = params.get('service') ?? undefined;
  const from = params.get('from') ?? undefined;
  const to = params.get('to') ?? undefined;
  const overdueOnly = params.get('overdue') === '1' ? true : undefined;
  const escalatedOnly = params.get('escalated') === '1' ? true : undefined;
  const sort = (params.get('sort') as TicketFilters['sort']) || 'priority';
  const dir = (params.get('dir') as TicketFilters['dir']) || 'desc';
  const page = Number(params.get('page')) || 1;
  const pageSize = Number(params.get('pageSize')) || 25;

  return {
    q,
    status: statusRaw ? (statusRaw.split(',').filter(Boolean) as TicketStatus[]) : undefined,
    category: categoryRaw ? (categoryRaw.split(',').filter(Boolean) as CategoryId[]) : undefined,
    urgency: urgencyRaw ? (urgencyRaw.split(',').filter(Boolean) as Urgency[]) : undefined,
    areaId,
    serviceId,
    from,
    to,
    overdueOnly,
    escalatedOnly,
    sort,
    dir,
    page,
    pageSize,
  };
}

export function buildQueryParams(filters: TicketFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q?.trim()) params.set('q', filters.q.trim());
  if (filters.status && filters.status.length > 0) params.set('status', filters.status.join(','));
  if (filters.category && filters.category.length > 0) {
    params.set('category', filters.category.join(','));
  }
  if (filters.urgency && filters.urgency.length > 0) {
    params.set('urgency', filters.urgency.join(','));
  }
  if (filters.areaId) params.set('area', filters.areaId);
  if (filters.serviceId) params.set('service', filters.serviceId);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.overdueOnly) params.set('overdue', '1');
  if (filters.escalatedOnly) params.set('escalated', '1');
  if (filters.sort && filters.sort !== 'priority') params.set('sort', filters.sort);
  if (filters.dir && filters.dir !== 'desc') params.set('dir', filters.dir);
  if (filters.page && filters.page > 1) params.set('page', String(filters.page));
  if (filters.pageSize && filters.pageSize !== 25) {
    params.set('pageSize', String(filters.pageSize));
  }
  return params;
}
