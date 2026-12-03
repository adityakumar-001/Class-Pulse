# 02 — Architecture & Project Map

> How the system is structured, where each feature lives, and how the pieces communicate.

---

## 1. Architecture at a glance

```mermaid
flowchart TB
    subgraph Browser
        A[Admin SPA routes]
        T[Teacher SPA routes]
        UI[Shared design system]
    end

    subgraph Node["Node.js service"]
        API[Express REST API /api/v1]
        SOCK[Socket.IO]
        AUTH[Auth + RBAC]
        SCHED[Timetable generator]
        FAIR[Fairness engine]
        JOBS[Background jobs]
    end

    subgraph Data
        M[(MongoDB Atlas)]
    end

    A --> API
    T --> API
    A <--> SOCK
    T <--> SOCK
    API --> AUTH
    API --> SCHED
    API --> FAIR
    API --> M
    SOCK --> M
    JOBS --> M
```

**Deployment model:** one Node service serves the React build and `/api/v1` from the same origin, plus Socket.IO. MongoDB Atlas is external. This keeps cookie auth simple and avoids CORS/CSRF complexity. The frontend can still be split later if needed.

---

## 2. Technology decisions

| Layer         | Choice                                               | Why                                                        |
| ------------- | ---------------------------------------------------- | ---------------------------------------------------------- |
| Frontend      | React 19 + TypeScript + Vite                         | Fast, modern, strong ecosystem                             |
| Styling       | Tailwind CSS v4 + CSS variables                      | Rapid custom design, consistent tokens                     |
| UI primitives | Radix UI + custom components                         | Accessible behavior without a heavy theme                  |
| Motion        | Motion (Framer Motion)                               | Page/stagger/toast transitions with reduced-motion support |
| Server state  | TanStack Query v5                                    | Caching, retries, optimistic updates                       |
| Client state  | Zustand                                              | Small auth/UI stores; no global dumping ground             |
| Routing       | React Router v7                                      | Nested layouts, route guards                               |
| Forms         | React Hook Form + Zod                                | Shared validation and good UX                              |
| Charts        | Recharts                                             | Dashboard workload/attendance charts                       |
| Icons         | Lucide React                                         | Consistent icon set                                        |
| Backend       | Node.js 22+ LTS + Express 5 + TypeScript             | Simple, explicit, fast to iterate                          |
| ODM           | Mongoose 8                                           | Schemas, indexes, population, middleware                   |
| Validation    | Zod (shared package)                                 | One schema for client and server                           |
| Auth          | Short-lived access JWT + rotating refresh token      | Access token in memory; refresh in httpOnly cookie         |
| Realtime      | Socket.IO                                            | Live attendance, substitutions, notifications              |
| Logging       | Pino + request IDs                                   | Structured logs, easy production debugging                 |
| Testing       | Vitest, Supertest, mongodb-memory-server, Playwright | Unit → API → E2E coverage                                  |
| Lint/format   | ESLint 9 + Prettier                                  | Consistent code                                            |
| API contract  | OpenAPI 3.1 + Postman collection                     | Reviewable, testable interface                             |
| Deployment    | Single Node service + MongoDB Atlas                  | Simple school-scale operations                             |

### Deliberate non-choices

- No NestJS: Express modules are enough for this domain and easier to trace.
- No SQL: the requirement is MongoDB; documents fit timetables and weekly snapshots well.
- No Redux: TanStack Query owns server state; Zustand handles auth/UI only.
- No drag-and-drop timetable editor in v1: generation + targeted slot editing first.
- No external constraint solver in v1: a deterministic heuristic + local repair is sufficient for 48 sections; evaluate OR-Tools later if needed.

---

## 3. Repository layout

```text
ClassPulse/
├── client/
│   ├── src/
│   │   ├── app/
│   │   │   ├── App.tsx
│   │   │   ├── router.tsx
│   │   │   ├── providers.tsx
│   │   │   └── queryClient.ts
│   │   ├── components/
│   │   │   ├── ui/               # Button, Input, Dialog, Table, Tabs...
│   │   │   ├── layout/           # AdminShell, TeacherShell, Sidebar, Topbar
│   │   │   ├── charts/           # AttendanceChart, WorkloadChart
│   │   │   └── shared/           # PageHeader, EmptyState, StatCard...
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── dashboard/
│   │   │   ├── teachers/
│   │   │   ├── attendance/
│   │   │   ├── assignments/
│   │   │   ├── timetable/
│   │   │   ├── substitutions/
│   │   │   ├── leaves/
│   │   │   ├── catalog/          # subjects, class levels, sections
│   │   │   ├── reports/
│   │   │   ├── settings/
│   │   │   └── notifications/
│   │   ├── lib/                  # api client, socket, dates, permissions, motion
│   │   ├── stores/               # authStore, uiStore
│   │   ├── styles/
│   │   └── main.tsx
│   ├── public/
│   ├── index.html
│   └── vite.config.ts
│
├── server/
│   ├── src/
│   │   ├── config/               # env, db, logger, cors
│   │   ├── models/               # Mongoose schemas + indexes
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── teachers/
│   │   │   ├── catalog/
│   │   │   ├── assignments/
│   │   │   ├── timetable/
│   │   │   ├── attendance/
│   │   │   ├── substitutions/
│   │   │   ├── leaves/
│   │   │   ├── dashboard/
│   │   │   ├── reports/
│   │   │   ├── notifications/
│   │   │   └── settings/
│   │   ├── services/
│   │   │   ├── scheduler/        # generator, constraints, repair
│   │   │   ├── fairness/         # scoring, candidate ranking
│   │   │   ├── coverage/         # section-subject coverage checks
│   │   │   ├── stats/            # weekly stat recalculation
│   │   │   └── notifications/
│   │   ├── middleware/           # auth, rbac, validate, error, requestId, rateLimit
│   │   ├── jobs/                 # weekly snapshot, attendance close, reconciliation
│   │   ├── seed/                 # 60 teachers, 48 sections, subjects, timetable demo
│   │   ├── utils/
│   │   ├── app.ts
│   │   └── server.ts
│   └── tests/
│
├── packages/
│   └── shared/
│       └── src/
│           ├── constants/        # roles, statuses, subjects, rules
│           ├── schemas/          # Zod request/response schemas
│           ├── types/            # DTOs and domain types
│           └── utils/            # date keys, period math, score helpers
│
├── docs/
├── postman/
├── scripts/
├── .env.example
├── package.json
└── README.md
```

### Feature folder pattern (client)

```text
features/attendance/
├── api.ts                # query/mutation functions
├── hooks.ts              # useAttendance, useMarkAttendance
├── components/           # AttendanceTable, StatusBadge, MarkDialog
├── pages/                # AttendancePage, AttendanceHistoryPage
├── schemas.ts            # feature-specific form schemas
└── types.ts
```

### Module pattern (server)

```text
modules/attendance/
├── attendance.routes.ts
├── attendance.controller.ts
├── attendance.service.ts
├── attendance.validation.ts
└── attendance.types.ts
```

Rules:

- Controllers parse/validate and call services; no business logic.
- Services own transactions/atomic updates and call shared engines.
- Models are the only place for indexes and schema-level invariants.
- Shared Zod schemas are reused by the client and server.
- Cross-module calls go through services, not controllers.

---

## 4. Feature-to-code map

| Requirement                     | Client feature                       | API module         | Models                              | Shared engine   |
| ------------------------------- | ------------------------------------ | ------------------ | ----------------------------------- | --------------- |
| Teacher registration + approval | `features/auth`, `features/teachers` | `auth`, `teachers` | `User`, `TeacherProfile`            | notifications   |
| Daily attendance                | `features/attendance`                | `attendance`       | `TeacherAttendance`, `LeaveRequest` | stats           |
| Admin subject assignment        | `features/assignments`               | `assignments`      | `TeachingAssignment`                | coverage        |
| Class/section master data       | `features/catalog`                   | `catalog`          | `ClassLevel`, `Section`, `Subject`  | —               |
| Timetable generation            | `features/timetable`                 | `timetable`        | `Timetable`, `TimetableSlot`        | scheduler       |
| Absence substitution            | `features/substitutions`             | `substitutions`    | `Substitution`                      | fairness, stats |
| Leave workflow                  | `features/leaves`                    | `leaves`           | `LeaveRequest`, `TeacherAttendance` | fairness        |
| Workload reports                | `features/reports`                   | `reports`          | `TeacherWeeklyStat`                 | stats           |
| Live updates                    | `lib/socket`                         | Socket.IO          | `Notification`                      | notifications   |
| School settings                 | `features/settings`                  | `settings`         | `SchoolSettings`                    | scheduler       |

---

## 5. Request lifecycle

```mermaid
sequenceDiagram
    participant B as Browser
    participant R as React Router
    participant Q as TanStack Query
    participant A as Express API
    participant M as Mongoose
    participant D as MongoDB

    B->>R: Navigate /admin/attendance
    R->>Q: useQuery(['attendance', date])
    Q->>A: GET /api/v1/admin/attendance?date=...
    A->>A: requestId, auth, RBAC, Zod
    A->>M: Attendance.find(...)
    M->>D: indexed query
    D-->>M: docs
    M-->>A: lean objects
    A-->>Q: { success, data, meta }
    Q-->>R: cached data
    R-->>B: render + motion
```

### Standard success response

```json
{
  "success": true,
  "data": {},
  "meta": { "page": 1, "limit": 20, "total": 60 }
}
```

### Standard error response

```json
{
  "success": false,
  "error": {
    "code": "ATTENDANCE_ALREADY_MARKED",
    "message": "Attendance for this teacher and date already exists.",
    "details": []
  },
  "requestId": "req_01..."
}
```

- HTTP status carries the class of error; `code` is stable for clients.
- Validation errors use `VALIDATION_ERROR` with field details.
- No stack traces in production responses.

---

## 6. Authentication and authorization

### Session strategy

- Login verifies password and creates a **refresh session** record.
- Access token: JWT, 15 minutes, sent as `Authorization: Bearer ...`, held in memory.
- Refresh token: opaque/rotating, httpOnly + Secure + SameSite cookie, 7 days, hashed in `AuthSession`.
- On reload, the client checks a non-sensitive `cp_session` hint cookie before calling `POST /auth/refresh`, so first-time visitors skip the request; on logout, both cookies and the session are revoked.
- Socket.IO handshake uses the access token.
- CSRF risk is low because state-changing requests use the Bearer token, not the refresh cookie. The refresh endpoint is same-origin and validates the session.

### Roles

| Capability                    | Admin |        Teacher        |
| ----------------------------- | :---: | :-------------------: |
| Approve/suspend teachers      |  ✅   |           —           |
| Assign subjects/sections      |  ✅   |           —           |
| Mark/override attendance      |  ✅   | own check-in/out only |
| Generate/publish timetable    |  ✅   |       view own        |
| Assign/reassign substitutions |  ✅   |  accept/complete own  |
| Approve leave                 |  ✅   |      request own      |
| View all reports              |  ✅   |   own workload only   |
| School settings               |  ✅   |           —           |

Authorization is enforced server-side with `requireRole` and resource ownership checks. Hiding a button is never the only protection.

### Security checklist

- bcrypt password hashing (cost 12+), password policy, no password in logs.
- Zod validation on every body/query/param.
- `helmet`, CORS allowlist, rate limits on auth endpoints.
- Mongo operator-injection protection (`express-mongo-sanitize` or explicit casting).
- Audit log for approvals, attendance overrides, timetable publish, substitutions, settings.
- Soft-delete/suspend for users with history.
- Avatar uploads: client-side square crop, server-side type/signature check, 500 KB decoded cap, random public URL, and no executable content types.
- Dependencies scanned in CI.

---

## 7. Realtime design

- Socket.IO is attached to the same HTTP server.
- Rooms:
  - `user:{userId}` — personal notifications;
  - `role:admin` — live attendance and coverage feed.
- Server emits only IDs + minimal payloads; clients invalidate TanStack Query keys and refetch authoritative data.
- Reconnect uses exponential backoff; a connection banner is shown after 5 seconds offline.
- Realtime is an enhancement, not the source of truth. Every screen works after a refresh.

---

## 8. Data access and consistency

- Unique indexes are the final guard for attendance `(teacherId, dateKey)`, assignments `(sectionId, subjectId, academicYear)`, and substitutions `(dateKey, timetableSlotId)`.
- Substitution generation is **idempotent**: rerunning for the same date does not duplicate coverage.
- Multi-document writes use MongoDB transactions when available (Atlas); otherwise atomic upserts + a reconciliation job. Development uses a replica set via Docker when testing transactions.
- Weekly stats are a cache derived from attendance/substitutions; a nightly job and event-driven recalculation keep them fresh.
- Timetable slots store `teacherId` and `subjectId` denormalized for fast reads; snapshots are stored on substitutions.

---

## 9. Background jobs

| Job                         | Schedule                         | Purpose                                                                 |
| --------------------------- | -------------------------------- | ----------------------------------------------------------------------- |
| Close attendance            | 16:15 school time, daily         | Mark unresolved as absent/not-marked per policy; flag short active duty |
| Weekly stats refresh        | Nightly 22:00 + after events     | Rebuild `TeacherWeeklyStat`                                             |
| Substitution reconciliation | Every 15 min during school hours | Detect uncovered/failed assignments and retry                           |
| Timetable draft cleanup     | Weekly                           | Archive old drafts                                                      |
| Notification cleanup        | Daily                            | Delete read notifications older than 90 days                            |
| Backup verification         | Daily (ops)                      | Ensure Atlas backup exists                                              |

Use a lightweight in-process scheduler (`node-cron`) for v1; move to a queue (BullMQ/Redis) only if deployment scales horizontally.

---

## 10. Environment variables

```dotenv
# Server
NODE_ENV=development
PORT=4000
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/classpulse
JWT_ACCESS_SECRET=replace-me
JWT_REFRESH_SECRET=replace-me
ACCESS_TOKEN_TTL=15m
REFRESH_TOKEN_TTL=7d
COOKIE_SECURE=false
LOG_LEVEL=debug
TZ=Asia/Kolkata

# Seed admin
SEED_ADMIN_NAME=School Admin
SEED_ADMIN_EMAIL=admin@classpulse.local
SEED_ADMIN_PASSWORD=change-me-now

# Client (Vite)
VITE_API_BASE_URL=/api/v1
VITE_SOCKET_URL=http://localhost:4000
```

- `.env.example` is committed; `.env` is ignored.
- Production secrets live in the hosting provider's secret store.
- Validate env at boot with Zod; fail fast on missing/invalid values.

---

## 11. Local development topology

```text
Vite dev server :5173
   └── /api proxy ──> Express :4000 ──> MongoDB :27017
                        └── Socket.IO :4000
```

- `npm run dev` starts client and server with workspaces.
- `npm run seed` seeds admin, subjects, 48 sections, 60 demo teachers, and optionally a sample timetable.
- Docker Compose (optional) starts MongoDB with a replica set for transaction tests.

---

## 12. Deployment topology

```mermaid
flowchart LR
    U[Browser] -->|HTTPS| N[Node service]
    N -->|serve static| SPA[React build]
    N -->|/api/v1| API[Express]
    N -->|/socket.io| IO[Socket.IO]
    API --> M[(MongoDB Atlas)]
    IO --> M
```

Recommended: Render/Railway/Fly.io for the Node service, MongoDB Atlas for the database. A single origin avoids cookie/CORS issues. Add:

- health check `/health` (liveness) and `/ready` (DB connectivity);
- automatic TLS;
- Atlas IP allowlist for the service;
- daily backups;
- log retention and error tracking.

---

## 13. Testing map

| Layer         | Tool                              | What must be tested                                                                      |
| ------------- | --------------------------------- | ---------------------------------------------------------------------------------------- |
| Domain rules  | Vitest                            | period math, date keys, fairness score, quota validation                                 |
| Scheduler     | Vitest                            | no teacher double-booking, P1 rule, extras twice/week, Saturday specials, determinism    |
| API           | Supertest + mongodb-memory-server | auth/RBAC, attendance uniqueness, approval, substitution idempotency                     |
| UI components | Vitest + Testing Library          | tables, dialogs, empty/error states                                                      |
| E2E           | Playwright                        | admin approves teacher → teacher logs in → attendance → substitution → timetable publish |
| Load          | k6 (later)                        | dashboard and timetable generation at school scale                                       |

Test data:

- Unit tests use 2–6 sections for speed.
- Full seed test asserts 48 sections, 60 teachers, 5 main subjects, 4 extras.
- Scheduler tests use a fixed random seed so failures are reproducible.

---

## 14. Architecture decision record (ADR) summary

| #      | Decision                                                  | Status          |
| ------ | --------------------------------------------------------- | --------------- |
| ADR-01 | Single monorepo with npm workspaces                       | Accepted        |
| ADR-02 | One Node service serves SPA + API + Socket.IO             | Accepted        |
| ADR-03 | Access JWT in memory + refresh cookie                     | Accepted        |
| ADR-04 | Mongoose models centralized; feature modules for behavior | Accepted        |
| ADR-05 | Deterministic heuristic scheduler + local repair          | Accepted for v1 |
| ADR-06 | Date key strings in `Asia/Kolkata`                        | Accepted        |
| ADR-07 | Weekly stats cached and rebuildable                       | Accepted        |
| ADR-08 | Substitutions are date-specific; timetable stays template | Accepted        |
| ADR-09 | No student/parent/payroll scope in v1                     | Accepted        |
| ADR-10 | Admin override with audit is always available             | Accepted        |
