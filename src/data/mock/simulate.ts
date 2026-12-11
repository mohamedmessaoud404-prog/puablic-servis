import { nanoid } from 'nanoid';
import { computeDeadlineAt } from '@/domain/deadline';
import { evaluateEscalations } from '@/domain/escalation';
import type { Ticket } from '@/domain/types';
import { getMockNowIso, saveDb } from './db';
import type { MockDbState } from './seed';
import { PHOTO_ASSETS, photoForCategory } from './photos';
import { DEMO_TICKET_IDS } from './seed/tickets';

export function advanceMockTime(
  db: MockDbState,
  hours: number
): { now: string; escalated: string[] } {
  db.timeOffsetHours += hours;
  const nowIso = getMockNowIso(db);

  const escalations = evaluateEscalations(
    db.tickets,
    db.activities,
    db.categories,
    db.rules,
    nowIso
  );

  const escalatedIds: string[] = [];
  for (const esc of escalations) {
    const t = db.tickets.find((item) => item.id === esc.ticketId);
    if (!t) continue;
    t.escalationLevel = esc.to;
    escalatedIds.push(t.id);
    db.activities.push({
      id: `act-${nanoid(8)}`,
      ticketId: t.id,
      type: 'escalated',
      at: nowIso,
      actorId: 'system',
      payload: { from: esc.from, to: esc.to },
      visibility: 'internal',
    });
  }

  saveDb(db);
  return { now: nowIso, escalated: escalatedIds };
}

export function injectMockCitizenReport(
  db: MockDbState,
  input: { mode: 'duplicate' | 'new' | 'critical'; communeId?: string }
): { ticketId: string; merged: boolean } {
  const nowIso = getMockNowIso(db);

  if (input.mode === 'duplicate') {
    const pothole = db.tickets.find((t) => t.id === DEMO_TICKET_IDS.POTHOLE);
    if (pothole) {
      const alias = `Citoyen #${Math.floor(7000 + Math.random() * 2900)}`;
      pothole.reportCount += 1;
      pothole.lastReportAt = nowIso;
      db.reports.push({
        id: `rep-${nanoid(8)}`,
        ticketId: pothole.id,
        citizenAlias: alias,
        createdAt: nowIso,
        text: 'Nouveau signalement citoyen : le nid-de-poule s’est encore agrandi après la pluie.',
        photoUrls: [PHOTO_ASSETS.pothole],
        location: pothole.location,
      });
      db.activities.push({
        id: `act-${nanoid(8)}`,
        ticketId: pothole.id,
        type: 'report_added',
        at: nowIso,
        actorId: 'citizen',
        payload: { alias, merged: true },
        visibility: 'public',
      });
      saveDb(db);
      return { ticketId: pothole.id, merged: true };
    }
  }

  const communes = db.areas.filter((a) => a.level === 'commune' && a.active);
  const targetCommune =
    communes.find((c) => c.id === input.communeId) ??
    communes.find((c) => c.id === 'commune-azazga') ??
    communes[0];

  const isCritical = input.mode === 'critical';
  const catId = isCritical ? 'lighting' : 'water';
  const category = db.categories.find((c) => c.id === catId)!;
  const service =
    db.services.find(
      (s) => s.communeId === targetCommune.id && s.type === category.defaultService
    ) ?? db.services.find((s) => s.communeId === targetCommune.id)!;

  const seq = db.nextTicketSeq++;
  const ticketId = `ticket-inj-${nanoid(6)}`;
  const number = `TZO-2026-${String(seq).padStart(5, '0')}`;
  const urgency = isCritical ? 'critical' : 'high';
  const deadlineAt = computeDeadlineAt(nowIso, urgency, category, db.rules);

  const lat = Number((targetCommune.center.lat + (Math.random() - 0.5) * 0.01).toFixed(5));
  const lng = Number((targetCommune.center.lng + (Math.random() - 0.5) * 0.01).toFixed(5));

  const newTicket: Ticket = {
    id: ticketId,
    number,
    ai: {
      title: isCritical
        ? {
            fr: 'Câble électrique tombé sur la voie publique',
            ar: 'سقوط كابل كهربائي في الطريق العمومي',
          }
        : {
            fr: 'Rupture de canalisation d’eau potable',
            ar: 'انكسار قناة المياه الصالحة للشرب',
          },
      summary: isCritical
        ? {
            fr: 'Conducteur électrique nu signalé sur le trottoir à proximité d’un passage scolaire.',
            ar: 'سلك كهربائي مكشوف على الرصيف قرب ممر التلاميذ.',
          }
        : {
            fr: 'Écoulement important constaté par un riverain sur la chaussée.',
            ar: 'تسرب معتبر للمياه أبلغ عنه مواطن في الطريق.',
          },
      category: catId,
      urgency,
      urgencyReason: isCritical
        ? {
            fr: 'Risque électrique immédiat pour les passants.',
            ar: 'خطر كهربائي فوري على المارة.',
          }
        : {
            fr: 'Perturbation du réseau d’alimentation.',
            ar: 'اضطراب في شبكة التوزيع.',
          },
      confidence: 'high',
    },
    category: catId,
    urgency,
    status: 'new',
    location: {
      lat,
      lng,
      address: `${targetCommune.name.fr}`,
    },
    communeId: targetCommune.id,
    serviceId: service.id,
    assigneeId: null,
    createdAt: nowIso,
    lastReportAt: nowIso,
    reportCount: 1,
    deadlineAt,
    escalationLevel: 'service',
    resolvedAt: null,
    closedAt: null,
    proofPhotoUrl: null,
    rejectionReason: null,
    flagged: null,
  };

  db.tickets.unshift(newTicket);
  db.reports.push({
    id: `rep-${nanoid(8)}`,
    ticketId,
    citizenAlias: `Citoyen #${Math.floor(8000 + Math.random() * 1900)}`,
    createdAt: nowIso,
    text: isCritical
      ? 'خيط تريسيتي طايح ف الأرض قدام المدرسة، عجلوا من فضلكم!'
      : 'Fuite d’eau importante devant l’immeuble depuis ce matin.',
    photoUrls: [isCritical ? PHOTO_ASSETS.cable : photoForCategory(catId)],
    location: { lat, lng },
  });

  db.activities.push({
    id: `act-${nanoid(8)}`,
    ticketId,
    type: 'report_added',
    at: nowIso,
    actorId: 'citizen',
    payload: { merged: false },
    visibility: 'public',
  });

  saveDb(db);
  return { ticketId, merged: false };
}
