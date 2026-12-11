import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  Lock,
  MessageSquare,
  Send,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useToast } from '@/app/providers/ApiProvider';
import { useMockClock } from '@/app/providers/ClockProvider';
import { useSession } from '@/app/providers/SessionProvider';
import { PHOTO_ASSETS } from '@/data/mock/photos';
import { URGENCY_ORDER } from '@/domain/constants';
import { ALLOWED_TRANSITIONS } from '@/domain/lifecycle';
import { can } from '@/domain/permissions';
import type { TicketStatus, Urgency } from '@/domain/types';
import { t18 } from '@/i18n';
import { CategoryIcon } from '@/shared/components/CategoryIcon';
import { EscalatedBadge } from '@/shared/components/EscalatedBadge';
import { OverdueLabel } from '@/shared/components/OverdueLabel';
import {
  ConfirmDialog,
  ErrorState,
  Modal,
  TableSkeleton,
} from '@/shared/components/StateViews';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { TicketMap } from '@/shared/components/TicketMap';
import { UrgencyBadge } from '@/shared/components/UrgencyBadge';
import { useApiMutation } from '@/shared/hooks/useApiMutation';
import { useApiQuery } from '@/shared/hooks/useApiQuery';
import { formatDateTime, formatDayMonth } from '@/shared/utils/formatters';

export function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, areas, services } = useSession();
  const { nowIso } = useMockClock();
  const pushToast = useToast();
  const { t, i18n } = useTranslation('tickets');
  const { t: tc } = useTranslation('common');

  const [aiLang, setAiLang] = useState<'fr' | 'ar'>(
    i18n.language === 'ar' ? 'ar' : 'fr'
  );
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Comment state
  const [commentText, setCommentText] = useState('');
  const [commentVis, setCommentVis] = useState<'internal' | 'public'>('internal');
  const [confirmPublicOpen, setConfirmPublicOpen] = useState(false);

  // Action dialogs
  const [assignOpen, setAssignOpen] = useState(false);
  const [selectedAssignee, setSelectedAssignee] = useState('');
  const [resolveOpen, setResolveOpen] = useState(false);
  const [proofUrl, setProofUrl] = useState<string>('');
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectFr, setRejectFr] = useState('');
  const [rejectAr, setRejectAr] = useState('');
  const [rerouteOpen, setRerouteOpen] = useState(false);
  const [selectedServiceId, setSelectedServiceId] = useState('');

  const ticketQuery = useApiQuery(
    `ticket-${id}-${user?.id}`,
    (api) => api.getTicket(id!),
    Boolean(id && user)
  );

  const assignablesQuery = useApiQuery(
    `assignables-${id}-${user?.id}`,
    (api) => api.listAssignableUsers(id!),
    Boolean(id && user && assignOpen)
  );

  const assignMut = useApiMutation((api, assigneeId: string) =>
    api.assignTicket(id!, assigneeId)
  );
  const statusMut = useApiMutation(
    (
      api,
      input: { to: TicketStatus; proofPhotoUrl?: string; rejectionReason?: { fr: string; ar: string } }
    ) => api.changeStatus(id!, input)
  );
  const rerouteMut = useApiMutation((api, serviceId: string) =>
    api.rerouteTicket(id!, { serviceId })
  );
  const urgencyMut = useApiMutation((api, urgency: Urgency) =>
    api.changeUrgency(id!, urgency)
  );
  const commentMut = useApiMutation(
    (api, input: { text: string; visibility: 'public' | 'internal' }) =>
      api.addComment(id!, input)
  );

  const areaById = useMemo(() => new Map(areas.map((a) => [a.id, a])), [areas]);
  const serviceById = useMemo(() => new Map(services.map((s) => [s.id, s])), [services]);

  const ticket = ticketQuery.data;

  const allPhotos = useMemo(() => {
    if (!ticket) return [];
    const urls: string[] = [];
    for (const r of ticket.reports) {
      for (const u of r.photoUrls) {
        if (!urls.includes(u)) urls.push(u);
      }
    }
    return urls;
  }, [ticket]);

  const reportTimeline = useMemo(() => {
    if (!ticket) return [];
    const counts = new Map<string, number>();
    const sorted = [...ticket.reports].sort(
      (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)
    );
    for (const r of sorted) {
      const day = r.createdAt.slice(0, 10);
      counts.set(day, (counts.get(day) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([day, count]) => ({
      day: formatDayMonth(day, i18n.language),
      count,
    }));
  }, [ticket, i18n.language]);

  if (ticketQuery.error) {
    return (
      <div className="space-y-4">
        <Link
          to="/tickets"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B6661] hover:text-[#0F2A22]"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
          <span>{tc('actions.back')}</span>
        </Link>
        <ErrorState message={ticketQuery.error.message} onRetry={ticketQuery.refetch} />
      </div>
    );
  }

  if (ticketQuery.loading || !ticket) {
    return <TableSkeleton rows={8} />;
  }

  const commune = areaById.get(ticket.communeId);
  const service = serviceById.get(ticket.serviceId);
  const now = nowIso();

  const canAssign = can(user, 'ticket.assign', ticket, areas);
  const canChangeStatus = can(user, 'ticket.changeStatus', ticket, areas);
  const canReject = can(user, 'ticket.reject', ticket, areas);
  const canReroute = can(user, 'ticket.reroute', ticket, areas);
  const canChangeUrgency = can(user, 'ticket.changeUrgency', ticket, areas);
  const canPublicComment = can(user, 'ticket.publicComment', ticket, areas);
  const canInternalNote = can(user, 'ticket.internalNote', ticket, areas);

  const allowedNextStatuses = (ALLOWED_TRANSITIONS[ticket.status] ?? []).filter(
    (s) => {
      if (s === 'rejected') return canReject;
      if (user?.role === 'service_agent') {
        return canChangeStatus && (s === 'in_progress' || s === 'resolved');
      }
      if (s === 'closed' || s === 'reopened') return false;
      return canChangeStatus;
    }
  );

  async function submitComment() {
    if (!commentText.trim()) return;
    await commentMut.mutate({ text: commentText.trim(), visibility: commentVis });
    setCommentText('');
    setConfirmPublicOpen(false);
    pushToast(
      commentVis === 'public' ? t('detail.commentPublic') : t('detail.commentInternal'),
      'success'
    );
  }

  function handleCommentForm(e: React.FormEvent) {
    e.preventDefault();
    if (!commentText.trim()) return;
    if (commentVis === 'public') {
      setConfirmPublicOpen(true);
    } else {
      submitComment();
    }
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setProofUrl(url);
  }

  const inScopeServices = services.filter(
    (s) => s.active && (user?.role === 'commune_official' ? s.communeId === user.areaId : true)
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/tickets"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B6661] hover:text-[#0F2A22]"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
          <span>{tc('actions.back')}</span>
        </Link>
      </div>

      {/* Header */}
      <div className="rounded-lg border border-[#E2DDD1] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B6661]">
              <span className="font-mono-tabular font-semibold text-[#0F2A22]">
                {ticket.number}
              </span>
              <span aria-hidden="true">·</span>
              <CategoryIcon category={ticket.category} className="h-3.5 w-3.5" />
              <span>{t(`categories.${ticket.category}`)}</span>
              <span aria-hidden="true">·</span>
              <span>{commune ? t18(commune.name, i18n.language) : ticket.communeId}</span>
            </div>
            <h1 className="text-xl font-bold text-[#0F2A22] [text-wrap:balance]">
              {t18(ticket.ai.title, aiLang)}
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={ticket.status} />
              <UrgencyBadge urgency={ticket.urgency} />
              <EscalatedBadge level={ticket.escalationLevel} />
            </div>
          </div>

          <div className="inline-flex rounded-md border border-[#E2DDD1] bg-[#F6F4EE] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setAiLang('fr')}
              className={`rounded px-2.5 py-1 font-medium transition-colors ${
                aiLang === 'fr' ? 'bg-white text-[#0F2A22] shadow-sm' : 'text-[#5B6661]'
              }`}
            >
              FR
            </button>
            <button
              type="button"
              onClick={() => setAiLang('ar')}
              className={`rounded px-2.5 py-1 font-medium transition-colors ${
                aiLang === 'ar' ? 'bg-white text-[#0F2A22] shadow-sm' : 'text-[#5B6661]'
              }`}
            >
              AR
            </button>
          </div>
        </div>

        {ticket.status === 'rejected' && ticket.rejectionReason && (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-900">
            <div className="font-semibold">{t('detail.rejectionBannerTitle')}</div>
            <p className="mt-1">{t18(ticket.rejectionReason, aiLang)}</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Main Column */}
        <div className="space-y-5 lg:col-span-8">
          {/* AI Summary */}
          <section className="rounded-lg border border-[#E2DDD1] bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#17734A]">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>{t('detail.aiSuggestion')}</span>
              </div>
              <span className="text-xs text-[#5B6661]">
                {ticket.ai.confidence === 'high'
                  ? t('detail.aiConfidenceHigh')
                  : t('detail.aiConfidenceLow')}
              </span>
            </div>

            <p
              dir={aiLang === 'ar' ? 'rtl' : 'ltr'}
              className="text-sm text-[#111C18] leading-relaxed"
            >
              {t18(ticket.ai.summary, aiLang)}
            </p>

            <div className="rounded-md bg-[#F6F4EE] p-3 text-xs">
              <span className="font-semibold text-[#0F2A22]">
                {t('detail.urgencyReason')}:{' '}
              </span>
              <span className="text-[#5B6661]">
                {t18(ticket.ai.urgencyReason, aiLang)}
              </span>
            </div>

            {ticket.category !== ticket.ai.category && (
              <div className="text-xs font-medium text-amber-800">
                {t('detail.categoryCorrected', {
                  aiCat: t(`categories.${ticket.ai.category}`),
                })}
              </div>
            )}
            {ticket.urgency !== ticket.ai.urgency && (
              <div className="text-xs font-medium text-amber-800">
                {t('detail.urgencyOverridden', {
                  aiUrg: t(`urgency.${ticket.ai.urgency}`),
                })}
              </div>
            )}
          </section>

          {/* Proof Photo & Citizen Gallery */}
          {(ticket.proofPhotoUrl || allPhotos.length > 0) && (
            <section className="rounded-lg border border-[#E2DDD1] bg-white p-5 space-y-4">
              {ticket.proofPhotoUrl && (
                <div>
                  <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-[#17734A]">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>{t('detail.proofPhotoTitle')}</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => setLightboxUrl(ticket.proofPhotoUrl)}
                    className="group relative block overflow-hidden rounded-lg border border-emerald-200 max-w-sm"
                  >
                    <img
                      src={ticket.proofPhotoUrl}
                      alt={t('detail.proofPhotoTitle')}
                      referrerPolicy="no-referrer"
                      className="h-44 w-full object-cover transition-transform group-hover:scale-[1.02]"
                    />
                  </button>
                </div>
              )}

              {allPhotos.length > 0 && (
                <div>
                  <h2 className="mb-2 text-sm font-semibold text-[#0F2A22]">
                    {t('detail.photosTitle', { count: allPhotos.length })}
                  </h2>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {allPhotos.map((url, idx) => (
                      <button
                        key={`${url}-${idx}`}
                        type="button"
                        onClick={() => setLightboxUrl(url)}
                        className="group relative overflow-hidden rounded-lg border border-[#E2DDD1] bg-[#EFECE3]"
                      >
                        <img
                          src={url}
                          alt={`${ticket.number} #${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="h-36 w-full object-cover transition-transform group-hover:scale-[1.03]"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Report Timeline & Merged Reports */}
          <section className="rounded-lg border border-[#E2DDD1] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#0F2A22]">
                {t('detail.reportsTimelineTitle')}
              </h2>
              <span className="text-xs font-medium text-[#17734A] tabular-nums">
                {t('detail.reportsSummary', {
                  count: ticket.reportCount,
                  date: formatDateTime(ticket.createdAt, i18n.language),
                })}
              </span>
            </div>

            {reportTimeline.length > 0 && (
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={reportTimeline} margin={{ left: -16, right: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFECE3" />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#5B6661' }} />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#5B6661' }}
                    />
                    <Tooltip />
                    <Bar dataKey="count" fill="#0F2A22" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="border-t border-[#EFECE3] pt-4">
              <h3 className="mb-3 text-xs font-semibold text-[#5B6661]">
                {t('detail.reportsListTitle', { count: ticket.reports.length })}
              </h3>
              <div className="space-y-2.5 max-h-72 overflow-y-auto pe-1">
                {ticket.reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="rounded-md border border-[#EFECE3] bg-[#FAF8F3] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 text-[#5B6661]">
                      <span className="font-semibold text-[#0F2A22]">
                        {rep.citizenAlias}
                      </span>
                      <span className="font-mono-tabular">
                        {formatDateTime(rep.createdAt, i18n.language)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-[#111C18]">{rep.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Activity + Comment box */}
          <section className="rounded-lg border border-[#E2DDD1] bg-white p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#0F2A22]">
              {t('detail.activityTitle')}
            </h2>

            {(canInternalNote || canPublicComment) && (
              <form onSubmit={handleCommentForm} className="space-y-2.5 rounded-md border border-[#E2DDD1] bg-[#FAF8F3] p-3.5">
                <textarea
                  rows={2}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={t('detail.commentPlaceholder')}
                  className="w-full rounded-md border border-[#E2DDD1] bg-white p-2.5 text-sm text-[#111C18] focus-visible:outline-2 focus-visible:outline-[#17734A]"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {canInternalNote && (
                      <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-[#111C18]">
                        <input
                          type="radio"
                          name="commentVis"
                          checked={commentVis === 'internal'}
                          onChange={() => setCommentVis('internal')}
                          className="accent-[#0F2A22]"
                        />
                        <Lock className="h-3.5 w-3.5 text-[#5B6661]" aria-hidden="true" />
                        <span>{t('detail.commentInternal')}</span>
                      </label>
                    )}
                    {canPublicComment && (
                      <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-[#111C18]">
                        <input
                          type="radio"
                          name="commentVis"
                          checked={commentVis === 'public'}
                          onChange={() => setCommentVis('public')}
                          className="accent-[#17734A]"
                        />
                        <Eye className="h-3.5 w-3.5 text-[#17734A]" aria-hidden="true" />
                        <span>{t('detail.commentPublic')}</span>
                      </label>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={!commentText.trim() || commentMut.loading}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#17734A] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#125C3B] disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('detail.postComment')}</span>
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-[#EFECE3]">
              {ticket.activity.map((act) => (
                <div key={act.id} className="py-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <MessageSquare
                        className="h-3.5 w-3.5 text-[#5B6661]"
                        aria-hidden="true"
                      />
                      <span className="font-semibold text-[#0F2A22]">
                        {String(act.payload.actorName ?? act.actorId)}
                      </span>
                      <span className="text-[#5B6661]">· {act.type}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                          act.visibility === 'public'
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-stone-100 text-stone-700'
                        }`}
                      >
                        {act.visibility}
                      </span>
                    </div>
                    <span className="font-mono-tabular text-[#5B6661]">
                      {formatDateTime(act.at, i18n.language)}
                    </span>
                  </div>
                  {typeof act.payload.text === 'string' && (
                    <p className="mt-1.5 ps-5 text-sm text-[#111C18]">
                      {act.payload.text}
                    </p>
                  )}
                  {act.type === 'escalated' && (
                    <p className="mt-1 ps-5 text-xs font-medium text-rose-800">
                      {String(act.payload.from)} → {String(act.payload.to)}
                    </p>
                  )}
                  {act.type === 'status_changed' && (
                    <p className="mt-1 ps-5 text-xs text-[#5B6661]">
                      {String(act.payload.from ?? '')} → {String(act.payload.to ?? '')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Side Panel */}
        <aside className="space-y-5 lg:col-span-4">
          {/* Actions Card */}
          {(canAssign ||
            allowedNextStatuses.length > 0 ||
            canReroute ||
            canChangeUrgency) && (
            <section className="rounded-lg border border-[#E2DDD1] bg-white p-4 space-y-3">
              <h2 className="text-sm font-semibold text-[#0F2A22]">
                {t('detail.actionsTitle')}
              </h2>

              {canAssign && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAssignee(ticket.assigneeId ?? '');
                    setAssignOpen(true);
                  }}
                  className="w-full rounded-md border border-[#E2DDD1] bg-[#F6F4EE] px-3 py-2 text-xs font-semibold text-[#0F2A22] hover:bg-[#EFECE3] transition-colors"
                >
                  {t('detail.assignBtn')}
                </button>
              )}

              {allowedNextStatuses.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-[#5B6661]">
                    {t('detail.changeStatusBtn')}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {allowedNextStatuses.map((nextSt) => (
                      <button
                        key={nextSt}
                        type="button"
                        disabled={statusMut.loading}
                        onClick={() => {
                          if (nextSt === 'resolved') {
                            setProofUrl(ticket.proofPhotoUrl ?? '');
                            setResolveOpen(true);
                          } else if (nextSt === 'rejected') {
                            setRejectFr('');
                            setRejectAr('');
                            setRejectOpen(true);
                          } else {
                            statusMut.mutate({ to: nextSt });
                          }
                        }}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                          nextSt === 'resolved'
                            ? 'bg-[#17734A] text-white hover:bg-[#125C3B]'
                            : nextSt === 'rejected'
                            ? 'border border-red-200 bg-red-50 text-red-900 hover:bg-red-100'
                            : 'bg-[#0F2A22] text-white hover:bg-[#163B30]'
                        }`}
                      >
                        {t(`status.${nextSt}`)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {canReroute && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedServiceId(ticket.serviceId);
                    setRerouteOpen(true);
                  }}
                  className="w-full rounded-md border border-[#E2DDD1] bg-white px-3 py-2 text-xs font-medium text-[#111C18] hover:bg-[#F6F4EE]"
                >
                  {t('detail.rerouteBtn')}
                </button>
              )}

              {canChangeUrgency && (
                <div className="pt-1">
                  <label className="mb-1 block text-xs font-medium text-[#5B6661]">
                    {t('detail.changeUrgencyLabel')}
                  </label>
                  <select
                    disabled={urgencyMut.loading}
                    value={ticket.urgency}
                    onChange={(e) =>
                      urgencyMut.mutate(e.target.value as Urgency)
                    }
                    className="h-9 w-full rounded-md border border-[#E2DDD1] bg-white px-2.5 text-xs font-medium text-[#111C18]"
                  >
                    {URGENCY_ORDER.map((u) => (
                      <option key={u} value={u}>
                        {t(`urgency.${u}`)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </section>
          )}

          {/* Meta & Map */}
          <section className="rounded-lg border border-[#E2DDD1] bg-white p-4 space-y-4">
            <h2 className="text-sm font-semibold text-[#0F2A22]">
              {t('detail.metaTitle')}
            </h2>

            <TicketMap
              tickets={[ticket]}
              heightClass="h-[200px]"
              center={ticket.location}
            />

            {ticket.location.address && (
              <div className="text-xs font-medium text-[#111C18]">
                {ticket.location.address}
              </div>
            )}

            <dl className="divide-y divide-[#EFECE3] text-xs">
              <div className="flex justify-between gap-2 py-2">
                <dt className="text-[#5B6661]">{t('detail.commune')}</dt>
                <dd className="font-medium text-[#111C18]">
                  {commune ? t18(commune.name, i18n.language) : ticket.communeId}
                </dd>
              </div>
              <div className="flex justify-between gap-2 py-2">
                <dt className="text-[#5B6661]">{t('detail.service')}</dt>
                <dd className="font-medium text-[#111C18]">
                  {service ? t18(service.name, i18n.language) : ticket.serviceId}
                </dd>
              </div>
              <div className="flex justify-between gap-2 py-2">
                <dt className="text-[#5B6661]">{t('detail.assignee')}</dt>
                <dd className="font-medium text-[#111C18]">
                  {ticket.assigneeId ?? t('detail.unassigned')}
                </dd>
              </div>
              <div className="flex justify-between gap-2 py-2">
                <dt className="text-[#5B6661]">{t('detail.createdAt')}</dt>
                <dd className="font-mono-tabular text-[#111C18]">
                  {formatDateTime(ticket.createdAt, i18n.language)}
                </dd>
              </div>
              <div className="flex justify-between gap-2 py-2">
                <dt className="text-[#5B6661]">{t('detail.deadlineAt')}</dt>
                <dd className="text-end">
                  <div className="font-mono-tabular text-[#111C18]">
                    {formatDateTime(ticket.deadlineAt, i18n.language)}
                  </div>
                  <OverdueLabel
                    status={ticket.status}
                    deadlineAt={ticket.deadlineAt}
                    nowIso={now}
                    isOverdue={ticket.isOverdue}
                    overdueHours={ticket.overdueHours}
                  />
                </dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>

      {/* Lightbox */}
      <Modal
        open={Boolean(lightboxUrl)}
        onClose={() => setLightboxUrl(null)}
        title={ticket.number}
      >
        {lightboxUrl && (
          <img
            src={lightboxUrl}
            alt={ticket.number}
            referrerPolicy="no-referrer"
            className="max-h-[70vh] w-full rounded object-contain"
          />
        )}
      </Modal>

      {/* Public comment confirm */}
      <ConfirmDialog
        open={confirmPublicOpen}
        title={t('detail.confirmPublicTitle')}
        body={t('detail.confirmPublicBody')}
        loading={commentMut.loading}
        onCancel={() => setConfirmPublicOpen(false)}
        onConfirm={submitComment}
      />

      {/* Assign modal */}
      <Modal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title={t('detail.assignDialogTitle')}
      >
        <div className="space-y-4">
          <label className="block text-xs font-medium text-[#5B6661]">
            {t('detail.selectAssignee')}
          </label>
          <select
            value={selectedAssignee}
            onChange={(e) => setSelectedAssignee(e.target.value)}
            className="h-9 w-full rounded-md border border-[#E2DDD1] bg-white px-3 text-sm"
          >
            <option value="">—</option>
            {(assignablesQuery.data ?? []).map((u) => (
              <option key={u.id} value={u.id}>
                {u.fullName} ({tc(`roles.${u.role}`)})
              </option>
            ))}
          </select>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAssignOpen(false)}
              className="rounded-md border border-[#E2DDD1] px-4 py-2 text-xs font-medium"
            >
              {tc('actions.cancel')}
            </button>
            <button
              type="button"
              disabled={!selectedAssignee || assignMut.loading}
              onClick={async () => {
                await assignMut.mutate(selectedAssignee);
                setAssignOpen(false);
              }}
              className="rounded-md bg-[#17734A] px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
            >
              {tc('actions.confirm')}
            </button>
          </div>
        </div>
      </Modal>

      {/* Resolve modal (requires proof photo) */}
      <Modal
        open={resolveOpen}
        onClose={() => setResolveOpen(false)}
        title={t('detail.resolveDialogTitle')}
      >
        <div className="space-y-4">
          <p className="text-xs text-[#5B6661]">{t('detail.resolveProofRequired')}</p>

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-[#C8C0AE] bg-[#FAF8F3] px-4 py-4 text-xs font-medium text-[#0F2A22] hover:bg-[#EFECE3]">
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{t('detail.uploadProofLabel')}</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="sr-only"
            />
          </label>

          <button
            type="button"
            onClick={() => setProofUrl(PHOTO_ASSETS.proof)}
            className="w-full rounded-md border border-[#E2DDD1] bg-white px-3 py-2 text-xs font-medium text-[#17734A] hover:bg-[#F6F4EE]"
          >
            {t('detail.useDemoProof')}
          </button>

          {proofUrl && (
            <img
              src={proofUrl}
              alt="Proof preview"
              referrerPolicy="no-referrer"
              className="h-40 w-full rounded-md border border-[#E2DDD1] object-cover"
            />
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setResolveOpen(false)}
              className="rounded-md border border-[#E2DDD1] px-4 py-2 text-xs font-medium"
            >
              {tc('actions.cancel')}
            </button>
            <button
              type="button"
              disabled={!proofUrl || statusMut.loading}
              onClick={async () => {
                await statusMut.mutate({ to: 'resolved', proofPhotoUrl: proofUrl });
                setResolveOpen(false);
              }}
              className="rounded-md bg-[#17734A] px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
            >
              {t('status.resolved')}
            </button>
          </div>
        </div>
      </Modal>

      {/* Reject modal (requires public reason) */}
      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title={t('detail.rejectDialogTitle')}
      >
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#5B6661]">
              {t('detail.rejectReasonFr')}
            </label>
            <textarea
              rows={2}
              value={rejectFr}
              onChange={(e) => setRejectFr(e.target.value)}
              className="w-full rounded-md border border-[#E2DDD1] p-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#5B6661]">
              {t('detail.rejectReasonAr')}
            </label>
            <textarea
              rows={2}
              dir="rtl"
              value={rejectAr}
              onChange={(e) => setRejectAr(e.target.value)}
              className="w-full rounded-md border border-[#E2DDD1] p-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRejectOpen(false)}
              className="rounded-md border border-[#E2DDD1] px-4 py-2 text-xs font-medium"
            >
              {tc('actions.cancel')}
            </button>
            <button
              type="button"
              disabled={(!rejectFr.trim() && !rejectAr.trim()) || statusMut.loading}
              onClick={async () => {
                await statusMut.mutate({
                  to: 'rejected',
                  rejectionReason: { fr: rejectFr, ar: rejectAr },
                });
                setRejectOpen(false);
              }}
              className="rounded-md bg-red-700 px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
            >
              {t('status.rejected')}
            </button>
          </div>
        </div>
      </Modal>

      {/* Reroute modal */}
      <Modal
        open={rerouteOpen}
        onClose={() => setRerouteOpen(false)}
        title={t('detail.rerouteDialogTitle')}
      >
        <div className="space-y-4">
          <select
            value={selectedServiceId}
            onChange={(e) => setSelectedServiceId(e.target.value)}
            className="h-9 w-full rounded-md border border-[#E2DDD1] bg-white px-3 text-sm"
          >
            {inScopeServices.map((s) => {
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
              onClick={() => setRerouteOpen(false)}
              className="rounded-md border border-[#E2DDD1] px-4 py-2 text-xs font-medium"
            >
              {tc('actions.cancel')}
            </button>
            <button
              type="button"
              disabled={!selectedServiceId || rerouteMut.loading}
              onClick={async () => {
                await rerouteMut.mutate(selectedServiceId);
                setRerouteOpen(false);
              }}
              className="rounded-md bg-[#0F2A22] px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
            >
              {tc('actions.confirm')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
