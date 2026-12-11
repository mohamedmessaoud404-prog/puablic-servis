import { nanoid } from 'nanoid';
import { ALL_STATUSES, CATEGORIES, STATUS_OPEN } from '@/domain/constants';
import { recomputeDeadlineOnUrgencyChange } from '@/domain/deadline';
import { validateTransition } from '@/domain/lifecycle';
import { can } from '@/domain/permissions';
import { computeTicketMeta } from '@/domain/priority';
import {
  getChildAreas,
  getDescendantAreaIds,
  isAreaInUserScope,
  isEscalatedToUser,
  isInScope,
} from '@/domain/scope';
import type {
  Activity,
  Area,
  CategoryId,
  Service,
  Ticket,
  TicketComputed,
  TicketStatus,
  User,
} from '@/domain/types';
import type { DashboardApi, Insights, OverviewStats, Page, TicketFilters } from '../api';
import { ForbiddenError, NotFoundError, ValidationError } from '../errors';
import { getMockNowIso, loadDb, resetDb, saveDb } from './db';
import { maybeDelay } from './latency';
import { advanceMockTime, injectMockCitizenReport } from './simulate';

function requireUser(db = loadDb()): User {
  const user = db.users.find((u) => u.id === db.currentUserId && u.active);
  if (!user) throw new ForbiddenError('Authentication required');
  return user;
}

function attachComputed(
  tickets: Ticket[],
  nowIso: string
): Array<Ticket & TicketComputed> {
  return tickets.map((t) => ({
    ...t,
    ...computeTicketMeta(t, nowIso),
  }));
}

export function createMockApi(): DashboardApi {
  return {
    async listDemoUsers() {
      await maybeDelay();
      const db = loadDb();
      const demoIds = new Set([
        'user-karim',
        'user-nadia',
        'user-yacine',
        'user-samir',
        'user-leila',
        'user-mourad',
        'user-amel',
        'user-admin',
      ]);
      return db.users.filter((u) => demoIds.has(u.id));
    },

    async login(userId) {
      await maybeDelay();
      const db = loadDb();
      const user = db.users.find((u) => u.id === userId && u.active);
      if (!user) throw new NotFoundError('User not found or inactive');
      db.currentUserId = user.id;
      saveDb(db);
      return structuredClone(user);
    },

    async me() {
      const db = loadDb();
      if (!db.currentUserId) return null;
      const user = db.users.find((u) => u.id === db.currentUserId && u.active);
      return user ? structuredClone(user) : null;
    },

    async logout() {
      const db = loadDb();
      db.currentUserId = null;
      saveDb(db);
    },

    async getAreas() {
      await maybeDelay();
      const db = loadDb();
      return structuredClone(db.areas);
    },

    async getServices(filter) {
      await maybeDelay();
      const db = loadDb();
      let list = db.services;
      if (filter?.communeId) {
        list = list.filter((s) => s.communeId === filter.communeId);
      }
      return structuredClone(list);
    },

    async getCategories() {
      await maybeDelay();
      return structuredClone(loadDb().categories);
    },

    async getRules() {
      await maybeDelay();
      return structuredClone(loadDb().rules);
    },

    async getOverview(params) {
      await maybeDelay();
      const db = loadDb();
      const user = requireUser(db);
      const nowIso = getMockNowIso(db);
      const nowMs = Date.parse(nowIso);
      const todayKey = nowIso.slice(0, 10);
      const monthKey = nowIso.slice(0, 7);

      const scoped = db.tickets.filter((t) => isInScope(user, t, db.areas));
      const areaFiltered =
        params.areaId && isAreaInUserScope(user, params.areaId, db.areas)
          ? (() => {
              const allowed = getDescendantAreaIds(params.areaId!, db.areas);
              return scoped.filter((t) => allowed.has(t.communeId));
            })()
          : scoped;

      const withMeta = attachComputed(areaFiltered, nowIso);

      const openTickets = withMeta.filter((t) => STATUS_OPEN.includes(t.status));
      const newToday = withMeta.filter((t) => t.createdAt.slice(0, 10) === todayKey).length;
      const resolvedThisMonthList = withMeta.filter(
        (t) =>
          (t.status === 'resolved' || t.status === 'closed') &&
          t.resolvedAt?.slice(0, 7) === monthKey
      );

      const resolvedWithTimes = withMeta.filter((t) => t.resolvedAt);
      const avgResolutionHours =
        resolvedWithTimes.length > 0
          ? Math.round(
              resolvedWithTimes.reduce(
                (acc, t) =>
                  acc + (Date.parse(t.resolvedAt!) - Date.parse(t.createdAt)) / (3600 * 1000),
                0
              ) / resolvedWithTimes.length
            )
          : null;

      const overdue = openTickets.filter((t) => t.isOverdue).length;
      const critical = openTickets.filter((t) => t.urgency === 'critical').length;

      const byCategory = CATEGORIES.map((c) => ({
        category: c.id,
        count: withMeta.filter((t) => t.category === c.id).length,
      }));

      const byStatus = ALL_STATUSES.map((s) => ({
        status: s,
        count: withMeta.filter((t) => t.status === s).length,
      }));

      const timeline: { date: string; created: number; resolved: number }[] = [];
      for (let d = 29; d >= 0; d--) {
        const dayIso = new Date(nowMs - d * 24 * 3600 * 1000).toISOString().slice(0, 10);
        timeline.push({
          date: dayIso,
          created: withMeta.filter((t) => t.createdAt.slice(0, 10) === dayIso).length,
          resolved: withMeta.filter((t) => t.resolvedAt?.slice(0, 10) === dayIso).length,
        });
      }

      const needsAttention = [...openTickets]
        .filter(
          (t) =>
            t.urgency === 'critical' ||
            t.isOverdue ||
            t.escalationLevel !== 'service' ||
            t.urgency === 'high'
        )
        .sort((a, b) => b.priorityScore - a.priorityScore)
        .slice(0, 8);

      const effectiveAreaId =
        params.areaId && isAreaInUserScope(user, params.areaId, db.areas)
          ? params.areaId
          : user.areaId;
      const effectiveArea = db.areas.find((a) => a.id === effectiveAreaId);
      let subAreaRanking: OverviewStats['subAreaRanking'];

      if (
        effectiveArea &&
        (effectiveArea.level === 'ministry' ||
          effectiveArea.level === 'wilaya' ||
          effectiveArea.level === 'daira')
      ) {
        const children = getChildAreas(effectiveArea.id, db.areas);
        subAreaRanking = children.map((child) => {
          const desc = getDescendantAreaIds(child.id, db.areas);
          const subTickets = withMeta.filter((t) => desc.has(t.communeId));
          const subOpen = subTickets.filter((t) => STATUS_OPEN.includes(t.status));
          const subOverdue = subOpen.filter((t) => t.isOverdue).length;
          const subResolved = subTickets.filter(
            (t) => t.status === 'resolved' || t.status === 'closed'
          );
          const resolutionRate =
            subTickets.length > 0
              ? Math.round((subResolved.length / subTickets.length) * 100)
              : 0;
          const subAvg =
            subResolved.length > 0
              ? Math.round(
                  subResolved.reduce(
                    (acc, t) =>
                      acc +
                      (Date.parse(t.resolvedAt ?? nowIso) - Date.parse(t.createdAt)) /
                        (3600 * 1000),
                    0
                  ) / subResolved.length
                )
              : null;

          return {
            areaId: child.id,
            open: subOpen.length,
            overdue: subOverdue,
            resolutionRate,
            avgResolutionHours: subAvg,
          };
        });
      }

      return {
        open: openTickets.length,
        newToday,
        resolvedThisMonth: resolvedThisMonthList.length,
        avgResolutionHours,
        overdue,
        critical,
        byCategory,
        byStatus,
        timeline,
        needsAttention: structuredClone(needsAttention),
        subAreaRanking,
      };
    },

    async listTickets(filters: TicketFilters): Promise<Page<Ticket & TicketComputed>> {
      await maybeDelay();
      const db = loadDb();
      const user = requireUser(db);
      const nowIso = getMockNowIso(db);

      let list = db.tickets.filter((t) => isInScope(user, t, db.areas));

      if (filters.areaId && isAreaInUserScope(user, filters.areaId, db.areas)) {
        const desc = getDescendantAreaIds(filters.areaId, db.areas);
        list = list.filter((t) => desc.has(t.communeId));
      }
      if (filters.serviceId) {
        list = list.filter((t) => t.serviceId === filters.serviceId);
      }
      if (filters.status && filters.status.length > 0) {
        list = list.filter((t) => filters.status!.includes(t.status));
      }
      if (filters.category && filters.category.length > 0) {
        list = list.filter((t) => filters.category!.includes(t.category));
      }
      if (filters.urgency && filters.urgency.length > 0) {
        list = list.filter((t) => filters.urgency!.includes(t.urgency));
      }
      if (filters.from) {
        const fromMs = Date.parse(filters.from);
        list = list.filter((t) => Date.parse(t.createdAt) >= fromMs);
      }
      if (filters.to) {
        const toMs = Date.parse(filters.to) + 24 * 3600 * 1000;
        list = list.filter((t) => Date.parse(t.createdAt) <= toMs);
      }
      if (filters.q && filters.q.trim()) {
        const q = filters.q.trim().toLowerCase();
        list = list.filter(
          (t) =>
            t.number.toLowerCase().includes(q) ||
            t.ai.title.fr.toLowerCase().includes(q) ||
            t.ai.title.ar.toLowerCase().includes(q) ||
            (t.location.address?.toLowerCase().includes(q) ?? false)
        );
      }
      if (filters.escalatedOnly) {
        list = list.filter((t) => isEscalatedToUser(user, t, db.areas));
      }

      let computed = attachComputed(list, nowIso);
      if (filters.overdueOnly) {
        computed = computed.filter((t) => t.isOverdue);
      }

      const sortBy = filters.sort ?? 'priority';
      const dir = filters.dir === 'asc' ? 1 : -1;
      computed.sort((a, b) => {
        switch (sortBy) {
          case 'createdAt':
            return (Date.parse(a.createdAt) - Date.parse(b.createdAt)) * dir;
          case 'reportCount':
            return (a.reportCount - b.reportCount) * dir;
          case 'overdue':
            return (a.overdueHours - b.overdueHours) * dir;
          case 'priority':
          default:
            return (a.priorityScore - b.priorityScore) * dir;
        }
      });

      const pageSize = filters.pageSize ?? 25;
      const page = Math.max(1, filters.page ?? 1);
      const total = computed.length;
      const start = (page - 1) * pageSize;
      const items = computed.slice(start, start + pageSize);

      return {
        items: structuredClone(items),
        total,
        page,
        pageSize,
      };
    },

    async getTicket(id) {
      await maybeDelay();
      const db = loadDb();
      const user = requireUser(db);
      const ticket = db.tickets.find((t) => t.id === id);
      if (!ticket) throw new NotFoundError('Ticket not found');
      if (!can(user, 'ticket.view', ticket, db.areas)) {
        throw new ForbiddenError('Ticket is outside your scope');
      }

      const nowIso = getMockNowIso(db);
      const reports = db.reports
        .filter((r) => r.ticketId === ticket.id)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      const activity = db.activities
        .filter((a) => a.ticketId === ticket.id)
        .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

      return structuredClone({
        ...ticket,
        ...computeTicketMeta(ticket, nowIso),
        reports,
        activity,
      });
    },

    async assignTicket(id, assigneeId) {
      await maybeDelay();
      const db = loadDb();
      const user = requireUser(db);
      const ticket = db.tickets.find((t) => t.id === id);
      if (!ticket) throw new NotFoundError('Ticket not found');
      if (!can(user, 'ticket.assign', ticket, db.areas)) {
        throw new ForbiddenError('Cannot assign this ticket');
      }
      const assignee = db.users.find((u) => u.id === assigneeId && u.active);
      if (!assignee) throw new ValidationError('Invalid assignee', { assigneeId: 'Unknown user' });

      const nowIso = getMockNowIso(db);
      const prevStatus = ticket.status;
      ticket.assigneeId = assignee.id;
      if (ticket.status === 'new' || ticket.status === 'reopened') {
        ticket.status = 'assigned';
      }

      db.activities.push({
        id: `act-${nanoid(8)}`,
        ticketId: ticket.id,
        type: 'assigned',
        at: nowIso,
        actorId: user.id,
        payload: { assigneeId: assignee.id, assigneeName: assignee.fullName, prevStatus },
        visibility: 'public',
      });

      saveDb(db);
      return structuredClone(ticket);
    },

    async changeStatus(id, input) {
      await maybeDelay();
      const db = loadDb();
      const user = requireUser(db);
      const ticket = db.tickets.find((t) => t.id === id);
      if (!ticket) throw new NotFoundError('Ticket not found');

      if (input.to === 'rejected') {
        if (!can(user, 'ticket.reject', ticket, db.areas)) {
          throw new ForbiddenError('Cannot reject ticket');
        }
      } else {
        if (!can(user, 'ticket.changeStatus', ticket, db.areas)) {
          throw new ForbiddenError('Cannot change ticket status');
        }
        if (
          user.role === 'service_agent' &&
          input.to !== 'in_progress' &&
          input.to !== 'resolved'
        ) {
          throw new ForbiddenError('Agents can only set In Progress or Resolved');
        }
      }

      const check = validateTransition({
        from: ticket.status,
        to: input.to,
        proofPhotoUrl: input.proofPhotoUrl,
        rejectionReason: input.rejectionReason,
      });
      if (!check.ok) {
        throw new ValidationError(check.message, { [check.field]: check.message });
      }

      const nowIso = getMockNowIso(db);
      const from = ticket.status;
      ticket.status = input.to;

      if (input.to === 'resolved') {
        ticket.resolvedAt = nowIso;
        ticket.proofPhotoUrl = input.proofPhotoUrl!;
        db.activities.push({
          id: `act-${nanoid(8)}`,
          ticketId: ticket.id,
          type: 'proof_uploaded',
          at: nowIso,
          actorId: user.id,
          payload: { photoUrl: input.proofPhotoUrl },
          visibility: 'public',
        });
      }

      if (input.to === 'rejected' && input.rejectionReason) {
        const fr = input.rejectionReason.fr?.trim() || input.rejectionReason.ar.trim();
        const ar = input.rejectionReason.ar?.trim() || input.rejectionReason.fr.trim();
        ticket.rejectionReason = { fr, ar };
      }

      db.activities.push({
        id: `act-${nanoid(8)}`,
        ticketId: ticket.id,
        type: 'status_changed',
        at: nowIso,
        actorId: user.id,
        payload: { from, to: input.to, rejectionReason: ticket.rejectionReason },
        visibility: 'public',
      });

      saveDb(db);
      return structuredClone(ticket);
    },

    async rerouteTicket(id, input) {
      await maybeDelay();
      const db = loadDb();
      const user = requireUser(db);
      const ticket = db.tickets.find((t) => t.id === id);
      if (!ticket) throw new NotFoundError('Ticket not found');
      if (!can(user, 'ticket.reroute', ticket, db.areas)) {
        throw new ForbiddenError('Cannot reroute ticket');
      }

      const service = db.services.find((s) => s.id === input.serviceId && s.active);
      if (!service) {
        throw new ValidationError('Invalid service', { serviceId: 'Service not found' });
      }

      const nowIso = getMockNowIso(db);
      const prevServiceId = ticket.serviceId;
      ticket.serviceId = service.id;
      ticket.communeId = service.communeId;
      ticket.assigneeId = null;

      // Update category to match service type when appropriate
      const matchingCat = db.categories.find((c) => c.defaultService === service.type);
      if (matchingCat) {
        ticket.category = matchingCat.id;
      }

      db.activities.push({
        id: `act-${nanoid(8)}`,
        ticketId: ticket.id,
        type: 'rerouted',
        at: nowIso,
        actorId: user.id,
        payload: { fromServiceId: prevServiceId, toServiceId: service.id },
        visibility: 'internal',
      });

      saveDb(db);
      return structuredClone(ticket);
    },

    async changeUrgency(id, urgency) {
      await maybeDelay();
      const db = loadDb();
      const user = requireUser(db);
      const ticket = db.tickets.find((t) => t.id === id);
      if (!ticket) throw new NotFoundError('Ticket not found');
      if (!can(user, 'ticket.changeUrgency', ticket, db.areas)) {
        throw new ForbiddenError('Cannot change urgency');
      }

      const nowIso = getMockNowIso(db);
      const from = ticket.urgency;
      ticket.urgency = urgency;
      const cat = db.categories.find((c) => c.id === ticket.category);
      ticket.deadlineAt = recomputeDeadlineOnUrgencyChange(
        ticket,
        urgency,
        nowIso,
        cat,
        db.rules
      );

      db.activities.push({
        id: `act-${nanoid(8)}`,
        ticketId: ticket.id,
        type: 'urgency_changed',
        at: nowIso,
        actorId: user.id,
        payload: { from, to: urgency },
        visibility: 'internal',
      });

      saveDb(db);
      return structuredClone(ticket);
    },

    async addComment(id, input) {
      await maybeDelay();
      const db = loadDb();
      const user = requireUser(db);
      const ticket = db.tickets.find((t) => t.id === id);
      if (!ticket) throw new NotFoundError('Ticket not found');

      const perm =
        input.visibility === 'public' ? 'ticket.publicComment' : 'ticket.internalNote';
      if (!can(user, perm, ticket, db.areas)) {
        throw new ForbiddenError('Cannot add comment of this visibility');
      }
      if (!input.text.trim()) {
        throw new ValidationError('Comment cannot be empty', { text: 'Required' });
      }

      const nowIso = getMockNowIso(db);
      const activity: Activity = {
        id: `act-${nanoid(8)}`,
        ticketId: ticket.id,
        type: input.visibility === 'public' ? 'public_comment' : 'internal_note',
        at: nowIso,
        actorId: user.id,
        payload: { text: input.text.trim(), actorName: user.fullName, role: user.role },
        visibility: input.visibility,
      };
      db.activities.push(activity);
      saveDb(db);
      return structuredClone(activity);
    },

    async listAssignableUsers(ticketId) {
      await maybeDelay();
      const db = loadDb();
      const user = requireUser(db);
      const ticket = db.tickets.find((t) => t.id === ticketId);
      if (!ticket) throw new NotFoundError('Ticket not found');
      if (!can(user, 'ticket.view', ticket, db.areas)) {
        throw new ForbiddenError('Out of scope');
      }
      return structuredClone(
        db.users.filter(
          (u) =>
            u.active &&
            u.serviceId === ticket.serviceId &&
            (u.role === 'service_agent' || u.role === 'service_manager')
        )
      );
    },

    async getInsights(params): Promise<Insights> {
      await maybeDelay();
      const db = loadDb();
      const user = requireUser(db);
      const nowIso = getMockNowIso(db);
      const nowMs = Date.parse(nowIso);

      let scoped = db.tickets.filter((t) => isInScope(user, t, db.areas));
      if (params.areaId && isAreaInUserScope(user, params.areaId, db.areas)) {
        const desc = getDescendantAreaIds(params.areaId, db.areas);
        scoped = scoped.filter((t) => desc.has(t.communeId));
      }

      const withMeta = attachComputed(scoped, nowIso);
      const hotspots = withMeta
        .filter((t) => STATUS_OPEN.includes(t.status) || t.reportCount >= 3)
        .map((t) => ({
          lat: t.location.lat,
          lng: t.location.lng,
          count: t.reportCount,
          category: t.category,
        }));

      const thirtyDaysMs = 30 * 24 * 3600 * 1000;
      const categoryTrends = CATEGORIES.map((c) => {
        const current = withMeta.filter(
          (t) => t.category === c.id && nowMs - Date.parse(t.createdAt) <= thirtyDaysMs
        ).length;
        const previous = withMeta.filter((t) => {
          const age = nowMs - Date.parse(t.createdAt);
          return t.category === c.id && age > thirtyDaysMs && age <= 2 * thirtyDaysMs;
        }).length;
        const changePct =
          previous === 0
            ? current > 0
              ? 100
              : 0
            : Math.round(((current - previous) / previous) * 100);
        return { category: c.id, current, previous, changePct };
      });

      const serviceIds = new Set(withMeta.map((t) => t.serviceId));
      const servicePerformance = Array.from(serviceIds).map((srvId) => {
        const list = withMeta.filter((t) => t.serviceId === srvId);
        const open = list.filter((t) => STATUS_OPEN.includes(t.status));
        const overdue = open.filter((t) => t.isOverdue).length;
        const resolved = list.filter((t) => t.resolvedAt);
        const avgResolutionHours =
          resolved.length > 0
            ? Math.round(
                resolved.reduce(
                  (acc, t) =>
                    acc + (Date.parse(t.resolvedAt!) - Date.parse(t.createdAt)) / (3600 * 1000),
                  0
                ) / resolved.length
              )
            : null;
        return {
          serviceId: srvId,
          backlog: open.length,
          avgResolutionHours,
          overdue,
        };
      });

      const weekTickets = withMeta.filter(
        (t) => nowMs - Date.parse(t.createdAt) <= 7 * 24 * 3600 * 1000
      );
      const openAll = withMeta.filter((t) => STATUS_OPEN.includes(t.status));
      const overdueCount = openAll.filter((t) => t.isOverdue).length;
      const critCount = openAll.filter((t) => t.urgency === 'critical').length;
      const slowest = [...servicePerformance]
        .filter((s) => s.avgResolutionHours !== null)
        .sort((a, b) => (b.avgResolutionHours ?? 0) - (a.avgResolutionHours ?? 0))[0];
      const slowestSrv = slowest ? db.services.find((s) => s.id === slowest.serviceId) : null;
      const slowestCommune = slowestSrv
        ? db.areas.find((a) => a.id === slowestSrv.communeId)
        : null;

      const areaObj = db.areas.find((a) => a.id === (params.areaId ?? user.areaId));

      const digestFr = `Cette semaine dans ${areaObj?.name.fr ?? 'votre périmètre'} : ${weekTickets.length} nouveaux tickets créés, ${critCount} cas critiques ouverts et ${overdueCount} tickets en retard de traitement.${
        slowestSrv && slowestCommune
          ? ` Le service ${slowestSrv.name.fr} (${slowestCommune.name.fr}) présente le délai moyen le plus élevé (${Math.round((slowest.avgResolutionHours ?? 0) / 24 * 10) / 10} jours).`
          : ''
      }`;

      const digestAr = `هذا الأسبوع في ${areaObj?.name.ar ?? 'نطاقكم'}: تم تسجيل ${weekTickets.length} تذاكر جديدة، مع ${critCount} حالات حرجة مفتوحة و${overdueCount} تذاكر متأخرة عن المهلة.${
        slowestSrv && slowestCommune
          ? ` تسجل مصلحة ${slowestSrv.name.ar} (${slowestCommune.name.ar}) أطول متوسط مدة معالجة (${Math.round((slowest.avgResolutionHours ?? 0) / 24 * 10) / 10} يوم).`
          : ''
      }`;

      return {
        hotspots,
        categoryTrends,
        servicePerformance,
        weeklyDigest: {
          generatedAt: nowIso,
          text: { fr: digestFr, ar: digestAr },
        },
      };
    },

    // ---------- Admin ----------
    async upsertArea(input) {
      await maybeDelay();
      const db = loadDb();
      const user = requireUser(db);
      if (!can(user, 'admin.manage')) throw new ForbiddenError('Admin required');

      if (!input.name.fr.trim() || !input.name.ar.trim()) {
        throw new ValidationError('Both French and Arabic names are required', {
          name: 'Required',
        });
      }

      if (input.id) {
        const existing = db.areas.find((a) => a.id === input.id);
        if (!existing) throw new NotFoundError('Area not found');
        Object.assign(existing, input);
        saveDb(db);
        return structuredClone(existing);
      }

      const created: Area = {
        ...input,
        id: `area-${nanoid(6)}`,
      };
      db.areas.push(created);
      saveDb(db);
      return structuredClone(created);
    },

    async upsertService(input) {
      await maybeDelay();
      const db = loadDb();
      const user = requireUser(db);
      if (!can(user, 'admin.manage')) throw new ForbiddenError('Admin required');

      if (input.id) {
        const existing = db.services.find((s) => s.id === input.id);
        if (!existing) throw new NotFoundError('Service not found');
        Object.assign(existing, input);
        saveDb(db);
        return structuredClone(existing);
      }

      const created: Service = {
        ...input,
        id: `srv-${nanoid(6)}`,
      };
      db.services.push(created);
      saveDb(db);
      return structuredClone(created);
    },

    async listUsers(filter) {
      await maybeDelay();
      const db = loadDb();
      const user = requireUser(db);
      if (!can(user, 'admin.manage')) throw new ForbiddenError('Admin required');

      let list = db.users;
      if (filter?.role) list = list.filter((u) => u.role === filter.role);
      if (filter?.areaId) list = list.filter((u) => u.areaId === filter.areaId);
      if (filter?.q?.trim()) {
        const q = filter.q.trim().toLowerCase();
        list = list.filter(
          (u) =>
            u.fullName.toLowerCase().includes(q) ||
            u.email.toLowerCase().includes(q)
        );
      }
      return structuredClone(list);
    },

    async upsertUser(input) {
      await maybeDelay();
      const db = loadDb();
      const user = requireUser(db);
      if (!can(user, 'admin.manage')) throw new ForbiddenError('Admin required');

      if (
        (input.role === 'service_agent' || input.role === 'service_manager') &&
        !input.serviceId
      ) {
        throw new ValidationError('Service role requires a serviceId', {
          serviceId: 'Required for service roles',
        });
      }

      if (input.id) {
        const existing = db.users.find((u) => u.id === input.id);
        if (!existing) throw new NotFoundError('User not found');
        Object.assign(existing, input);
        saveDb(db);
        return structuredClone(existing);
      }

      const created: User = {
        ...input,
        id: `user-${nanoid(6)}`,
      };
      db.users.push(created);
      saveDb(db);
      return structuredClone(created);
    },

    async updateCategory(id: CategoryId, input) {
      await maybeDelay();
      const db = loadDb();
      const user = requireUser(db);
      if (!can(user, 'admin.manage')) throw new ForbiddenError('Admin required');

      const cat = db.categories.find((c) => c.id === id);
      if (!cat) throw new NotFoundError('Category not found');
      Object.assign(cat, input);
      saveDb(db);
      return structuredClone(cat);
    },

    async updateRules(input) {
      await maybeDelay();
      const db = loadDb();
      const user = requireUser(db);
      if (!can(user, 'admin.manage')) throw new ForbiddenError('Admin required');

      db.rules = {
        ...db.rules,
        ...input,
        escalationEnabled: {
          ...db.rules.escalationEnabled,
          ...(input.escalationEnabled ?? {}),
        },
      };
      saveDb(db);
      return structuredClone(db.rules);
    },

    async listModerationQueue() {
      await maybeDelay();
      const db = loadDb();
      const user = requireUser(db);
      if (!can(user, 'admin.manage')) throw new ForbiddenError('Admin required');
      const nowIso = getMockNowIso(db);
      const flagged = db.tickets.filter((t) => t.flagged !== null);
      return structuredClone(attachComputed(flagged, nowIso));
    },

    async moderate(id, input) {
      await maybeDelay();
      const db = loadDb();
      const user = requireUser(db);
      if (!can(user, 'admin.manage')) throw new ForbiddenError('Admin required');

      const ticket = db.tickets.find((t) => t.id === id);
      if (!ticket) throw new NotFoundError('Ticket not found');
      const nowIso = getMockNowIso(db);

      if (input.action === 'approve') {
        ticket.flagged = null;
        if (input.serviceId) {
          const srv = db.services.find((s) => s.id === input.serviceId);
          if (srv) {
            ticket.serviceId = srv.id;
            ticket.communeId = srv.communeId;
          }
        }
        db.activities.push({
          id: `act-${nanoid(8)}`,
          ticketId: ticket.id,
          type: 'rerouted',
          at: nowIso,
          actorId: user.id,
          payload: { moderated: 'approved', serviceId: ticket.serviceId },
          visibility: 'internal',
        });
      } else {
        const reasonFr = input.reason?.fr?.trim() || 'Signalement rejeté après modération.';
        const reasonAr = input.reason?.ar?.trim() || 'تم رفض البلاغ بعد المراجعة.';
        ticket.flagged = null;
        ticket.status = 'rejected';
        ticket.rejectionReason = { fr: reasonFr, ar: reasonAr };
        db.activities.push({
          id: `act-${nanoid(8)}`,
          ticketId: ticket.id,
          type: 'status_changed',
          at: nowIso,
          actorId: user.id,
          payload: { to: 'rejected', moderated: 'rejected' },
          visibility: 'public',
        });
      }

      saveDb(db);
      return structuredClone(ticket);
    },

    dev: {
      getNow() {
        return getMockNowIso(loadDb());
      },
      async advanceTime(hours) {
        await maybeDelay();
        const db = loadDb();
        return advanceMockTime(db, hours);
      },
      async injectCitizenReport(input) {
        await maybeDelay();
        const db = loadDb();
        return injectMockCitizenReport(db, input);
      },
      async reset(seed) {
        await maybeDelay();
        resetDb(seed);
      },
    },
  };
}
