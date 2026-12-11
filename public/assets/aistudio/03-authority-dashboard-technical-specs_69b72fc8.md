# Bladi (بلادي): Authority dashboard, technical specs (frontend, mock data)

> Hackathon « AI for better Algeria »
> Based on: `03-authority-dashboard-specs.md` (functional specs v0.2)
> Scope of this document: **React frontend only**, running on **placeholder data** through a mock API, so the dashboard can be built and tested before integration with the citizen app, the AI engine and the backend.

---

## 0. Goals and non-goals

**Goals**
- The full dashboard (operations + admin) runs in the browser with no backend.
- Realistic placeholder data: hierarchy, users, tickets with merged reports, escalations.
- All data access goes through **one API interface**. Integration later = adding an HTTP implementation, with no change to screens.
- A **dev toolbar** to switch user/role, simulate time, inject citizen reports and reset data, so every demo scenario can be tested.

**Non-goals (for now)**
- Real authentication, real AI calls, real persistence beyond the browser.
- Push notifications, exports, commune boundaries.

---

## 1. Tech stack

| Concern | Choice | Notes |
|---------|--------|-------|
| Build | **Vite** + **React 18** + **TypeScript** (strict) | SPA; fast to scaffold |
| Package manager | pnpm | |
| Routing | **React Router v6** (data routers not required) | |
| UI primitives | **Tailwind CSS** + **shadcn/ui** (Radix) | Fast, accessible, RTL-friendly with logical classes |
| Icons | lucide-react | |
| Tables | **TanStack Table v8** | Sorting, filtering, pagination client-side |
| Charts | **Recharts** | Bar, line, pie |
| Map | **react-leaflet** + OpenStreetMap tiles | Markers colored by urgency |
| Forms | react-hook-form + zod | Admin forms, ticket actions |
| Dates | date-fns (+ `ar` / `fr` locales) | All "now" goes through the mock clock (§6.4) |
| i18n | **react-i18next** | `fr` and `ar`, with `dir="rtl"` for Arabic |
| State | React context for session/clock + custom hooks for data | No Redux; see §7 |
| IDs | nanoid | |
| Fake data | @faker-js/faker (seeded) + handwritten fixtures | Deterministic: same seed = same data |
| Tests | **Vitest** + **React Testing Library** + `@testing-library/user-event` | `vitest.config.mts` |
| Lint / format | ESLint (typescript-eslint, react-hooks) + Prettier | |

Conventions:
- `type` (not `interface`) for props and domain types.
- **Query hooks** are reactive: `useEffect`, with a cancellation flag, and return `{ data, loading, error, refetch }`.
- **Mutation hooks** are imperative: `useCallback`, and return `{ mutate, loading, error }`.
- Hook dependencies are stable values. Filters are serialized with a `stableKey(filters)` helper, never spread as `Object.values(filters)`.
- Absolute imports via `@/`.

---

## 2. Project structure

Layered: `domain` (pure types and rules), `data` (API interface + mock implementation), `features` (screens and their hooks), `shared` (UI kit, utils).

```
authority-dashboard/
├── index.html
├── package.json
├── vite.config.ts
├── vitest.config.mts
├── tsconfig.json / tsconfig.app.json / tsconfig.test.json
├── public/locales/{fr,ar}/common.json
└── src/
    ├── main.tsx
    ├── app/
    │   ├── App.tsx                 # providers + router
    │   ├── router.tsx              # routes + guards
    │   ├── providers/
    │   │   ├── ApiProvider.tsx     # injects DashboardApi (mock or http)
    │   │   ├── SessionProvider.tsx # current user + scope
    │   │   ├── ClockProvider.tsx   # mock "now" + time offset
    │   │   └── I18nProvider.tsx    # language + dir
    │   └── layout/
    │       ├── AppShell.tsx        # sidebar + header + outlet
    │       ├── Sidebar.tsx
    │       ├── Header.tsx          # scope breadcrumb, language, user menu
    │       └── DevToolbar.tsx      # only when VITE_USE_MOCK=true
    ├── domain/
    │   ├── types.ts                # all domain types (§3)
    │   ├── constants.ts            # categories, urgency, statuses, deadlines
    │   ├── permissions.ts          # can(user, action, ticket)
    │   ├── priority.ts             # priority score
    │   ├── deadline.ts             # deadline + overdue computation
    │   ├── escalation.ts           # escalation rules
    │   ├── scope.ts                # isInScope(user, ticket), sub-areas
    │   └── lifecycle.ts            # allowed status transitions
    ├── data/
    │   ├── api.ts                  # DashboardApi type (the contract)
    │   ├── mock/
    │   │   ├── mockApi.ts          # implements DashboardApi
    │   │   ├── db.ts               # in-memory store + localStorage persistence
    │   │   ├── seed/
    │   │   │   ├── hierarchy.ts
    │   │   │   ├── users.ts
    │   │   │   ├── tickets.ts      # generator + handwritten demo tickets
    │   │   │   └── index.ts        # buildSeed(seed: number)
    │   │   ├── latency.ts          # random 150–500 ms delay, optional error rate
    │   │   └── simulate.ts         # advanceTime, injectCitizenReport, runEscalations
    │   └── http/                   # later: httpApi.ts implementing DashboardApi
    ├── features/
    │   ├── auth/                   # LoginPage (pick a demo user)
    │   ├── overview/               # D2
    │   ├── tickets/                # D3 queue + D4 detail
    │   ├── escalations/            # D5
    │   ├── insights/               # D6
    │   └── admin/                  # A1–A4
    │       ├── hierarchy/
    │       ├── users/
    │       ├── categories/
    │       └── moderation/
    └── shared/
        ├── ui/                     # shadcn components + Bladi-specific ones
        ├── components/             # StatusBadge, UrgencyBadge, KpiCard, TicketMap, ...
        ├── hooks/                  # useQuery-style helpers, useDebounce
        └── utils/                  # stableKey, formatters, buildQueryParams
```

---

## 3. Domain model (`src/domain/types.ts`)

```ts
export type Lang = 'ar' | 'fr';
export type I18nText = { ar: string; fr: string };

// ---------- Hierarchy ----------
export type AreaLevel = 'ministry' | 'wilaya' | 'daira' | 'commune';
export type Area = {
  id: string;
  level: AreaLevel;
  name: I18nText;
  parentId: string | null;          // ministry has null
  center: { lat: number; lng: number };
  active: boolean;
};

export type ServiceType = 'roads' | 'water' | 'sanitation' | 'lighting' | 'waste' | 'technical';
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
  areaId: string;            // scope root (commune for service roles)
  serviceId?: string;        // service roles only
  active: boolean;
};

// ---------- Categories ----------
export type CategoryId = 'roads' | 'water' | 'sewage' | 'lighting' | 'waste' | 'public_spaces' | 'other';
export type Category = {
  id: CategoryId;
  name: I18nText;
  icon: string;                     // lucide icon name
  defaultService: ServiceType;
  deadlineHours: number;            // default deadline
  duplicateRadiusMeters: number;
};
export type PlatformRules = {
  criticalDeadlineHours: number;    // 24
  autoCloseDays: number;            // 7
  escalationEnabled: Record<AreaLevel | 'service', boolean>;
};

// ---------- Tickets ----------
export type Urgency = 'critical' | 'high' | 'medium' | 'low';
export type TicketStatus =
  | 'new' | 'assigned' | 'in_progress' | 'resolved' | 'closed' | 'rejected' | 'reopened';

/** Where the ticket currently sits in the escalation ladder. */
export type EscalationLevel = 'service' | 'commune' | 'daira' | 'wilaya' | 'ministry';

export type CitizenReport = {
  id: string;
  ticketId: string;
  citizenAlias: string;             // e.g. "Citizen #4821" — never a phone number
  createdAt: string;                // ISO
  text: string;                     // raw citizen text (Darija/AR/FR)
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
  | 'report_added' | 'ai_analyzed' | 'status_changed' | 'assigned' | 'rerouted'
  | 'urgency_changed' | 'escalated' | 'public_comment' | 'internal_note'
  | 'proof_uploaded' | 'citizen_confirmed' | 'citizen_reopened';

export type Activity = {
  id: string;
  ticketId: string;
  type: ActivityType;
  at: string;                       // ISO
  actorId: string | 'system' | 'citizen' | 'ai';
  payload: Record<string, unknown>; // e.g. { from: 'new', to: 'assigned' }
  visibility: 'public' | 'internal';
};

export type Ticket = {
  id: string;
  number: string;                   // human-readable, e.g. "TZO-2026-00042"
  ai: AiAnalysis;
  category: CategoryId;             // may differ from ai.category after human correction
  urgency: Urgency;                 // may differ from ai.urgency after override
  status: TicketStatus;
  location: { lat: number; lng: number; address?: string };
  communeId: string;
  serviceId: string;
  assigneeId: string | null;
  createdAt: string;                // = first report
  lastReportAt: string;
  reportCount: number;
  deadlineAt: string;
  escalationLevel: EscalationLevel;
  resolvedAt: string | null;
  closedAt: string | null;
  proofPhotoUrl: string | null;
  rejectionReason: I18nText | null;
  flagged: null | { reason: 'photo_rejected' | 'low_confidence' | 'spam' | 'agent_flag'; note?: string };
};

export type TicketWithDetails = Ticket & {
  reports: CitizenReport[];
  activity: Activity[];
};

// ---------- Derived (computed, never stored) ----------
export type TicketComputed = {
  isOverdue: boolean;
  overdueHours: number;
  priorityScore: number;
  ageHours: number;
};
```

### 3.1 Constants (`domain/constants.ts`)
- `CATEGORIES: Category[]` with the defaults from the functional specs (Roads 15 d / 100 m, Water 3 d / 300 m, Sewage 3 d / 150 m, Lighting 7 d / 100 m, Waste 5 d / 150 m, Public spaces 15 d / 150 m, Other 10 d / 100 m).
- `URGENCY_ORDER = ['critical','high','medium','low']`.
- `STATUS_OPEN = ['new','assigned','in_progress','reopened']`.
- `ESCALATION_LADDER: EscalationLevel[] = ['service','commune','daira','wilaya','ministry']`.

### 3.2 Business rules (pure functions, unit-tested)

**`lifecycle.ts`: allowed transitions**
```
new         → assigned | rejected | in_progress
assigned    → in_progress | rejected
in_progress → resolved
reopened    → in_progress | assigned
resolved    → closed (citizen/system) | reopened (citizen)
rejected, closed → (terminal)
```
- `resolved` requires `proofPhotoUrl`.
- `rejected` requires `rejectionReason` (ar + fr; fr may be auto-copied in mock).

**`deadline.ts`**
- `deadlineAt = createdAt + (urgency === 'critical' ? rules.criticalDeadlineHours : category.deadlineHours)`.
- Changing urgency to critical recomputes the deadline (min of current and new).
- `isOverdue = status ∈ STATUS_OPEN && now > deadlineAt`.

**`priority.ts`**
```
urgencyWeight = { critical: 100, high: 60, medium: 30, low: 10 }
score = urgencyWeight
      + min(reportCount, 50) * 2
      + min(ageHours / 24, 30)          // +1 per day open, capped
      + (isOverdue ? 40 : 0)
```
Default sort of every ticket list = `priorityScore desc`.

**`escalation.ts`**
- `nextLevel(level)` = next item in `ESCALATION_LADDER`.
- `runEscalations(tickets, now, rules)` returns the tickets to escalate. A ticket escalates when it is open, overdue, and `now - lastEscalationAt >= escalationStepHours`, where `escalationStepHours` = the category's deadline hours (a critical ticket escalates every 24 h). It stops at `ministry`.
- Escalation adds an `escalated` activity and updates `escalationLevel`. Ownership (`serviceId`, `assigneeId`) is unchanged.

**`scope.ts`**
- `areaPath(areaId)` returns the ancestors.
- `isInScope(user, ticket)`:
  - `service_agent` → `ticket.assigneeId === user.id`
  - `service_manager` → `ticket.serviceId === user.serviceId`
  - `commune_official` → `ticket.communeId === user.areaId`
  - `daira_official` / `wilaya_official` / `ministry` → ticket's commune is a descendant of `user.areaId`
  - `platform_admin` → all
- `isEscalatedToUser(user, ticket)`: the ticket's `escalationLevel` equals the user's level, and the ticket is in scope.

**`permissions.ts`: `can(user, action, ticket?)`**
| Action | Agent | Manager | Commune | Daïra / Wilaya / Ministry | Admin |
|--------|:-----:|:-------:|:-------:|:-------------------------:|:-----:|
| `ticket.view` | own | service | commune | scope | all |
| `ticket.assign` | – | ✓ | ✓ | – | – |
| `ticket.changeStatus` | ✓ (in_progress, resolved) | ✓ | ✓ | – | – |
| `ticket.reject` | – | ✓ | ✓ | – | – |
| `ticket.reroute` | – | ✓ | ✓ | – | – |
| `ticket.changeUrgency` | – | ✓ | ✓ | ✓ | – |
| `ticket.publicComment` | ✓ | ✓ | ✓ | ✓ (escalated only) | – |
| `ticket.internalNote` | ✓ | ✓ | ✓ | ✓ | – |
| `admin.*` | – | – | – | – | ✓ |

The UI hides or disables actions with `can()`. The mock API **also** checks `can()` and throws `ForbiddenError`, so the UI is tested against real enforcement.

---

## 4. API contract (`src/data/api.ts`)

This is the **only** contract between screens and data. The mock implements it now; `httpApi` will implement it at integration time.

```ts
export type Page<T> = { items: T[]; total: number; page: number; pageSize: number };

export type TicketFilters = {
  q?: string;
  status?: TicketStatus[];
  category?: CategoryId[];
  urgency?: Urgency[];
  areaId?: string;            // narrow within user scope (drill-down)
  serviceId?: string;
  from?: string; to?: string; // createdAt range
  overdueOnly?: boolean;
  escalatedOnly?: boolean;    // escalated to current user's level
  sort?: 'priority' | 'createdAt' | 'reportCount' | 'overdue';
  dir?: 'asc' | 'desc';
  page?: number; pageSize?: number;
};

export type OverviewStats = {
  open: number; newToday: number; resolvedThisMonth: number;
  avgResolutionHours: number | null; overdue: number; critical: number;
  byCategory: { category: CategoryId; count: number }[];
  byStatus: { status: TicketStatus; count: number }[];
  timeline: { date: string; created: number; resolved: number }[]; // last 30 days
  needsAttention: (Ticket & TicketComputed)[];                     // top 8
  subAreaRanking?: {                                               // daïra level and above
    areaId: string; open: number; overdue: number;
    resolutionRate: number; avgResolutionHours: number | null;
  }[];
};

export type Insights = {
  hotspots: { lat: number; lng: number; count: number; category: CategoryId }[];
  categoryTrends: { category: CategoryId; current: number; previous: number; changePct: number }[];
  servicePerformance: { serviceId: string; backlog: number; avgResolutionHours: number | null; overdue: number }[];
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
  changeStatus(id: string, input: { to: TicketStatus; proofPhotoUrl?: string; rejectionReason?: I18nText }): Promise<Ticket>;
  rerouteTicket(id: string, input: { serviceId: string }): Promise<Ticket>;
  changeUrgency(id: string, urgency: Urgency): Promise<Ticket>;
  addComment(id: string, input: { text: string; visibility: 'public' | 'internal' }): Promise<Activity>;
  listAssignableUsers(ticketId: string): Promise<User[]>;
  getInsights(params: { areaId?: string }): Promise<Insights>;

  // admin
  upsertArea(input: Omit<Area, 'id'> & { id?: string }): Promise<Area>;
  upsertService(input: Omit<Service, 'id'> & { id?: string }): Promise<Service>;
  listUsers(filter?: { role?: Role; areaId?: string; q?: string }): Promise<User[]>;
  upsertUser(input: Omit<User, 'id'> & { id?: string }): Promise<User>;
  updateCategory(id: CategoryId, input: Partial<Omit<Category, 'id'>>): Promise<Category>;
  updateRules(input: Partial<PlatformRules>): Promise<PlatformRules>;
  listModerationQueue(): Promise<(Ticket & TicketComputed)[]>;
  moderate(id: string, input: { action: 'approve' | 'reject'; serviceId?: string; reason?: I18nText }): Promise<Ticket>;

  // dev only (mock implementation; http implementation throws)
  dev: {
    getNow(): string;
    advanceTime(hours: number): Promise<{ now: string; escalated: string[] }>;
    injectCitizenReport(input: { mode: 'duplicate' | 'new' | 'critical'; communeId?: string }): Promise<{ ticketId: string; merged: boolean }>;
    reset(seed?: number): Promise<void>;
  };
};
```

Errors (`src/data/errors.ts`): `NotFoundError`, `ForbiddenError`, `ValidationError` (with `fieldErrors`), `NetworkError`. The mock throws these and the UI displays them as toasts or inline errors.

---

## 5. Placeholder data (`src/data/mock/seed/`)

Deterministic: `buildSeed(seed = 2026)` → same data each run. Area names are demo data; the team can swap in any real wilaya.

### 5.1 Hierarchy
```
Ministry of the Interior
└── Wilaya of Tizi Ouzou
    ├── Daïra of Azazga
    │   ├── Commune of Azazga
    │   ├── Commune of Yakouren
    │   └── Commune of Fréha
    └── Daïra of Draâ Ben Khedda
        ├── Commune of Draâ Ben Khedda
        └── Commune of Tirmitine
```
- Each commune has 6 services (roads, water, sanitation, lighting, waste, technical) = 30 services.
- `center` coordinates: approximate real positions so the map looks right.

### 5.2 Demo users (one-click login)
| Name | Role | Scope |
|------|------|-------|
| Karim B. | service_agent | Roads, Azazga |
| Nadia H. | service_manager | Roads, Azazga |
| Yacine M. | service_manager | Lighting, Azazga |
| Samir A. | commune_official | Commune of Azazga |
| Leila K. | daira_official | Daïra of Azazga |
| Mourad T. | wilaya_official | Wilaya of Tizi Ouzou |
| Amel S. | ministry | Ministry |
| Admin Bladi | platform_admin | Platform |

Plus ~25 generated agents and managers so that every service has a manager and 1–3 agents.

### 5.3 Tickets
- **~180 generated tickets** spread over the last 60 days of mock time:
  - status mix: 15% new, 15% assigned, 20% in_progress, 10% resolved, 30% closed, 5% rejected, 5% reopened
  - urgency mix: 5% critical, 20% high, 45% medium, 30% low
  - `reportCount`: 70% = 1, 20% = 2–5, 8% = 6–20, 2% = 21–60 (with matching `CitizenReport`s and timestamps)
  - ~12% overdue, escalated to the level their overdue time implies
  - ~8 flagged tickets for moderation
  - locations jittered around commune centers (±1.5 km)
- **Bilingual AI text** comes from templates per category, with a few variants each, e.g.:
  - Roads: *"Nid-de-poule profond sur la chaussée"* / *"حفرة عميقة في الطريق"*
  - Citizen text samples in Darija: *"kayen trou kbir f la route ta3 la gare, dja3 tomobil"*
- **Photos**: placeholder images under `public/mock/photos/<category>-<n>.jpg` (6 per category; any royalty-free or generated images), and `public/mock/proof/` for fixes.

### 5.4 Handwritten demo tickets (for the pitch scenario)
| Key | Ticket | State at seed time |
|-----|--------|--------------------|
| `DEMO_POTHOLE` | Pothole near Azazga station, Roads, Medium | 3 reports over 2 days, status `assigned`, deadline in 2 days |
| `DEMO_CABLE` | Exposed electric cable near a school, Lighting, **Critical** | 1 report, status `new`, deadline in 20 h |
| `DEMO_LEAK` | Water leak, Yakouren, High | **47 reports over 3 weeks**, overdue, escalated to `wilaya` |
| `DEMO_WASTE` | Illegal dump, Fréha, Medium | `resolved` with proof photo, waiting for citizen confirmation |

### 5.5 Persistence
- `db.ts` keeps the state in memory and saves it to `localStorage` (`bladi.mock.db.v1`) after each mutation, so a page refresh keeps changes.
- Bump the version key whenever the shape changes.
- `dev.reset()` rebuilds from the seed.

### 5.6 Latency and errors
- Every mock call waits 150–500 ms (`VITE_MOCK_LATENCY=on|off`).
- `VITE_MOCK_ERROR_RATE` (default `0`) randomly throws `NetworkError`, to test error states.

---

## 6. Dev tooling

### 6.1 Environment
```
VITE_USE_MOCK=true          # ApiProvider picks mockApi
VITE_MOCK_LATENCY=on
VITE_MOCK_ERROR_RATE=0
VITE_MOCK_SEED=2026
VITE_API_BASE_URL=          # used later by httpApi
```

### 6.2 Login (mock)
`/login` lists the demo users as cards (name, role, scope) and logs in with one click. The session is kept in `localStorage`.

### 6.3 Dev toolbar (floating, bottom corner, only in mock mode)
- **User switcher**: change demo user without logging out.
- **Mock clock**: shows the current mock time, with buttons **+1 h / +1 day / +7 days**. It calls `dev.advanceTime`, then shows a toast "3 tickets escalated".
- **Inject citizen report**:
  - *Duplicate*: adds a report to `DEMO_POTHOLE` (count +1)
  - *New*: a random new ticket in the current scope
  - *Critical*: a new critical ticket in the current scope
- **Reset data**.
- After each dev action, every visible query refetches through a `dataVersion` counter in context.

### 6.4 Mock clock
- `ClockProvider` exposes `now()`. All date math (age, overdue, "today", charts) uses it, **never** `new Date()` directly. An ESLint `no-restricted-syntax` rule warns on `new Date()` outside `domain/` and `data/mock/`.
- Mock time starts at the real current time, plus an offset stored in the mock db.

---

## 7. Data hooks

One query hook and the mutation hooks per feature, in `features/<x>/hooks/`.

```ts
// shared/hooks/useApiQuery.ts
export function useApiQuery<T>(key: string, fn: (api: DashboardApi) => Promise<T>) {
  const api = useApi();
  const { dataVersion } = useDataVersion();
  const [state, setState] = useState<{ data?: T; loading: boolean; error?: Error }>({ loading: true });

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: undefined }));
    fn(api)
      .then((data) => { if (!cancelled) setState({ data, loading: false }); })
      .catch((error) => { if (!cancelled) setState({ loading: false, error }); });
    return () => { cancelled = true; };
    // `key` must encode every input of `fn` (use stableKey(filters))
  }, [api, key, dataVersion]);

  return { ...state, refetch: useBumpDataVersion() };
}
```

```ts
// shared/hooks/useApiMutation.ts
export function useApiMutation<I, O>(fn: (api: DashboardApi, input: I) => Promise<O>) {
  const api = useApi();
  const bump = useBumpDataVersion();
  const [state, setState] = useState<{ loading: boolean; error?: Error }>({ loading: false });
  const mutate = useCallback(async (input: I) => {
    setState({ loading: true });
    try { const out = await fn(api, input); setState({ loading: false }); bump(); return out; }
    catch (error) { setState({ loading: false, error: error as Error }); throw error; }
  }, [api, fn, bump]);
  return { mutate, ...state };
}
```

Examples: `useTickets(filters)`, `useTicket(id)`, `useOverview(areaId)`, `useAssignTicket()`, `useChangeStatus()`, `useAddComment()`.

Ticket filters live in the **URL query string** (`useSearchParams`), so views can be shared and the back button works. `buildQueryParams<TicketFilters>` / `parseTicketFilters` live in `shared/utils`.

---

## 8. Routes and screens

| Route | Screen | Roles | Spec ref |
|-------|--------|-------|----------|
| `/login` | Demo login | all | D1 |
| `/` | redirect: admin → `/admin`, others → `/overview` | | |
| `/overview?area=` | Overview | all except admin | D2 |
| `/tickets?…filters` | Ticket queue | all except admin | D3 |
| `/tickets/:id` | Ticket detail | in scope | D4 |
| `/escalations` | Escalations | commune and above | D5 |
| `/insights?area=` | Insights | commune and above | D6 |
| `/admin/hierarchy` | Areas and services | admin | A1 |
| `/admin/users` | Users | admin | A2 |
| `/admin/categories` | Categories and rules | admin | A3 |
| `/admin/moderation` | Moderation queue | admin | A4 |
| `*` | Not found | | |

Guards: `<RequireAuth>` and `<RequireRole roles=[…]>`. A forbidden route shows a "No access" page, not a crash.

### 8.1 App shell
- **Sidebar**: entries filtered by role. Badges for escalations count and moderation count.
- **Header**: scope breadcrumb (e.g. *Wilaya of Tizi Ouzou › Daïra of Azazga*), clickable for drill-up. Language toggle FR / AR. User menu.
- **Drill-down**: higher levels pick a sub-area (breadcrumb + area selector). This sets `?area=` on overview, tickets and insights.

### 8.2 D2 Overview: `features/overview`
Components:
- `KpiGrid`: 6 `KpiCard`s (open, new today, resolved this month, avg resolution, overdue, critical). Overdue and critical link to the filtered queue.
- `TicketMap`: markers colored by urgency **and** shaped or labelled. Popup shows title, status and a link. Clustering at low zoom (`react-leaflet-cluster`).
- `CategoryChart` (bar), `StatusChart` (donut), `TimelineChart` (30-day created vs resolved line).
- `NeedsAttentionList`: top 8 by priority, with critical, overdue and escalated badges.
- `SubAreaRanking`: table, daïra level and above. A row click drills down.

### 8.3 D3 Ticket queue: `features/tickets/TicketQueuePage`
- `TicketFiltersBar`: search (debounced 300 ms), multi-selects (status, category, urgency), area/service select, date range, toggles (overdue only, escalated only), "Clear filters".
- `TicketTable` (TanStack Table):
  - columns: Number · Title (current language) · Category · Commune · Service · Urgency badge · Reports · Status badge · Age · Deadline (red with "Overdue by 3 d" when late)
  - sorting by priority (default), created, reports, overdue
  - pagination 25 / 50
  - row click opens the detail page
- `TicketMapToggle`: list ⇄ map with the same filters.
- Empty state, loading skeleton, error state with retry.

### 8.4 D4 Ticket detail: `features/tickets/TicketDetailPage`
Layout: two columns (main + side panel); stacked on small screens.

Main:
- `TicketHeader`: number, title (AR + FR tabs or current language), status, urgency and escalation badges.
- `AiSummaryCard`: summary, urgency reason, confidence, "AI suggestion" tag. Shows "Category corrected by…" when it differs from the AI.
- `PhotoGallery`: every photo from every report, in a lightbox.
- `ReportTimelineChart`: reports per day, plus the total count ("47 citizens since 20 Nov").
- `ReportsList`: each citizen report with alias, time and raw text (original language).
- `ActivityFeed`: all activity, public/internal tag, newest first.
- `CommentBox`: public/internal toggle (default **internal**). A confirm dialog appears before posting publicly.

Side panel:
- `TicketMetaCard`: location mini-map, commune, service, assignee, created, deadline, overdue.
- `TicketActions`, every action gated by `can()`:
  - **Assign** → dialog with `listAssignableUsers`
  - **Change status** → only allowed transitions. **Resolve** requires a proof photo (file input; mock stores an object URL or picks a placeholder proof). **Reject** requires a reason.
  - **Reroute** → service select (same commune or another commune in scope)
  - **Change urgency** → select, then the deadline updates live
- Validation errors from the API show inline.

### 8.5 D5 Escalations: `features/escalations`
- Same table component as the queue, pre-filtered with `escalatedOnly=true`, plus columns: *Responsible level / service* · *Overdue by* · *Reports*.
- Row action: **Push**, a public or internal comment through the same `addComment`.

### 8.6 D6 Insights: `features/insights`
- `HotspotMap` (circle markers sized by count), `CategoryTrendTable` (▲/▼ with the % and the word "up" / "down"), `ServicePerformanceChart` (backlog + avg time bars), `WeeklyDigestCard`.
- Mock digest: text generated from a template with the real numbers from the mock db, e.g. *"This week in Daïra of Azazga: 23 new tickets (+15%), 4 critical, 6 overdue. Water in Yakouren is the slowest service (avg 9.2 days)…"*.

### 8.7 Admin: `features/admin`
- **Hierarchy**: tree view (wilaya → daïra → commune) with the services list per commune. Add/edit dialogs (name AR + FR, parent, center coordinates by clicking on a map), active toggle.
- **Users**: table with search and role/area filters. Create/edit dialog (role → shows area picker → service picker for service roles; zod validation: service roles need `serviceId`). Active toggle.
- **Categories and rules**: editable table (name AR/FR, default service type, deadline in days, duplicate radius in m), plus a rules form (critical deadline h, auto-close days, escalation toggles per level). Save shows a toast.
- **Moderation**: list of flagged tickets with the flag reason, photo and AI confidence. Actions: **Approve & route** (pick a service) or **Reject** (reason).

---

## 9. Shared UI components

| Component | Notes |
|-----------|-------|
| `StatusBadge` | Color + text label (never color only) |
| `UrgencyBadge` | Color + icon + text (Critical has an alert icon) |
| `EscalatedBadge` | "Escalated → Wilaya" |
| `OverdueLabel` | "Overdue by 3 d", or "Due in 5 h" |
| `KpiCard` | Value, label, optional delta, optional link |
| `CategoryIcon` | Lucide icon per category |
| `AreaBreadcrumb` | Clickable scope path |
| `AreaSelect`, `ServiceSelect`, `UserSelect` | Data-driven selects |
| `TicketMap` | Leaflet wrapper; props: tickets, onSelect, mode (markers, hotspots) |
| `EmptyState`, `ErrorState`, `TableSkeleton` | Consistent states everywhere |
| `ConfirmDialog` | For public comments, reject, deactivate |

Visual direction: same palette as the pitch deck (deep green `#0F2A22`, accent green `#17734A`, off-white `#F6F4EE`), set as CSS variables in the Tailwind theme. Urgency colors: critical red, high orange, medium amber, low gray. Each one also carries a text label.

---

## 10. i18n and RTL
- `react-i18next`, namespaces `common`, `tickets`, `admin`. Every UI string goes through a translation key; no hardcoded strings.
- Switching to Arabic sets `<html lang="ar" dir="rtl">`. Use Tailwind **logical** classes (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`), not `ml`/`mr`.
- Domain text (`I18nText`) is shown in the current language through a `t18(text)` helper, falling back to the other language.
- Dates go through date-fns with the matching locale; numbers through `Intl.NumberFormat`.
- Fonts: Rubik (Latin + Arabic) for headings and UI.

---

## 11. Accessibility and responsiveness
- Keyboard navigable (Radix primitives), visible focus, dialogs trap focus.
- Statuses and urgency never rely on color alone.
- Target: desktop-first (1280+). Usable on a tablet (≥ 768 px): sidebar collapses, ticket detail stacks.

---

## 12. Testing

**Unit (Vitest)**: `src/domain/**`
- `lifecycle`: every allowed and forbidden transition; resolve without a proof photo and reject without a reason are both rejected.
- `deadline`: critical override, overdue at the boundary.
- `priority`: ordering of representative tickets.
- `escalation`: a ticket climbs one level per step and stops at ministry; resolved tickets never escalate.
- `scope` / `permissions`: one test table per role.

**Mock API**: `src/data/mock/**`
- `listTickets` filtering, sorting and pagination; scope enforcement (a commune official never sees another commune).
- `ForbiddenError` on actions not allowed by `can()`.
- `injectCitizenReport('duplicate')` increments `reportCount` and adds an activity.
- `advanceTime` escalates `DEMO_POTHOLE` after its deadline.

**Components (RTL)**
- Ticket queue: filters update the URL and the results; empty state.
- Ticket detail: Resolve stays disabled until a proof photo is set; the reject dialog validates the reason.
- Role-based UI: the agent sees no Assign/Reject; the wilaya official sees the Escalations menu.
- RTL: switching to Arabic sets `dir="rtl"`.

Test setup: render with `<TestProviders api={createMockApi({ seed: 1, latency: false })} user="nadia">`.

---

## 13. Implementation plan

Each phase ends in a runnable app. Build in this order:

| Phase | Deliverable | Done when |
|-------|-------------|-----------|
| **1. Scaffold** | Vite + TS + Tailwind + shadcn + Router + i18n + Vitest; `AppShell`; providers | `pnpm dev` shows the shell in FR and AR (RTL) |
| **2. Domain** | `types.ts`, constants, lifecycle, deadline, priority, escalation, scope, permissions + unit tests | `pnpm test` green |
| **3. Mock data** | `DashboardApi`, `db.ts`, seed (hierarchy, users, ~180 tickets, 4 demo tickets), latency, persistence | Mock API tests green; data visible in a debug page |
| **4. Session** | Demo login, guards, role-filtered sidebar, scope breadcrumb, dev toolbar (user switcher, reset) | Can switch between all 8 demo users |
| **5. Ticket queue** | Filters ↔ URL, table, map toggle, states | Every filter works; scope respected per user |
| **6. Ticket detail and actions** | Detail page, gallery, report timeline, activity, all actions with `can()` | Full lifecycle doable from the UI |
| **7. Overview** | KPIs, map, charts, needs attention, sub-area ranking, drill-down | Wilaya → daïra → commune drill-down works |
| **8. Escalations and clock** | Escalations page, mock clock, inject report | Demo scenario steps 2–4 work (§14) |
| **9. Admin** | Hierarchy, users, categories and rules, moderation | Changing a deadline changes new tickets' deadlines |
| **10. Insights and polish** | Insights page, digest, empty/error states, a11y pass, responsive | Full demo runs without a hitch |

Phases 5 to 9 can be split between team members once phases 1 to 4 are merged, because each feature folder is independent.

---

## 14. Demo scenario acceptance (dashboard side, mock mode)
1. Log in as **Nadia (Roads manager, Azazga)**. `DEMO_POTHOLE` shows in the queue with 3 reports.
2. Dev toolbar **Inject duplicate** ×2. The pothole now shows **5 reports**, and the timeline chart shows the new timestamps.
3. **Inject critical** in Azazga. Switch to **Samir (commune)**: the cable ticket is at the top of "Needs attention". Switch to **Mourad (wilaya)**: it is visible there too.
4. **+7 days**. Toast "N tickets escalated". As Mourad, `DEMO_POTHOLE` appears in **Escalations** marked "Escalated → Commune / Daïra…", depending on the steps.
5. As **Yacine (Lighting manager)**: assign the cable ticket to an agent, set it to In progress, then Resolve with a proof photo. The status timeline updates.
6. As **Mourad**: the overview shows the KPIs, map, commune ranking and weekly digest. `DEMO_LEAK` shows 47 reports over 3 weeks.
7. As **Admin**: change the Water deadline to 2 days, create a user, approve a flagged report.

---

## 15. Integration notes (for later)
- Add `src/data/http/httpApi.ts` implementing `DashboardApi` against the FastAPI backend. `ApiProvider` switches on `VITE_USE_MOCK`.
- The `DashboardApi` types are the draft API contract to share with the backend team. Keep field names in camelCase on the frontend and map them in `httpApi` if the backend uses snake_case.
- `dev.*` methods only exist in mock mode. In production, time and escalations are handled server-side by a scheduled job.
- Photos will come from cloud storage URLs instead of `public/mock/`.
- Real auth will replace demo login: same `User` shape, plus a token.
