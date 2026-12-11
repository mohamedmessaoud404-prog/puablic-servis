export type Lang = 'ar' | 'fr';
export type I18nText = { ar: string; fr: string };

// ---------- Hierarchy ----------
export type AreaLevel = 'ministry' | 'wilaya' | 'daira' | 'commune';
export type Area = {
  id: string;
  level: AreaLevel;
  name: I18nText;
  parentId: string | null; // ministry has null
  center: { lat: number; lng: number };
  active: boolean;
};

export type ServiceType =
  | 'roads'
  | 'water'
  | 'sanitation'
  | 'lighting'
  | 'waste'
  | 'technical';

export type Service = {
  id: string;
  communeId: string;
  type: ServiceType;
  name: I18nText;
  active: boolean;
};

// ---------- Users ----------
export type Role =
  | 'service_agent'
  | 'service_manager'
  | 'commune_official'
  | 'daira_official'
  | 'wilaya_official'
  | 'ministry'
  | 'platform_admin';

export type User = {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  areaId: string; // scope root (commune for service roles)
  serviceId?: string; // service roles only
  active: boolean;
};

// ---------- Categories ----------
export type CategoryId =
  | 'roads'
  | 'water'
  | 'sewage'
  | 'lighting'
  | 'waste'
  | 'public_spaces'
  | 'other';

export type Category = {
  id: CategoryId;
  name: I18nText;
  icon: string;
  defaultService: ServiceType;
  deadlineHours: number;
  duplicateRadiusMeters: number;
};

export type EscalationLevel = 'service' | 'commune' | 'daira' | 'wilaya' | 'ministry';

export type PlatformRules = {
  criticalDeadlineHours: number; // 24
  autoCloseDays: number; // 7
  escalationEnabled: Record<EscalationLevel, boolean>;
};

// ---------- Tickets ----------
export type Urgency = 'critical' | 'high' | 'medium' | 'low';

export type TicketStatus =
  | 'new'
  | 'assigned'
  | 'in_progress'
  | 'resolved'
  | 'closed'
  | 'rejected'
  | 'reopened';

export type CitizenReport = {
  id: string;
  ticketId: string;
  citizenAlias: string; // never a phone number
  createdAt: string; // ISO
  text: string;
  photoUrls: string[];
  location: { lat: number; lng: number };
};

export type AiAnalysis = {
  title: I18nText;
  summary: I18nText;
  category: CategoryId;
  urgency: Urgency;
  urgencyReason: I18nText;
  confidence: 'high' | 'low';
};

export type ActivityType =
  | 'report_added'
  | 'ai_analyzed'
  | 'status_changed'
  | 'assigned'
  | 'rerouted'
  | 'urgency_changed'
  | 'escalated'
  | 'public_comment'
  | 'internal_note'
  | 'proof_uploaded'
  | 'citizen_confirmed'
  | 'citizen_reopened';

export type Activity = {
  id: string;
  ticketId: string;
  type: ActivityType;
  at: string; // ISO
  actorId: string | 'system' | 'citizen' | 'ai';
  payload: Record<string, unknown>;
  visibility: 'public' | 'internal';
};

export type TicketFlagReason =
  | 'photo_rejected'
  | 'low_confidence'
  | 'spam'
  | 'agent_flag';

export type Ticket = {
  id: string;
  number: string; // e.g. "TZO-2026-00042"
  ai: AiAnalysis;
  category: CategoryId;
  urgency: Urgency;
  status: TicketStatus;
  location: { lat: number; lng: number; address?: string };
  communeId: string;
  serviceId: string;
  assigneeId: string | null;
  createdAt: string;
  lastReportAt: string;
  reportCount: number;
  deadlineAt: string;
  escalationLevel: EscalationLevel;
  resolvedAt: string | null;
  closedAt: string | null;
  proofPhotoUrl: string | null;
  rejectionReason: I18nText | null;
  flagged: null | { reason: TicketFlagReason; note?: string };
};

export type TicketWithDetails = Ticket & {
  reports: CitizenReport[];
  activity: Activity[];
};

export type TicketComputed = {
  isOverdue: boolean;
  overdueHours: number;
  priorityScore: number;
  ageHours: number;
};
