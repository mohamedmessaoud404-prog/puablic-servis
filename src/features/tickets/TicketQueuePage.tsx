import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { List, MapPin, Search, X } from 'lucide-react';
import { useMockClock } from '@/app/providers/ClockProvider';
import { useSession } from '@/app/providers/SessionProvider';
import type { TicketFilters } from '@/data/api';
import { ALL_STATUSES, CATEGORIES, URGENCY_ORDER } from '@/domain/constants';
import type {
  CategoryId,
  TicketStatus,
  Urgency,
} from '@/domain/types';
import { t18 } from '@/i18n';
import { CategoryIcon } from '@/shared/components/CategoryIcon';
import { EscalatedBadge } from '@/shared/components/EscalatedBadge';
import { OverdueLabel } from '@/shared/components/OverdueLabel';
import { EmptyState, ErrorState, TableSkeleton } from '@/shared/components/StateViews';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { TicketMap } from '@/shared/components/TicketMap';
import { UrgencyBadge } from '@/shared/components/UrgencyBadge';
import { useApiQuery } from '@/shared/hooks/useApiQuery';
import { useDebounce } from '@/shared/hooks/useDebounce';
import { formatCompactDuration } from '@/shared/utils/formatters';
import { buildQueryParams, parseTicketFilters } from '@/shared/utils/queryParams';
import { stableKey } from '@/shared/utils/stableKey';

export function TicketQueuePage() {
  const { user, areas, services } = useSession();
  const { nowIso } = useMockClock();
  const { t, i18n } = useTranslation('tickets');
  const { t: tc } = useTranslation('common');
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const filters = useMemo(() => parseTicketFilters(searchParams), [searchParams]);
  const [searchInput, setSearchInput] = useState(filters.q ?? '');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');

  useEffect(() => {
    setSearchInput(filters.q ?? '');
  }, [filters.q]);

  useEffect(() => {
    if ((debouncedSearch || undefined) !== (filters.q || undefined)) {
      updateFilters({ q: debouncedSearch || undefined, page: 1 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  function updateFilters(patch: Partial<TicketFilters>) {
    const next: TicketFilters = { ...filters, ...patch };
    setSearchParams(buildQueryParams(next), { replace: true });
  }

  function clearFilters() {
    setSearchInput('');
    setSearchParams(
      filters.areaId ? buildQueryParams({ areaId: filters.areaId }) : new URLSearchParams(),
      { replace: true }
    );
  }

  const areaById = useMemo(() => new Map(areas.map((a) => [a.id, a])), [areas]);
  const serviceById = useMemo(() => new Map(services.map((s) => [s.id, s])), [services]);

  const queryKey = `tickets-${user?.id}-${stableKey(filters)}`;
  const ticketsQuery = useApiQuery(
    queryKey,
    (api) => api.listTickets(filters),
    Boolean(user)
  );

  const now = nowIso();
  const canFilterEscalated =
    user &&
    ['commune_official', 'daira_official', 'wilaya_official', 'ministry'].includes(
      user.role
    );

  const data = ticketsQuery.data;
  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? 25;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / pageSize)) : 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold tracking-tight text-[#0F2A22]">
          {t('queue.title')}
        </h1>

        <div className="inline-flex rounded-lg border border-[#E2DDD1] bg-white p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              viewMode === 'list'
                ? 'bg-[#0F2A22] text-white'
                : 'text-[#5B6661] hover:text-[#111C18]'
            }`}
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tc('actions.listView')}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              viewMode === 'map'
                ? 'bg-[#0F2A22] text-white'
                : 'text-[#5B6661] hover:text-[#111C18]'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tc('actions.mapView')}</span>
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="rounded-lg border border-[#E2DDD1] bg-white p-3.5 space-y-3">
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search
              className="pointer-events-none absolute top-2.5 start-3 h-4 w-4 text-[#5B6661]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t('queue.searchPlaceholder')}
              className="h-9 w-full rounded-md border border-[#E2DDD1] bg-white ps-9 pe-3 text-xs text-[#111C18] placeholder:text-[#8A948F] focus-visible:outline-2 focus-visible:outline-[#17734A]"
            />
          </div>

          <select
            aria-label={t('queue.allStatuses')}
            value={filters.status?.[0] ?? ''}
            onChange={(e) =>
              updateFilters({
                status: e.target.value ? [e.target.value as TicketStatus] : undefined,
                page: 1,
              })
            }
            className="h-9 rounded-md border border-[#E2DDD1] bg-white px-2.5 text-xs text-[#111C18] md:col-span-2"
          >
            <option value="">{t('queue.allStatuses')}</option>
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}`)}
              </option>
            ))}
          </select>

          <select
            aria-label={t('queue.allCategories')}
            value={filters.category?.[0] ?? ''}
            onChange={(e) =>
              updateFilters({
                category: e.target.value ? [e.target.value as CategoryId] : undefined,
                page: 1,
              })
            }
            className="h-9 rounded-md border border-[#E2DDD1] bg-white px-2.5 text-xs text-[#111C18] md:col-span-2"
          >
            <option value="">{t('queue.allCategories')}</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {t(`categories.${c.id}`)}
              </option>
            ))}
          </select>

          <select
            aria-label={t('queue.allUrgencies')}
            value={filters.urgency?.[0] ?? ''}
            onChange={(e) =>
              updateFilters({
                urgency: e.target.value ? [e.target.value as Urgency] : undefined,
                page: 1,
              })
            }
            className="h-9 rounded-md border border-[#E2DDD1] bg-white px-2.5 text-xs text-[#111C18] md:col-span-2"
          >
            <option value="">{t('queue.allUrgencies')}</option>
            {URGENCY_ORDER.map((u) => (
              <option key={u} value={u}>
                {t(`urgency.${u}`)}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort"
            value={filters.sort ?? 'priority'}
            onChange={(e) =>
              updateFilters({
                sort: e.target.value as TicketFilters['sort'],
                page: 1,
              })
            }
            className="h-9 rounded-md border border-[#E2DDD1] bg-white px-2.5 text-xs font-medium text-[#0F2A22] md:col-span-2"
          >
            <option value="priority">{t('queue.sortPriority')}</option>
            <option value="createdAt">{t('queue.sortNewest')}</option>
            <option value="reportCount">{t('queue.sortReports')}</option>
            <option value="overdue">{t('queue.sortOverdue')}</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#111C18]">
              <input
                type="checkbox"
                checked={Boolean(filters.overdueOnly)}
                onChange={(e) =>
                  updateFilters({ overdueOnly: e.target.checked || undefined, page: 1 })
                }
                className="h-4 w-4 rounded border-[#E2DDD1] accent-[#17734A]"
              />
              <span>{t('queue.overdueOnly')}</span>
            </label>

            {canFilterEscalated && (
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#111C18]">
                <input
                  type="checkbox"
                  checked={Boolean(filters.escalatedOnly)}
                  onChange={(e) =>
                    updateFilters({
                      escalatedOnly: e.target.checked || undefined,
                      page: 1,
                    })
                  }
                  className="h-4 w-4 rounded border-[#E2DDD1] accent-[#17734A]"
                />
                <span>{t('queue.escalatedOnly')}</span>
              </label>
            )}
          </div>

          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#5B6661] hover:text-[#0F2A22]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tc('actions.clearFilters')}</span>
          </button>
        </div>
      </div>

      {/* Content */}
      {ticketsQuery.error ? (
        <ErrorState
          message={ticketsQuery.error.message}
          onRetry={ticketsQuery.refetch}
        />
      ) : ticketsQuery.loading ? (
        <TableSkeleton rows={8} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          action={
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-md bg-[#17734A] px-4 py-2 text-xs font-medium text-white hover:bg-[#125C3B]"
            >
              {tc('actions.clearFilters')}
            </button>
          }
        />
      ) : viewMode === 'map' ? (
        <TicketMap tickets={data.items} heightClass="h-[520px]" />
      ) : (
        <div className="overflow-hidden rounded-lg border border-[#E2DDD1] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-[#E2DDD1] bg-[#FAF8F3] text-xs font-semibold text-[#5B6661]">
                  <th className="px-3.5 py-2.5 text-start whitespace-nowrap">
                    {t('queue.columns.number')}
                  </th>
                  <th className="px-3.5 py-2.5 text-start whitespace-nowrap">
                    {t('queue.columns.title')}
                  </th>
                  <th className="px-3.5 py-2.5 text-start whitespace-nowrap">
                    {t('queue.columns.category')}
                  </th>
                  <th className="px-3.5 py-2.5 text-start whitespace-nowrap">
                    {t('queue.columns.commune')}
                  </th>
                  <th className="px-3.5 py-2.5 text-start whitespace-nowrap">
                    {t('queue.columns.service')}
                  </th>
                  <th className="px-3.5 py-2.5 text-start whitespace-nowrap">
                    {t('queue.columns.urgency')}
                  </th>
                  <th className="px-3.5 py-2.5 text-end whitespace-nowrap">
                    {t('queue.columns.reports')}
                  </th>
                  <th className="px-3.5 py-2.5 text-start whitespace-nowrap">
                    {t('queue.columns.status')}
                  </th>
                  <th className="px-3.5 py-2.5 text-end whitespace-nowrap">
                    {t('queue.columns.age')}
                  </th>
                  <th className="px-3.5 py-2.5 text-start whitespace-nowrap">
                    {t('queue.columns.deadline')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE3]">
                {data.items.map((row) => {
                  const commune = areaById.get(row.communeId);
                  const srv = serviceById.get(row.serviceId);
                  return (
                    <tr
                      key={row.id}
                      onClick={() => navigate(`/tickets/${row.id}`)}
                      className="cursor-pointer hover:bg-[#F6F4EE]/80 transition-colors"
                    >
                      <td className="px-3.5 py-2.5 align-middle">
                        <span className="font-mono-tabular text-xs font-semibold text-[#0F2A22] whitespace-nowrap">
                          {row.number}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 align-middle">
                        <div className="max-w-[280px]">
                          <div className="truncate text-sm font-medium text-[#111C18]">
                            {t18(row.ai.title, i18n.language)}
                          </div>
                          {row.escalationLevel !== 'service' && (
                            <div className="mt-1">
                              <EscalatedBadge level={row.escalationLevel} />
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 align-middle">
                        <div className="flex items-center gap-1.5 text-xs text-[#111C18] whitespace-nowrap">
                          <CategoryIcon
                            category={row.category}
                            className="h-3.5 w-3.5 text-[#5B6661]"
                          />
                          <span>{t(`categories.${row.category}`)}</span>
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 align-middle">
                        <span className="text-xs text-[#5B6661] whitespace-nowrap">
                          {commune ? t18(commune.name, i18n.language) : row.communeId}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 align-middle">
                        <span className="text-xs text-[#5B6661] whitespace-nowrap">
                          {srv ? t18(srv.name, i18n.language) : row.serviceId}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 align-middle">
                        <UrgencyBadge urgency={row.urgency} />
                      </td>
                      <td className="px-3.5 py-2.5 align-middle text-end">
                        <span className="font-mono-tabular text-xs font-semibold text-[#0F2A22]">
                          {row.reportCount}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 align-middle">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="px-3.5 py-2.5 align-middle text-end">
                        <span className="text-xs text-[#5B6661] tabular-nums whitespace-nowrap">
                          {formatCompactDuration(row.ageHours, i18n.language)}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 align-middle">
                        <OverdueLabel
                          status={row.status}
                          deadlineAt={row.deadlineAt}
                          nowIso={now}
                          isOverdue={row.isOverdue}
                          overdueHours={row.overdueHours}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2DDD1] px-4 py-3 text-xs text-[#5B6661]">
            <span className="tabular-nums">
              {t('queue.showingCount', {
                from: (page - 1) * pageSize + 1,
                to: Math.min(page * pageSize, data.total),
                total: data.total,
              })}
            </span>

            <div className="flex items-center gap-2">
              <select
                aria-label="Page size"
                value={pageSize}
                onChange={(e) =>
                  updateFilters({ pageSize: Number(e.target.value), page: 1 })
                }
                className="h-8 rounded border border-[#E2DDD1] bg-white px-2 text-xs text-[#111C18]"
              >
                <option value={25}>25 / page</option>
                <option value={50}>50 / page</option>
              </select>

              <button
                type="button"
                disabled={page <= 1}
                onClick={() => updateFilters({ page: page - 1 })}
                className="rounded border border-[#E2DDD1] bg-white px-2.5 py-1 font-medium text-[#111C18] hover:bg-[#F6F4EE] disabled:opacity-40"
              >
                ‹
              </button>
              <span className="tabular-nums font-medium text-[#0F2A22]">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => updateFilters({ page: page + 1 })}
                className="rounded border border-[#E2DDD1] bg-white px-2.5 py-1 font-medium text-[#111C18] hover:bg-[#F6F4EE] disabled:opacity-40"
              >
                ›
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
