import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownRight, ArrowUpRight, Sparkles } from 'lucide-react';
import { useSession } from '@/app/providers/SessionProvider';
import { t18 } from '@/i18n';
import { ErrorState, TableSkeleton } from '@/shared/components/StateViews';
import { TicketMap } from '@/shared/components/TicketMap';
import { useApiQuery } from '@/shared/hooks/useApiQuery';
import { formatDateTime } from '@/shared/utils/formatters';

export function InsightsPage() {
  const { user, areas, services } = useSession();
  const { t, i18n } = useTranslation('tickets');
  const [searchParams] = useSearchParams();
  const areaId = searchParams.get('area') ?? undefined;

  const insightsQuery = useApiQuery(
    `insights-${user?.id}-${areaId ?? 'root'}`,
    (api) => api.getInsights({ areaId }),
    Boolean(user)
  );

  const areaById = useMemo(() => new Map(areas.map((a) => [a.id, a])), [areas]);
  const serviceById = useMemo(() => new Map(services.map((s) => [s.id, s])), [services]);

  if (insightsQuery.error) {
    return (
      <ErrorState
        message={insightsQuery.error.message}
        onRetry={insightsQuery.refetch}
      />
    );
  }

  if (insightsQuery.loading || !insightsQuery.data) {
    return <TableSkeleton rows={7} />;
  }

  const data = insightsQuery.data;

  const perfChartData = data.servicePerformance
    .slice(0, 10)
    .map((sp) => {
      const srv = serviceById.get(sp.serviceId);
      const commune = srv ? areaById.get(srv.communeId) : null;
      return {
        name: `${srv ? t18(srv.name, i18n.language).split(' ')[0] : sp.serviceId} (${
          commune ? t18(commune.name, i18n.language).replace('Commune d’', '').replace('Commune de ', '').replace('بلدية ', '') : ''
        })`,
        backlog: sp.backlog,
        avgHours: sp.avgResolutionHours ?? 0,
      };
    });

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold tracking-tight text-[#0F2A22]">
        {t('insights.title')}
      </h1>

      {/* Weekly AI Digest */}
      <section className="rounded-lg border border-[#17734A]/30 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#17734A]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>{t('insights.digestTitle')}</span>
          </div>
          <span className="font-mono-tabular text-xs text-[#5B6661]">
            {formatDateTime(data.weeklyDigest.generatedAt, i18n.language)}
          </span>
        </div>
        <p className="mt-2.5 text-sm leading-relaxed text-[#111C18]">
          {t18(data.weeklyDigest.text, i18n.language)}
        </p>
      </section>

      {/* Hotspot map + Category trends */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="rounded-lg border border-[#E2DDD1] bg-white p-4 lg:col-span-7">
          <h2 className="mb-3 text-sm font-semibold text-[#0F2A22]">
            {t('insights.hotspotsTitle')}
          </h2>
          <TicketMap
            mode="hotspots"
            hotspots={data.hotspots}
            heightClass="h-[340px]"
          />
        </section>

        <section className="rounded-lg border border-[#E2DDD1] bg-white p-4 lg:col-span-5">
          <h2 className="mb-3 text-sm font-semibold text-[#0F2A22]">
            {t('insights.categoryTrendsTitle')}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#E2DDD1] text-[#5B6661]">
                  <th className="py-2 text-start">{t('queue.columns.category')}</th>
                  <th className="py-2 text-end">{t('insights.currentPeriod')}</th>
                  <th className="py-2 text-end">{t('insights.previousPeriod')}</th>
                  <th className="py-2 text-end">{t('insights.changeCol')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE3]">
                {data.categoryTrends.map((row) => (
                  <tr key={row.category}>
                    <td className="py-2.5 font-medium text-[#111C18]">
                      {t(`categories.${row.category}`)}
                    </td>
                    <td className="py-2.5 text-end font-mono-tabular font-semibold">
                      {row.current}
                    </td>
                    <td className="py-2.5 text-end font-mono-tabular text-[#5B6661]">
                      {row.previous}
                    </td>
                    <td className="py-2.5 text-end">
                      <span
                        className={`inline-flex items-center gap-0.5 font-mono-tabular font-semibold ${
                          row.changePct > 0
                            ? 'text-red-700'
                            : row.changePct < 0
                            ? 'text-[#17734A]'
                            : 'text-[#5B6661]'
                        }`}
                      >
                        {row.changePct > 0 && (
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {row.changePct < 0 && (
                          <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {row.changePct > 0 ? `+${row.changePct}%` : `${row.changePct}%`}{' '}
                          {row.changePct > 0
                            ? t('insights.upLabel')
                            : row.changePct < 0
                            ? t('insights.downLabel')
                            : ''}
                        </span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Service performance chart */}
      <section className="rounded-lg border border-[#E2DDD1] bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-[#0F2A22]">
          {t('insights.servicePerfTitle')}
        </h2>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={perfChartData} margin={{ bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EFECE3" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 10, fill: '#5B6661' }}
                interval={0}
                angle={-15}
                textAnchor="end"
              />
              <YAxis tick={{ fontSize: 11, fill: '#5B6661' }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="backlog" name={t('insights.backlog')} fill="#0F2A22" radius={[4, 4, 0, 0]} />
              <Bar dataKey="avgHours" name={t('insights.avgHours')} fill="#17734A" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
