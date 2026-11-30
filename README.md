# ClassPulse

A school management system for **teacher attendance, subject allocation, timetable generation, substitutions, and workload fairness**.

> **Current status:** Phase 2 is complete — master data (13 class levels, 48 sections, 11 subjects, 143 curriculum rules), the 60-teacher seed, admin approvals, teacher management, catalog editing, and the audit trail. Phase 3 (attendance) is next.

---

## Product in one line

One common server, two focused panels:

- **Admin panel** — approve teachers, assign subjects, mark daily attendance, publish timetables, handle absences/leaves, and monitor fair workload.
- **Teacher panel** — account onboarding, daily duty/attendance, timetable, substitutions, leave requests, and personal workload.

Built with **React 19 + Vite + TypeScript + Tailwind CSS v4** on the client and **Express 5 + Mongoose 9** on the server, with a shared TypeScript/Zod package. Socket.IO for live updates arrives with the attendance module in Phase 3.

---

## Run locally

**Prerequisites:** Node.js 22+, npm 10+, and MongoDB 7+ running on `127.0.0.1:27017`.

```bash
npm install
cp .env.example .env          # then replace JWT_ACCESS_SECRET
npm run seed                  # idempotent admin + master data + 64 teacher accounts
npm run dev                   # shared watcher + API :4000 + client :5173
```

Open **http://localhost:5173**.

**Demo admin:** `admin@classpulse.school` / `Admin@12345` — change the password after the first sign-in.

**Demo teacher:** `ananya.sharma@classpulse.school` / `Teacher@12345` — all 60 seeded teachers share this demo password. Four pending applicants (`ritika.bose@…`, `farhan.ali@…`, `divya.nair@…`, `manav.gupta@…`) are waiting in the approval queue.

| Command | What it does |
| --- | --- |
| `npm run dev` | Shared package watcher, API on `:4000`, client on `:5173` |
| `npm run typecheck` | Type-check shared, server, and client |
| `npm run build` | Production build for all three workspaces |
| `npm run seed` | Create/refresh the admin, master data, and 64 teacher accounts (idempotent) |
| `npm run format` | Format the repository with Prettier |

### API contract

| Artifact | Path |
| --- | --- |
| OpenAPI 3.1 spec | [`postman/classpulse.openapi.yaml`](postman/classpulse.openapi.yaml) |
| Runnable collection | [`postman/ClassPulse.postman_collection.json`](postman/ClassPulse.postman_collection.json) |
| Local environment | [`postman/ClassPulse.local.postman_environment.json`](postman/ClassPulse.local.postman_environment.json) |

```bash
postman collection run postman/ClassPulse.postman_collection.json \
  -e postman/ClassPulse.local.postman_environment.json
```

The run covers health/readiness, pending registration, the pending-account login block, admin login, `/me`, refresh rotation, logout, revoked-session rejection, the Phase 2 approval lifecycle, RBAC, catalog round-trips, and the audit trail (29 requests, 29 assertions).

---

## Documentation map

| Doc | Purpose |
| --- | --- |
| [00 — Project brief](docs/00-project-brief.md) | Scope, fixed school data, business rules, assumptions, confirmed decisions |
| [01 — Workflows](docs/01-workflows.md) | End-to-end user and system flows with diagrams |
| [02 — Architecture & project map](docs/02-architecture.md) | Stack, folder structure, module ownership, security, deployment |
| [03 — Data model](docs/03-data-model.md) | MongoDB collections, fields, indexes, relationships, state machines |
| [04 — Scheduling engine](docs/04-scheduling-engine.md) | Timetable rules, generation strategy, fairness and substitution algorithm |
| [05 — API map](docs/05-api-map.md) | REST endpoints, auth, permissions, realtime events, error contract |
| [06 — UI map](docs/06-ui-map.md) | Route map, page specs, design system, motion, responsive behavior |
| [07 — Build plan](docs/07-build-plan.md) | Phased delivery, requirement traceability, acceptance criteria, risks |

---

## Non-negotiable business rules

1. **60 teachers**, **48 sections** from Pre-Nursery to Class 10.
2. The school day is **8 hours including breaks**; every teacher completes **6 hours of active duty** plus 2 hours of official breaks/prep.
3. **8 periods per day**, Monday to Saturday.
4. Period lengths: P1 = 40 min, P2–P4 = 30 min, lunch = 30 min, P5–P8 = 30 min.
5. Admin assigns teachers to the **5 main subjects**: Math, Science, English, Hindi, Social Science.
6. The **first period must be a main subject** (Saturday P1 is Yoga/PT).
7. Extra subjects — Game, Moral Classes, Computer, Library — run **twice per week for every section**, Pre-Nursery to Class 10.
8. Saturday: **P1 = Yoga/PT**, **P7–P8 = Extra Curriculum Activity**.
9. When a teacher is absent, affected classes are reassigned using a **weekly fairness score**, not simply the first free teacher.
10. Teacher accounts are created by teachers but activated only after **admin approval**.

> Rule 6 has a deliberate exception on Saturday for Yoga/PT. See [00 — Project brief](docs/00-project-brief.md#8-decisions).

---

## Repository layout

```text
ClassPulse/
├── client/                 # React + Vite + TypeScript + Tailwind
├── server/                 # Express + TypeScript + Mongoose
├── packages/
│   └── shared/             # Shared constants, types, Zod schemas
├── docs/                   # Source-of-truth project documentation
├── postman/                # OpenAPI contract, collection, local environment
├── .env.example
├── package.json            # npm workspaces
└── README.md
```

---

## What Phase 1 includes

**Backend**

- npm workspaces, strict TypeScript, Prettier, validated environment.
- Express app with request IDs, structured logging, error envelope, Zod validation, RBAC, and rate limits.
- `User`, `TeacherProfile`, and `AuthSession` models.
- Teacher registration → pending approval; admin/active-teacher login.
- 15-minute access JWT + opaque rotating refresh cookie (7 days, SHA-256 hashed at rest).
- Refresh rotation, logout revocation, `/me`, and change-password (revokes other devices).
- Idempotent admin seed, health and readiness probes.

**Frontend**

- Design tokens, motion primitives, and reusable UI components.
- Animated landing page, login, registration, and pending-approval screens.
- Admin and teacher shells with role-aware navigation.
- Route guards, 403/404 pages, theme toggle, reduced-motion support.
- In-memory access token, refresh-cookie session restore, and automatic retry after a 401.

---

## What Phase 2 includes

**Backend**

- `Subject`, `ClassLevel`, `Section`, `CurriculumRule`, and `AuditLog` models.
- Idempotent master-data seed: 11 subjects, 13 class levels, 48 sections, and 143 academic-year curriculum rules.
- Idempotent teacher seed: 60 active teachers (12 per main subject) plus 4 pending applicants.
- Public registration options; registration stores main subject, experience, and preferred stages.
- Admin overview, teacher list/detail/create/update/status/reset-password/soft-deactivate.
- Catalog read plus subject, class-level, section, and curriculum-rule updates.
- Teacher self-service profile and password change.
- Append-only audit trail for every admin mutation.

**Frontend**

- Live admin dashboard with teacher counts, subject distribution, and recent registrations.
- Approvals queue with a review drawer; teacher directory and detail/edit pages.
- Classes & sections and subjects/curriculum pages.
- Audit log timeline with filters.
- Teacher profile page.
- Registration subject/experience/stage picker.

---

## Development status

| Phase | Status |
| --- | --- |
| 0. Blueprint and project mapping | ✅ Complete |
| 1. Foundation, auth, design system | ✅ Complete |
| 2. Teacher onboarding, master data, subject assignment | ✅ Complete |
| 3. Attendance and dashboards | ⏳ Next |
| 4. Subject assignments and coverage | ⏳ Planned |
| 5. Timetable generation and publishing | ⏳ Planned |
| 6. Leave, substitutions, fairness | ⏳ Planned |
| 7. Reports, settings, audit, polish | ⏳ Planned |
| 8. Hardening and deployment | ⏳ Planned |

**Next step:** Phase 3 — teacher self check-in/out, admin attendance override, and daily present/absent dashboards. See [07 — Build plan](docs/07-build-plan.md#phase-3--attendance).
