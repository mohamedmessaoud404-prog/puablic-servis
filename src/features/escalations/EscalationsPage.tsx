import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Send } from 'lucide-react';
import { useToast } from '@/app/providers/ApiProvider';
import { useMockClock } from '@/app/providers/ClockProvider';
import { useSession } from '@/app/providers/SessionProvider';
import { t18 } from '@/i18n';
import { EscalatedBadge } from '@/shared/components/EscalatedBadge';
import { OverdueLabel } from '@/shared/components/OverdueLabel';
import {
  EmptyState,
  ErrorState,
  Modal,
  TableSkeleton,
} from '@/shared/components/StateViews';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { UrgencyBadge } from '@/shared/components/UrgencyBadge';
import { useApiMutation } from '@/shared/hooks/useApiMutation';
import { useApiQuery } from '@/shared/hooks/useApiQuery';

export function EscalationsPage() {
  const { user, areas, services } = useSession();
  const { nowIso } = useMockClock();
  const pushToast = useToast();
  const { t, i18n } = useTranslation('tickets');
  const { t: tc } = useTranslation('common');

  const [pushTicketId, setPushTicketId] = useState<string | null>(null);
  const [pushText, setPushText] = useState('');
  const [pushVis, setPushVis] = useState<'internal' | 'public'>('internal');

  const escQuery = useApiQuery(
    `escalations-${user?.id}`,
    (api) => api.listTickets({ escalatedOnly: true, sort: 'overdue', pageSize: 50 }),
    Boolean(user)
  );

  const pushMut = useApiMutation(
    (api, input: { id: string; text: string; visibility: 'internal' | 'public' }) =>
      api.addComment(input.id, { text: input.text, visibility: input.visibility })
  );

  const areaById = useMemo(() => new Map(areas.map((a) => [a.id, a])), [areas]);
  const serviceById = useMemo(() => new Map(services.map((s) => [s.id, s])), [services]);
  const now = nowIso();

  async function handleSendPush() {
    if (!pushTicketId || !pushText.trim()) return;
    await pushMut.mutate({ id: pushTicketId, text: pushText.trim(), visibility: pushVis });
    pushToast(t('escalations.sendPush'), 'success');
    setPushTicketId(null);
    setPushText('');
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#0F2A22]">
          {t('escalations.title')}
        </h1>
        <p className="mt-1 text-xs text-[#5B6661]">{t('escalations.subtitle')}</p>
      </div>

      {escQuery.error ? (
        <ErrorState message={escQuery.error.message} onRetry={escQuery.refetch} />
      ) : escQuery.loading ? (
        <TableSkeleton rows={6} />
      ) : !escQuery.data || escQuery.data.items.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="overflow-hidden rounded-lg border border-[#E2DDD1] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-[#E2DDD1] bg-[#FAF8F3] text-xs font-semibold text-[#5B6661]">
                  <th className="px-3.5 py-2.5 text-start">{t('queue.columns.number')}</th>
                  <th className="px-3.5 py-2.5 text-start">{t('queue.columns.title')}</th>
                  <th className="px-3.5 py-2.5 text-start">{t('escalations.responsibleCol')}</th>
                  <th className="px-3.5 py-2.5 text-start">{t('queue.columns.urgency')}</th>
                  <th className="px-3.5 py-2.5 text-start">{t('queue.columns.status')}</th>
                  <th className="px-3.5 py-2.5 text-end">{t('queue.columns.reports')}</th>
                  <th className="px-3.5 py-2.5 text-start">{t('queue.columns.deadline')}</th>
                  <th className="px-3.5 py-2.5 text-end"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE3]">
                {escQuery.data.items.map((ticket) => {
                  const commune = areaById.get(ticket.communeId);
                  const srv = serviceById.get(ticket.serviceId);
                  return (
                    <tr key={ticket.id} className="hover:bg-[#F6F4EE]/70 transition-colors">
                      <td className="px-3.5 py-3">
                        <Link
                          to={`/tickets/${ticket.id}`}
                          className="font-mono-tabular text-xs font-semibold text-[#17734A] hover:underline"
                        >
                          {ticket.number}
                        </Link>
                      </td>
                      <td className="px-3.5 py-3 max-w-[280px]">
                        <Link
                          to={`/tickets/${ticket.id}`}
                          className="block truncate text-sm font-medium text-[#111C18] hover:underline"
                        >
                          {t18(ticket.ai.title, i18n.language)}
                        </Link>
                        <div className="mt-1">
                          <EscalatedBadge level={ticket.escalationLevel} />
                        </div>
                      </td>
                      <td className="px-3.5 py-3 text-xs text-[#5B6661]">
                        <div className="font-medium text-[#111C18]">
                          {commune ? t18(commune.name, i18n.language) : ticket.communeId}
                        </div>
                        <div>{srv ? t18(srv.name, i18n.language) : ticket.serviceId}</div>
                      </td>
                      <td className="px-3.5 py-3">
                        <UrgencyBadge urgency={ticket.urgency} />
                      </td>
                      <td className="px-3.5 py-3">
                        <StatusBadge status={ticket.status} />
                      </td>
                      <td className="px-3.5 py-3 text-end font-mono-tabular text-xs font-semibold text-[#0F2A22]">
                        {ticket.reportCount}
                      </td>
                      <td className="px-3.5 py-3">
                        <OverdueLabel
                          status={ticket.status}
                          deadlineAt={ticket.deadlineAt}
                          nowIso={now}
                          isOverdue={ticket.isOverdue}
                          overdueHours={ticket.overdueHours}
                        />
                      </td>
                      <td className="px-3.5 py-3 text-end">
                        <button
                          type="button"
                          onClick={() => setPushTicketId(ticket.id)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#0F2A22] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#163B30] whitespace-nowrap"
                        >
                          <Send className="h-3 w-3" aria-hidden="true" />
                          <span>{tc('actions.push')}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(pushTicketId)}
        onClose={() => setPushTicketId(null)}
        title={t('escalations.pushDialogTitle')}
      >
        <div className="space-y-4">
          <textarea
            rows={3}
            value={pushText}
            onChange={(e) => setPushText(e.target.value)}
            placeholder={t('escalations.pushPlaceholder')}
            className="w-full rounded-md border border-[#E2DDD1] p-2.5 text-sm"
          />

          <div className="flex items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                checked={pushVis === 'internal'}
                onChange={() => setPushVis('internal')}
                className="accent-[#0F2A22]"
              />
              <span>{t('detail.commentInternal')}</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                checked={pushVis === 'public'}
                onChange={() => setPushVis('public')}
                className="accent-[#17734A]"
              />
              <span>{t('detail.commentPublic')}</span>
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPushTicketId(null)}
              className="rounded-md border border-[#E2DDD1] px-4 py-2 text-xs font-medium"
            >
              {tc('actions.cancel')}
            </button>
            <button
              type="button"
              disabled={!pushText.trim() || pushMut.loading}
              onClick={handleSendPush}
              className="rounded-md bg-[#17734A] px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
            >
              {t('escalations.sendPush')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
