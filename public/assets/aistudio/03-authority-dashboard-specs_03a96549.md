# Bladi (بلادي): Authority dashboard, functional specs

> Hackathon « AI for better Algeria »
> App 3 of 3: Citizen app · AI engine · **Authority dashboard** (includes the admin back-office)
> Version 0.2: functional specs only, no technical details

---

## 1. Context

### 1.1 The platform
Citizens report problems from the **Citizen app**. The **AI engine** turns them into structured, deduplicated tickets. The **Authority dashboard** is where the administration works on those tickets, from the service on the ground up to the Ministry of the Interior. It also holds the **admin back-office** used to configure the platform.

### 1.2 Problem this app solves
- Complaints are scattered across social media, with no owner and no follow-up.
- Higher authorities have no visibility into what is happening on the ground.
- Nobody measures how fast problems get solved, or by whom.

### 1.3 Goals
- Every level sees the problems in its area, **prioritized**.
- Every ticket has an **owner**, a **deadline** and a **history**.
- Missed deadlines **escalate automatically** to the next level.
- Administrators configure the platform **without touching code**.

### 1.4 Scope legend
- **[MVP]**: built and working in the demo
- **[DEMO-LITE]**: simplified for the demo
- **[LATER]**: pitch only

---

## 2. Domain

### 2.1 Administrative hierarchy
```
Ministry of the Interior
└── Wilaya
    └── Daïra
        └── Commune
            └── Service (roads, water, sanitation, lighting, waste, technical services)
```
- Each ticket belongs to **one commune** (from its location) and **one service** (from its category).
- Each level sees **its own area and everything below it**.
- **[MVP]** Seed data: 1 wilaya, 2 daïras, 3–4 communes, 5–6 services per commune.

### 2.2 Categories and deadlines (defaults, editable in admin)
| Category | Default service | Default deadline |
|----------|-----------------|------------------|
| Roads | Roads / public works | 15 days |
| Water | Water | 3 days |
| Sewage | Sanitation | 3 days |
| Public lighting | Lighting / electricity | 7 days |
| Waste | Waste management | 5 days |
| Public spaces | Commune technical services | 15 days |
| Other | Commune (manual triage) | 10 days |

**Critical** tickets get a **24 h** deadline whatever the category.

### 2.3 Ticket
A ticket is one real-world problem. It holds:
- AI title and summary (Arabic + French), category, urgency and the reason for it
- location, commune, responsible service
- **all merged citizen reports**: photos, texts, **report count**, **timestamp of each report**
- status, assignee, deadline, escalation level
- full activity history

### 2.4 Ticket lifecycle
```
New ──► Assigned ──► In progress ──► Resolved ──► Closed
 │                                      │
 └──► Rejected (public reason)          └──► Reopened (citizen disputes) ──► In progress
```
| Status | Set by | Rule |
|--------|--------|------|
| New | System | Created and routed by the AI engine |
| Assigned | Service manager | An agent or team is named |
| In progress | Agent / manager | Work started |
| Resolved | Agent / manager | **Proof-of-fix photo required** |
| Closed | Citizen / system | Citizen confirms, or no dispute within 7 days |
| Rejected | Service manager | **Public reason required** |
| Reopened | Citizen | Back to the service's queue |

### 2.5 Priority
Default sort order. It combines:
- urgency level
- number of citizen reports
- time since the first report
- deadline passed or not

### 2.6 Escalation
- When a ticket passes its deadline without being resolved, it **escalates one level up**: service, then commune, daïra, wilaya, ministry.
- The ticket stays with the same service. The higher level gets visibility and can push.
- Each escalation is logged and shown as an **"Escalated"** badge.
- **[DEMO-LITE]** A "simulate time" control fast-forwards deadlines for the demo.

---

## 3. Roles

| Role | Scope | Can do |
|------|-------|--------|
| **Service agent** | Tickets assigned to them | Update status, comment, upload proof-of-fix |
| **Service manager** | All tickets of their service in their commune | Assign, reject, update status, reroute, internal notes |
| **Commune official** (P/APC) | Whole commune, all services | Monitor, reroute between services, comment, act on escalations |
| **Daïra official** | All communes of the daïra | Monitor, compare communes, act on escalations |
| **Wilaya official** (wali's office) | All daïras and communes | Monitor, compare, act on escalations, AI digest |
| **Ministry** | All wilayas | National overview, rankings, drill-down |
| **Platform admin** | Whole platform | Admin section: hierarchy, users, categories, moderation |

**[MVP]** Build **service manager**, **commune official**, **wilaya official** and **platform admin**. Daïra and ministry are **[DEMO-LITE]**: the same screens with a different scope.

---

## 4. Operations screens

### D1. Login and scope **[MVP]**
- Login with an account; role and area come from the account.
- Header shows the current scope, e.g. *Wilaya of Tizi Ouzou › Daïra of Azazga*.
- Higher levels can **drill down**: wilaya → daïra → commune → service.

### D2. Overview **[MVP]**
- **KPI cards**: open tickets, new today, resolved this month, average resolution time, overdue, critical.
- **Map** of tickets in scope, colored by urgency or status.
- **Charts**: by category, by status, over time.
- **"Needs attention"**: critical, escalated and overdue tickets first.
- From daïra level up: **ranking table** of sub-areas by resolution rate and average delay.

### D3. Ticket queue **[MVP]**
- Table: #, title, category, commune, service, urgency, report count, status, age, deadline.
- Default sort by priority; also sort by date, report count or delay.
- Filters: status, category, urgency, area, service, date range, overdue only, escalated only.
- Search by ticket number or keyword.
- Map / list toggle.

### D4. Ticket detail **[MVP]**
- AI title and summary (AR / FR), category, urgency with its reason, AI confidence.
- Map and photos from **all merged reports**.
- **Report count and timeline chart** (when the reports came in).
- **Activity history**: reports, AI results, status changes, assignments, escalations, comments.
- Actions, depending on role:
  - assign to an agent or team
  - change status
  - reject with a public reason
  - reroute to another service or commune (wrong routing)
  - change urgency (overrides the AI)
  - **public comment** (seen by citizens) or **internal note**
  - upload a proof-of-fix photo when resolving
- "Escalated from [level]" badge when relevant.

### D5. Escalations **[MVP]**
- Tickets that reached this level through escalation.
- Shows the level and service responsible, days overdue and report count.
- Action: comment / push to the lower level, tracked in the ticket history.

### D6. Insights **[DEMO-LITE]**
- Hotspots map, category trends, service performance (backlog, resolution time).
- **AI weekly digest** for the current scope.

### D7. Exports **[LATER]**
- PDF / Excel report per period and area, for official meetings.

---

## 5. Admin section (back-office, merged into this app)
Visible only to **platform admins**, as a separate menu in the same app.

### A1. Administrative hierarchy **[DEMO-LITE: seeded, view + edit]**
- Create, edit and deactivate wilayas, daïras, communes and services.
- Draw or import commune boundaries, used to attach a ticket to its commune **[LATER]**.

### A2. Users and roles **[DEMO-LITE]**
- Create authority accounts; set role and area (e.g. *Service manager, Water, Commune X*).
- Deactivate accounts. Every action stays logged under the user who did it.

### A3. Categories and rules **[DEMO-LITE]**
- Categories: name (AR / FR), icon, default service.
- Deadline per category; critical deadline.
- Duplicate radius per category.
- Escalation on / off per level.

### A4. Moderation **[DEMO-LITE]**
- Queue of reports flagged by the AI (rejected photos, low confidence, spam) or by agents.
- Actions: approve and route manually, reject, block a citizen account for abuse.

### A5. Platform stats **[LATER]**
- Citizens, reports, tickets, coverage by wilaya.

---

## 6. Rules
- Every action is logged with the user and the time (accountability).
- Rejecting requires a public reason; resolving requires a proof-of-fix photo.
- Higher levels can comment and push on escalated tickets, but the service keeps ownership.
- Users only see data within their scope.
- Citizens' phone numbers are never shown in the dashboard.

---

## 7. Authority user flows

### 7.1 Service resolves a ticket
Service manager opens the queue → opens the top-priority ticket → assigns an agent → agent sets In progress → work done → uploads proof-of-fix photo → Resolved → citizens are notified.

### 7.2 Escalation
Deadline passes → ticket appears in the commune's Escalations → still unresolved → daïra → wilaya → wilaya official comments and pushes the commune.

### 7.3 Wilaya overview
Wilaya official logs in → KPIs, map, commune ranking → spots the commune with the most overdue tickets → drills down → opens a ticket with 40 reports over 3 weeks.

### 7.4 Admin sets up a commune
Admin → Hierarchy → adds a commune and its services → Users → creates the service managers → Categories → checks deadlines → the commune is live.

---

## 8. Demo checklist (dashboard side)
- [ ] Pothole ticket shows 3 merged reports and their timestamps.
- [ ] Exposed cable appears as Critical in "Needs attention" on the commune and wilaya dashboards.
- [ ] Simulate time: the pothole escalates and appears in the wilaya's Escalations.
- [ ] Service manager resolves the cable ticket with a proof photo.
- [ ] Wilaya overview: KPIs, map, commune ranking, AI digest.
- [ ] Admin: show categories and deadlines, and create a user.

## 9. MVP summary
| Must build [MVP] | Simplify [DEMO-LITE] | Pitch only [LATER] |
|------------------|----------------------|--------------------|
| Service manager, commune and wilaya roles; overview, ticket queue, ticket detail and actions, escalations | Daïra and ministry scopes, insights, AI digest, admin (hierarchy, users, categories, moderation), simulate time | Exports, commune boundaries, platform stats |
