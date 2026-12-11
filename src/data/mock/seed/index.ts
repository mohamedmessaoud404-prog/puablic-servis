import { CATEGORIES, DEFAULT_RULES } from '@/domain/constants';
import type {
  Activity,
  Area,
  Category,
  CitizenReport,
  PlatformRules,
  Service,
  Ticket,
  User,
} from '@/domain/types';
import { buildSeedServices, SEED_AREAS } from './hierarchy';
import { buildSeedTickets } from './tickets';
import { buildSeedUsers } from './users';

export type MockDbState = {
  version: number;
  seed: number;
  timeOffsetHours: number;
  baseNowIso: string;
  currentUserId: string | null;
  areas: Area[];
  services: Service[];
  users: User[];
  categories: Category[];
  rules: PlatformRules;
  tickets: Ticket[];
  reports: CitizenReport[];
  activities: Activity[];
  nextTicketSeq: number;
};

export const MOCK_DB_VERSION = 1;

export function buildSeed(seed = 2026): MockDbState {
  const baseNowIso = new Date().toISOString();
  const areas = structuredClone(SEED_AREAS);
  const services = buildSeedServices(areas);
  const users = buildSeedUsers(services);
  const categories = structuredClone(CATEGORIES);
  const rules = structuredClone(DEFAULT_RULES);
  const { tickets, reports, activities } = buildSeedTickets({
    seed,
    nowIso: baseNowIso,
    areas,
    services,
    users,
    rules,
  });

  return {
    version: MOCK_DB_VERSION,
    seed,
    timeOffsetHours: 0,
    baseNowIso,
    currentUserId: null,
    areas,
    services,
    users,
    categories,
    rules,
    tickets,
    reports,
    activities,
    nextTicketSeq: tickets.length + 1,
  };
}
