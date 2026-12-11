import type {
  Activity,
  Area,
  Category,
  CategoryId,
  I18nText,
  PlatformRules,
  Role,
  Service,
  Ticket,
  TicketComputed,
  TicketStatus,
  TicketWithDetails,
  Urgency,
  User,
} from '@/domain/types';

export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
};

export type TicketFilters = {
  q?: string;
  status?: TicketStatus[];
  category?: CategoryId[];
  urgency?: Urgency[];
  areaId?: string;
  serviceId?: string;
  from?: string;
  to?: string;
  overdueOnly?: boolean;
  escalatedOnly?: boolean;
  sort?: 'priority' | 'createdAt' | 'reportCount' | 'overdue';
  dir?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
};

export type OverviewStats = {
  open: number;
  newToday: number;
  resolvedThisMonth: number;
  avgResolutionHours: number | null;
  overdue: number;
  critical: number;
  byCategory: { category: CategoryId; count: number }[];
  byStatus: { status: TicketStatus; count: number }[];
  timeline: { date: string; created: number; resolved: number }[];
  needsAttention: (Ticket & TicketComputed)[];
  subAreaRanking?: {
    areaId: string;
    open: number;
    overdue: number;
    resolutionRate: number;
    avgResolutionHours: number | null;
  }[];
};

export type Insights = {
  hotspots: { lat: number; lng: number; count: number; category: CategoryId }[];
  categoryTrends: {
    category: CategoryId;
    current: number;
    previous: number;
    changePct: number;
  }[];
  servicePerformance: {
    serviceId: string;
    backlog: number;
    avgResolutionHours: number | null;
    overdue: number;
  }[];
  weeklyDigest: { generatedAt: string; text: I18nText };
};

export type DashboardApi = {
  // session
  listDemoUsers(): Promise<User[]>;
  login(userId: string): Promise<User>;
  me(): Promise<User | null>;
  logout(): Promise<void>;

  // reference data
  getAreas(): Promise<Area[]>;
  getServices(filter?: { communeId?: string }): Promise<Service[]>;
  getCategories(): Promise<Category[]>;
  getRules(): Promise<PlatformRules>;

  // operations
  getOverview(params: { areaId?: string }): Promise<OverviewStats>;
  listTickets(filters: TicketFilters): Promise<Page<Ticket & TicketComputed>>;
  getTicket(id: string): Promise<TicketWithDetails & TicketComputed>;
  assignTicket(id: string, assigneeId: string): Promise<Ticket>;
  changeStatus(
    id: string,
    input: { to: TicketStatus; proofPhotoUrl?: string; rejectionReason?: I18nText }
  ): Promise<Ticket>;
  rerouteTicket(id: string, input: { serviceId: string }): Promise<Ticket>;
  changeUrgency(id: string, urgency: Urgency): Promise<Ticket>;
  addComment(
    id: string,
    input: { text: string; visibility: 'public' | 'internal' }
  ): Promise<Activity>;
  listAssignableUsers(ticketId: string): Promise<User[]>;
  getInsights(params: { areaId?: string }): Promise<Insights>;

  // admin
  upsertArea(input: Omit<Area, 'id'> & { id?: string }): Promise<Area>;
  upsertService(input: Omit<Service, 'id'> & { id?: string }): Promise<Service>;
  listUsers(filter?: { role?: Role; areaId?: string; q?: string }): Promise<User[]>;
  upsertUser(input: Omit<User, 'id'> & { id?: string }): Promise<User>;
  updateCategory(
    id: CategoryId,
    input: Partial<Omit<Category, 'id'>>
  ): Promise<Category>;
  updateRules(input: Partial<PlatformRules>): Promise<PlatformRules>;
  listModerationQueue(): Promise<(Ticket & TicketComputed)[]>;
  moderate(
    id: string,
    input: {
      action: 'approve' | 'reject';
      serviceId?: string;
      reason?: I18nText;
    }
  ): Promise<Ticket>;

  // dev only
  dev: {
    getNow(): string;
    advanceTime(hours: number): Promise<{ now: string; escalated: string[] }>;
    injectCitizenReport(input: {
      mode: 'duplicate' | 'new' | 'critical';
      communeId?: string;
    }): Promise<{ ticketId: string; merged: boolean }>;
    reset(seed?: number): Promise<void>;
  };
};
