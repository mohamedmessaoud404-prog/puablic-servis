import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import { useMockClock } from '@/app/providers/ClockProvider';
import { useSession } from '@/app/providers/SessionProvider';
import { t18 } from '@/i18n';
import { CategoryIcon } from '@/shared/components/CategoryIcon';
import { EscalatedBadge } from '@/shared/components/EscalatedBadge';
import { KpiCard } from '@/shared/components/KpiCard';
import { OverdueLabel } from '@/shared/components/OverdueLabel';
import { ErrorState, TableSkeleton } from '@/shared/components/StateViews';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { TicketMap } from '@/shared/components/TicketMap';
import { UrgencyBadge } from '@/shared/components/UrgencyBadge';
import { useApiQuery } from '@/shared/hooks/useApiQuery';
import {
  formatCompactDuration,
  formatDayMonth,
  formatNumber,
} from '@/shared/utils/formatters';

const STATUS_COLORS: Record<string, string> = {
  new: '#0284C7',
  assigned: '#4F46E5',
  in_progress: '#D97706',
  resolved: '#17734A',
  closed: '#78716C',
  rejected: '#DC2626',
  reopened: '#EA580C',
};

export function OverviewPage() {
  const { user, areas } = useSession();
  const { nowIso } = useMockClock();
  const { t, i18n } = useTranslation('tickets');
  const { t: tc } = useTranslation('common');
  const [searchParams, setSearchParams] = useSearchParams();
  const areaId = searchParams.get('area') ?? undefined;

  const areaById = useMemo(() => new Map(areas.map((a) => [a.id, a])), [areas]);

  const overviewQuery = useApiQuery(
    `overview-${user?.id}-${areaId ?? 'root'}`,
    (api) => api.getOverview({ areaId }),
    Boolean(user)
  );

  const mapTicketsQuery = useApiQuery(
    `overview-map-${user?.id}-${areaId ?? 'root'}`,
    (api) => api.listTickets({ areaId, pageSize: 80 }),
    Boolean(user)
  );

  if (overviewQuery.error) {
    return (
      <ErrorState
        message={overviewQuery.error.message}
        onRetry={overviewQuery.refetch}
      />
    );
  }

  const stats = overviewQuery.data;
  const now = nowIso();
  const areaQueryPrefix = areaId ? `&area=${encodeURIComponent(areaId)}` : '';

  const categoryData =
    stats?.byCategory
      .filter((c) => c.count > 0)
      .map((c) => ({
        name: t(`categories.${c.category}`),
        count: c.count,
      })) ?? [];

  const statusData =
    stats?.byStatus
      .filter((s) => s.count > 0)
      .map((s) => ({
        status: s.status,
        name: t(`status.${s.status}`),
        value: s.count,
      })) ?? [];

  const timelineData =
    stats?.timeline.map((pt) => ({
      label: formatDayMonth(pt.date, i18n.language),
      created: pt.created,
      resolved: pt.resolved,
    })) ?? [];

  function handleDrillDown(subAreaId: string) {
    const next = new URLSearchParams(searchParams);
    next.set('area', subAreaId);
    setSearchParams(next);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold tracking-tight text-[#0F2A22]">
          {t('overview.title')}
        </h1>
        <Link
          to={`/tickets${areaId ? `?area=${encodeURIComponent(areaId)}` : ''}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#17734A] hover:underline whitespace-nowrap"
        >
          <span>{tc('actions.viewAll')}</span>
          <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
        </Link>
      </div>

      {/* KPI Grid */}
      {overviewQuery.loading || !stats ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-lg border border-[#E2DDD1] bg-white p-4 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <KpiCard
            label={t('kpi.open')}
            value={formatNumber(stats.open, i18n.language)}
            to={`/tickets?status=new,assigned,in_progress,reopened${areaQueryPrefix}`}
          />
          <KpiCard
            label={t('kpi.newToday')}
            value={formatNumber(stats.newToday, i18n.language)}
          />
          <KpiCard
            label={t('kpi.resolvedMonth')}
            value={formatNumber(stats.resolvedThisMonth, i18n.language)}
            tone="success"
          />
          <KpiCard
            label={t('kpi.avgResolution')}
            value={
              stats.avgResolutionHours !== null
                ? formatCompactDuration(stats.avgResolutionHours, i18n.language)
                : '—'
            }
          />
          <KpiCard
            label={t('kpi.overdue')}
            value={formatNumber(stats.overdue, i18n.language)}
            tone={stats.overdue > 0 ? 'danger' : 'default'}
            to={`/tickets?overdue=1${areaQueryPrefix}`}
          />
          <KpiCard
            label={t('kpi.critical')}
            value={formatNumber(stats.critical, i18n.language)}
            tone={stats.critical > 0 ? 'warning' : 'default'}
            to={`/tickets?urgency=critical${areaQueryPrefix}`}
          />
        </div>
      )}

      {/* Map + Needs Attention split */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
        <section className="flex flex-col rounded-lg border border-[#E2DDD1] bg-white p-4 lg:col-span-7">
          <h2 className="mb-3 text-sm font-semibold text-[#0F2A22]">
            {t('overview.mapTitle')}
          </h2>
          <div className="flex-1 min-h-[340px]">
            <TicketMap
              tickets={mapTicketsQuery.data?.items ?? []}
              heightClass="h-[360px]"
            />
          </div>
        </section>

        <section className="flex flex-col rounded-lg border border-[#E2DDD1] bg-white p-4 lg:col-span-5">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-[#0F2A22]">
              {t('overview.needsAttention')}
            </h2>
            <p className="mt-0.5 text-xs text-[#5B6661]">
              {t('overview.needsAttentionDesc')}
            </p>
          </div>

          {overviewQuery.loading || !stats ? (
            <TableSkeleton rows={5} />
          ) : stats.needsAttention.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#5B6661]">
              {tc('states.emptyTitle')}
            </p>
          ) : (
            <div className="divide-y divide-[#EFECE3] overflow-y-auto max-h-[350px]">
              {stats.needsAttention.map((ticket) => {
                const commune = areaById.get(ticket.communeId);
                return (
                  <Link
                    key={ticket.id}
                    to={`/tickets/${ticket.id}`}
                    className="block py-2.5 px-1.5 hover:bg-[#F6F4EE]/70 transition-colors rounded"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-xs text-[#5B6661]">
                          <CategoryIcon
                            category={ticket.category}
                            className="h-3.5 w-3.5 shrink-0 text-[#0F2A22]"
                          />
                          <span className="font-mono-tabular font-medium">
                            {ticket.number}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">
                            {commune ? t18(commune.name, i18n.language) : ''}
                          </span>
                        </div>
                        <div className="mt-1 truncate text-sm font-medium text-[#111C18]">
                          {t18(ticket.ai.title, i18n.language)}
                        </div>
                      </div>
                      <UrgencyBadge urgency={ticket.urgency} />
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <StatusBadge status={ticket.status} />
                        <EscalatedBadge level={ticket.escalationLevel} />
                      </div>
                      <div className="flex items-center gap-2 text-xs text-[#5B6661] tabular-nums">
                        <span>
                          {ticket.reportCount} {t('queue.columns.reports').toLowerCase()}
                        </span>
                        <span aria-hidden="true">·</span>
                        <OverdueLabel
                          status={ticket.status}
                          deadlineAt={ticket.deadlineAt}
                          nowIso={now}
                          isOverdue={ticket.isOverdue}
                          overdueHours={ticket.overdueHours}
                        />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Sub-area ranking (Daira / Wilaya / Ministry) */}
      {stats?.subAreaRanking && stats.subAreaRanking.length > 0 && (
        <section className="rounded-lg border border-[#E2DDD1] bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold text-[#0F2A22]">
            {t('overview.subAreaRanking')}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E2DDD1] text-xs font-medium text-[#5B6661]">
                  <th className="py-2 text-start">{t('overview.subAreaCol')}</th>
                  <th className="py-2 text-end">{t('overview.openCol')}</th>
                  <th className="py-2 text-end">{t('overview.overdueCol')}</th>
                  <th className="py-2 text-end">{t('overview.rateCol')}</th>
                  <th className="py-2 text-end">{t('overview.avgTimeCol')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE3]">
                {stats.subAreaRanking.map((row) => {
                  const areaObj = areaById.get(row.areaId);
                  return (
                    <tr
                      key={row.areaId}
                      onClick={() => handleDrillDown(row.areaId)}
                      className="cursor-pointer hover:bg-[#F6F4EE] transition-colors"
                    >
                      <td className="py-2.5 font-medium text-[#0F2A22]">
                        {areaObj ? t18(areaObj.name, i18n.language) : row.areaId}
                      </td>
                      <td className="py-2.5 text-end tabular-nums">{row.open}</td>
                      <td
                        className={`py-2.5 text-end tabular-nums font-medium ${
                          row.overdue > 0 ? 'text-red-700' : 'text-[#5B6661]'
                        }`}
                      >
                        {row.overdue}
                      </td>
                      <td className="py-2.5 text-end tabular-nums">
                        {row.resolutionRate}%
                      </td>
                      <td className="py-2.5 text-end tabular-nums text-[#5B6661]">
                        {row.avgResolutionHours !== null
                          ? formatCompactDuration(row.avgResolutionHours, i18n.language)
                          : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Charts */}
      {stats && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <section className="rounded-lg border border-[#E2DDD1] bg-white p-4">
            <h2 className="mb-3 text-sm font-semibold text-[#0F2A22]">
              {t('overview.byCategory')}
            </h2>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFECE3" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#5B6661' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={110}
                    tick={{ fontSize: 11, fill: '#111C18' }}
                  />
                  <Tooltip />
                  <Bar dataKey="count" fill="#17734A" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="rounded-lg border border-[#E2DDD1] bg-white p-4">
            <h2 className="mb-3 text-sm font-semibold text-[#0F2A22]">
              {t('overview.byStatus')}
            </h2>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={80}
                    paddingAngle={2}
                  >
                    {statusData.map((entry) => (
                      <Cell
                        key={entry.status}
                        fill={STATUS_COLORS[entry.status] ?? '#17734A'}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="rounded-lg border border-[#E2DDD1] bg-white p-4">
            <h2 className="mb-3 text-sm font-semibold text-[#0F2A22]">
              {t('overview.timeline')}
            </h2>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={timelineData} margin={{ left: -16, right: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFECE3" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10, fill: '#5B6661' }}
                    interval={6}
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#5B6661' }} allowDecimals={false} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line
                    type="monotone"
                    dataKey="created"
                    name={t('overview.createdSeries')}
                    stroke="#0F2A22"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="resolved"
                    name={t('overview.resolvedSeries')}
                    stroke="#17734A"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
