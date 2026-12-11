import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, XCircle } from 'lucide-react';
import { useToast } from '@/app/providers/ApiProvider';
import { useSession } from '@/app/providers/SessionProvider';
import type { Ticket, TicketComputed } from '@/domain/types';
import { t18 } from '@/i18n';
import {
  EmptyState,
  ErrorState,
  Modal,
  TableSkeleton,
} from '@/shared/components/StateViews';
import { UrgencyBadge } from '@/shared/components/UrgencyBadge';
import { useApiMutation } from '@/shared/hooks/useApiMutation';
import { useApiQuery } from '@/shared/hooks/useApiQuery';

export function ModerationPage() {
  const { areas, services } = useSession();
  const pushToast = useToast();
  const { t, i18n } = useTranslation('admin');
  const { t: tc } = useTranslation('common');
  const { t: tt } = useTranslation('tickets');

  const modQuery = useApiQuery('admin-moderation', (api) => api.listModerationQueue());
  const modMut = useApiMutation(
    (
      api,
      input: {
        id: string;
        action: 'approve' | 'reject';
        serviceId?: string;
        reason?: { fr: string; ar: string };
      }
    ) =>
      api.moderate(input.id, {
        action: input.action,
        serviceId: input.serviceId,
        reason: input.reason,
      })
  );

  const [approveTarget, setApproveTarget] = useState<(Ticket & TicketComputed) | null>(
    null
  );
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [rejectTarget, setRejectTarget] = useState<(Ticket & TicketComputed) | null>(
    null
  );
  const [reasonFr, setReasonFr] = useState('');
  const [reasonAr, setReasonAr] = useState('');

  const areaById = useMemo(() => new Map(areas.map((a) => [a.id, a])), [areas]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#0F2A22]">
          {t('moderation.title')}
        </h1>
        <p className="mt-1 text-xs text-[#5B6661]">{t('moderation.subtitle')}</p>
      </div>

      {modQuery.error ? (
        <ErrorState message={modQuery.error.message} onRetry={modQuery.refetch} />
      ) : modQuery.loading || !modQuery.data ? (
        <TableSkeleton rows={5} />
      ) : modQuery.data.length === 0 ? (
        <EmptyState description={t('moderation.empty')} />
      ) : (
        <div className="divide-y divide-[#E2DDD1] overflow-hidden rounded-lg border border-[#E2DDD1] bg-white">
          {modQuery.data.map((ticket) => {
            const commune = areaById.get(ticket.communeId);
            return (
              <div
                key={ticket.id}
                className="flex flex-wrap items-center justify-between gap-4 p-4"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B6661]">
                    <span className="font-mono-tabular font-semibold text-[#0F2A22]">
                      {ticket.number}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {commune ? t18(commune.name, i18n.language) : ticket.communeId}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{tt(`categories.${ticket.category}`)}</span>
                  </div>
                  <div className="text-sm font-semibold text-[#111C18]">
                    {t18(ticket.ai.title, i18n.language)}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <UrgencyBadge urgency={ticket.urgency} />
                    <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-medium text-amber-900">
                      {t('moderation.reasonCol')}: {ticket.flagged?.reason}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setApproveTarget(ticket);
                      setSelectedServiceId(ticket.serviceId);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#17734A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#125C3B]"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{tc('actions.approve')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRejectTarget(ticket);
                      setReasonFr('');
                      setReasonAr('');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-900 hover:bg-red-100"
                  >
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{tc('actions.reject')}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(approveTarget)}
        onClose={() => setApproveTarget(null)}
        title={t('moderation.approveTitle')}
      >
        <div className="space-y-4">
          <select
            value={selectedServiceId}
            onChange={(e) => setSelectedServiceId(e.target.value)}
            className="h-9 w-full rounded-md border border-[#E2DDD1] bg-white px-3 text-sm"
          >
            {services
              .filter((s) => s.active)
              .map((s) => {
                const c = areaById.get(s.communeId);
                return (
                  <option key={s.id} value={s.id}>
                    {t18(s.name, i18n.language)} —{' '}
                    {c ? t18(c.name, i18n.language) : s.communeId}
                  </option>
                );
              })}
          </select>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setApproveTarget(null)}
              className="rounded-md border border-[#E2DDD1] px-4 py-2 text-xs font-medium"
            >
              {tc('actions.cancel')}
            </button>
            <button
              type="button"
              disabled={modMut.loading}
              onClick={async () => {
                if (!approveTarget) return;
                await modMut.mutate({
                  id: approveTarget.id,
                  action: 'approve',
                  serviceId: selectedServiceId,
                });
                pushToast(tc('actions.approve'), 'success');
                setApproveTarget(null);
              }}
              className="rounded-md bg-[#17734A] px-4 py-2 text-xs font-medium text-white"
            >
              {tc('actions.confirm')}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={t('moderation.rejectTitle')}
      >
        <div className="space-y-3">
          <textarea
            rows={2}
            placeholder={tt('detail.rejectReasonFr')}
            value={reasonFr}
            onChange={(e) => setReasonFr(e.target.value)}
            className="w-full rounded-md border border-[#E2DDD1] p-2.5 text-sm"
          />
          <textarea
            rows={2}
            dir="rtl"
            placeholder={tt('detail.rejectReasonAr')}
            value={reasonAr}
            onChange={(e) => setReasonAr(e.target.value)}
            className="w-full rounded-md border border-[#E2DDD1] p-2.5 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectTarget(null)}
              className="rounded-md border border-[#E2DDD1] px-4 py-2 text-xs font-medium"
            >
              {tc('actions.cancel')}
            </button>
            <button
              type="button"
              disabled={modMut.loading}
              onClick={async () => {
                if (!rejectTarget) return;
                await modMut.mutate({
                  id: rejectTarget.id,
                  action: 'reject',
                  reason: { fr: reasonFr, ar: reasonAr },
                });
                pushToast(tc('actions.reject'), 'info');
                setRejectTarget(null);
              }}
              className="rounded-md bg-red-700 px-4 py-2 text-xs font-medium text-white"
            >
              {tc('actions.reject')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
