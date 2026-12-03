# ClassPulse

A school management system for **teacher attendance, subject allocation, timetable generation, substitutions, and workload fairness**.

> **Current status:** Phase 8 is complete — the full Playwright journey, CI gate, load probe, backup/restore verification, Docker single-origin deployment, and handover runbook are in place. All phases (0–8) are live.

---

## Product in one line

One common server, two focused panels:

- **Admin panel** — approve teachers, assign subjects, mark daily attendance, publish timetables, handle absences/leaves, review reports, configure school policy, and monitor fair workload.
- **Teacher panel** — account onboarding, daily duty/attendance, timetable, substitutions, leave requests, notifications, and personal workload.

Built with **React 19 + Vite + TypeScript + Tailwind CSS v4** on the client and **Express 5 + Mongoose 9** on the server, with a shared TypeScript/Zod package. Socket.IO powers live attendance, cover, and leave updates in the admin and teacher panels.

---

## Run locally

**Prerequisites:** Node.js 22+, npm 10+, and MongoDB 7+ — either running locally on `127.0.0.1:27017` or a MongoDB Atlas cluster. Set `MONGODB_URI` in `.env` to the target database (for example `.../School-Management`).

```bash
npm install
cp .env.example .env          # set MONGODB_URI and replace JWT_ACCESS_SECRET
npm run seed                  # idempotent admin + master data + 64 teacher accounts
npm run dev                   # shared watcher + API :4000 + client :5173
```

Open **http://localhost:5173**.

**Demo admin:** `admin@classpulse.school` / `Admin@12345` — change the password after the first sign-in.

**Demo teacher:** `ananya.sharma@classpulse.school` / `Teacher@12345` — all 60 seeded teachers share this demo password. Four pending applicants (`ritika.bose@…`, `farhan.ali@…`, `divya.nair@…`, `manav.gupta@…`) are waiting in the approval queue.

| Command                                                 | What it does                                                                                                          |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                                           | Shared package watcher, API on `:4000`, client on `:5173`                                                             |
| `npm run typecheck`                                     | Type-check shared, server, and client                                                                                 |
| `npm test`                                              | Unit and integration tests (Vitest + Supertest)                                                                       |
| `npm run lint`                                          | ESLint across client, server, E2E, and scripts                                                                        |
| `npm run e2e`                                           | Playwright journeys (18 tests; admin, teacher, public)                                                                |
| `npm run loadtest`                                      | API load probe with p50/p95/p99 and RPS                                                                               |
| `npm run build`                                         | Production build for all three workspaces                                                                             |
| `npm run seed`                                          | Create/refresh the admin, master data, 64 teacher accounts, demo attendance, and the published timetable (idempotent) |
| `npm run seed:prod`                                     | Seed from the compiled `server/dist` build                                                                            |
| `npm run db:backup` / `db:restore` / `db:verify-backup` | Compressed EJSON backup, restore, and round-trip verification                                                         |
| `npm run db:indexes`                                    | Create missing indexes and drop obsolete ones                                                                         |
| `npm run verify`                                        | Format check, lint, typecheck, unit tests, and build                                                                  |
| `npm run format`                                        | Format the repository with Prettier                                                                                   |

### API contract

| Artifact            | Path                                                                                                     |
| ------------------- | -------------------------------------------------------------------------------------------------------- |
| OpenAPI 3.1 spec    | [`postman/classpulse.openapi.yaml`](postman/classpulse.openapi.yaml)                                     |
| Runnable collection | [`postman/ClassPulse.postman_collection.json`](postman/ClassPulse.postman_collection.json)               |
| Local environment   | [`postman/ClassPulse.local.postman_environment.json`](postman/ClassPulse.local.postman_environment.json) |

```bash
postman collection run postman/ClassPulse.postman_collection.json \
  -e postman/ClassPulse.local.postman_environment.json
```

The collection covers health/readiness, pending registration, the pending-account login block, admin login, `/me`, refresh rotation, logout, revoked-session rejection, the Phase 2 approval lifecycle, RBAC, catalog round-trips, the audit trail, the Phase 3 attendance lifecycle (check-in/out, duty, overrides, holidays, CSV, and cleanup), the Phase 4 assignment lifecycle (workspace, manual swap, coverage gap, auto-allocation), the Phase 5 timetable lifecycle (versions, published grid, validation, generation, slot edit, swap, re-publish, and teacher reads), the Phase 6 leave/cover lifecycle (request, approve, reject, cancel, overlap, ranked candidates, decline, reassign, accept, complete, self-study, idempotent regeneration, fairness, CSV, and RBAC), the Phase 7 reports/settings/notifications surface (settings guardrails, six reports, teacher workload and attendance, audit search, and notification read state), and the Phase 8 self-service profile surface (mobile-number sign-in, sign-in detail updates, avatar upload, public fetch, and removal) — 144 requests. The Phase 4 folder passes 12/12, Phase 5 passes 18/18, Phase 6 passes 35/35, and Phase 7 passes 18/18. Phase 3 check-in/out assertions require the school day (07:00–16:00 IST); run that folder during school hours or expect `OUTSIDE_SCHOOL_HOURS`.

---

## Documentation map

| Doc                                                                    | Purpose                                                                                 |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| [00 — Project brief](docs/00-project-brief.md)                         | Scope, fixed school data, business rules, assumptions, confirmed decisions              |
| [01 — Workflows](docs/01-workflows.md)                                 | End-to-end user and system flows with diagrams                                          |
| [02 — Architecture & project map](docs/02-architecture.md)             | Stack, folder structure, module ownership, security, deployment                         |
| [03 — Data model](docs/03-data-model.md)                               | MongoDB collections, fields, indexes, relationships, state machines                     |
| [04 — Scheduling engine](docs/04-scheduling-engine.md)                 | Timetable rules, generation strategy, fairness and substitution algorithm               |
| [05 — API map](docs/05-api-map.md)                                     | REST endpoints, auth, permissions, realtime events, error contract                      |
| [06 — UI map](docs/06-ui-map.md)                                       | Route map, page specs, design system, motion, responsive behavior                       |
| [07 — Build plan](docs/07-build-plan.md)                               | Phased delivery, requirement traceability, acceptance criteria, risks                   |
| [08 — Hardening, testing, deployment](docs/08-hardening-deployment.md) | Security review, test suite, load results, Atlas, backups, Docker runbook, known issues |
| [User manual](Usermanual.md)                                           | Task-by-task administrator and teacher guide for every screen and workflow              |

---

## Non-negotiable business rules

1. **60 teachers**, **48 sections** from Pre-Nursery to Class 10.
2. The school day runs **08:00–16:00** (8 hours including 120 minutes of official breaks = 360 active-duty minutes); the timetable has **8 periods**, and every teacher teaches exactly **36 periods/week**. A flat 6 periods every day is mathematically impossible (48 sections × 8 weekday periods = 384 teacher-periods/day vs. 60 × 6 = 360), so the scheduler balances two 7-period weekdays, three 6-period weekdays, and a 4-period Saturday per teacher, with hard caps of 7 weekdays / 5 Saturday.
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
- Self-service profile for both roles: sign-in email, linked mobile number, password, and profile photo.
- Append-only audit trail for every admin mutation.

**Frontend**

- Live admin dashboard with teacher counts, subject distribution, and recent registrations.
- Approvals queue with a review drawer; teacher directory and detail/edit pages.
- Classes & sections and subjects/curriculum pages.
- Audit log timeline with filters.
- Teacher profile page.
- Registration subject/experience/stage picker.

---

## What Phase 3 includes

**Backend**

- `TeacherAttendance` and `Holiday` models with a unique teacher/date attendance index.
- Self check-in/check-out with idempotency, the 08:15 late cutoff, standard-time fallbacks, and shared campus/break/duty calculation.
- Admin daily board with virtual not-marked rows, summary counts, bulk save, overrides, duty recalculation, CSV export, and holiday management.
- Teacher today, history, and month-summary endpoints, scoped to the signed-in teacher.
- Authenticated Socket.IO gateway; admin boards and teacher duty cards refresh live.
- Six weeks of seeded attendance history plus today's demo mix (52 present, 2 late, 3 absent, 2 leave, 1 unmarked).

**Frontend**

- Admin attendance board: date picker, summary filters, search, inline status drafts, bulk save with absent/leave confirmation, edit dialog, recalculation, CSV export, and responsive mobile cards.
- Teacher attendance page: live duty card, 8-hour campus clock, 6-hour active-duty ring, month heatmap, recent history, and duty explanation.
- Admin dashboard live attendance summary; teacher dashboard live duty card.
- Attendance navigation is live; later modules remain clearly marked placeholders.

---

## What Phase 4 includes

**Backend**

- `TeachingAssignment` model with one assignment per academic year, section, and subject.
- Deterministic allocation engine that respects teacher subject eligibility, the 36-period weekly cap (6 classes/day), and section conflicts.
- Admin workspace with the 48 × 9 coverage matrix, coverage gaps, teacher load warnings, and manual assignment upsert/clear.
- Auto-allocation preview and apply with `main` / `extra` / `all` scopes and `replace` / `fill_gaps` strategies.
- Teacher assignment endpoint returning sections, subjects, and weekly load summary.
- Seeded plan: 432 assignments, 240 main-subject pairs, 192 activity pairs, exactly 36 periods/week (6 classes/day) per teacher, 100% coverage.
- Six allocation tests covering uniqueness, eligibility, caps, coverage, fill-gaps retention, and deterministic load spread.

**Frontend**

- Admin subject-assignment workspace with summary stats, coverage banner, search/stage/status filters, and a section × subject matrix.
- Matrix cells open a teacher picker with eligible candidates, current load, projected load, and cap validation.
- Auto-allocate dialog requires a dry-run preview and shows created, updated, and unchanged assignments before apply.
- Teacher assignment page with weekly load ring, subject breakdown, per-class groups, and the full assignment table.
- Teacher detail assignments and workload tabs now show live allocation data.

---

## What Phase 5 includes

**Backend**

- `Timetable` and `TimetableSlot` models with unique section/period and teacher/period indexes, version history, and published/draft status.
- Deterministic scheduler: subject/day quotas, Period 1 matching, teacher-day balancing, and per-day max-flow colouring.
- Hard-rule validation for missing/duplicate slots, teacher clashes, missing teachers, subject/assignment mismatches, Period 1, Saturday specials, quotas, and weekly/daily caps. Soft warnings cover teacher day-target drift.
- Draft lifecycle: generate (replacing the current draft), edit one slot, same-section swaps, delete draft, and publish. Published versions are immutable and the previous published version is archived.
- In-process validation and scheduling-snapshot caches to keep the admin studio responsive on Atlas.
- Seeded Phase 5 grid: 2,304 slots, 48 sections, 60 teachers at exactly 36 periods/week, 0 hard conflicts, 0 soft warnings.
- Scheduler and validation tests for slot count, clashes, quotas, exact 36-period loads, Period 1/Saturday rules, determinism, and intentional corruption.

**Frontend**

- Admin timetable studio with version history, coverage/generation stats, section and teacher grids, and published/draft badges.
- Generate dialog with effective date, optional seed, replacement of the current draft, and progress state.
- Checks tab with hard/soft conflict summaries, coverage, and a 60-teacher load report showing daily targets.
- Draft slot editor with a swap tab, subject/teacher/room editing, and live revalidation.
- Publish dialog with effective date, hard-conflict blocking, and explicit soft-warning confirmation.
- Teacher timetable page showing only the published weekly grid, today's schedule, teaching load, sections, and subjects.

---

## What Phase 6 includes

**Backend**

- `LeaveRequest`, `Substitution`, and `TeacherWeeklyStat` models with overlap, slot-uniqueness, and week/teacher indexes.
- Teacher leave submission, cancellation, overlap rejection, 30-day limit, and past-start rejection; admin approval/rejection with reviewer notes.
- Approval writes `leave` attendance for each working date and generates cover for the affected periods.
- Idempotent cover generation keyed by `(dateKey, timetableSlotId)`, with cancelled-row revival when a teacher is marked absent again.
- Remaining-period rule: today covers only periods that have not started; future dates cover every period; past dates require `force`.
- Fairness ranking with subject match (40), free periods (25), fewer substitutions (20), load ratio (10), and a 14-day recency penalty (5). Caps are 6/week, 7/day on weekdays, and 5 on Saturday; `allowOverload` is an explicit admin override.
- Hard exclusions for absent/on-leave teachers and the absent teacher; subject match is a preference, not a filter. Employee code is the final deterministic tie-break.
- Admin reassignment, cancel, self-study, combined-class fallback, candidate drawer with score breakdowns and blocked reasons, daily summary, CSV export, and weekly fairness overview.
- Teacher accept/decline/complete, with decline returning the period to the admin as `uncovered`.
- Attendance hooks: absent/leave triggers cover sync; present cancels remaining pending/accepted/uncovered cover. Cover failures are logged and never fail attendance.
- Socket.IO events for cover assignment/update/uncovered and leave submitted/decided.
- Fairness tests for ranking, caps, hard blocks, and weekly stats; leave-rule tests for working days and overlap.

**Frontend**

- Admin cover board with date picker, summary cards, status/search filters, CSV export, and idempotent generation.
- Candidate drawer with ranked teachers, score breakdown, load context, hard-block reasons, overload preview, and confirm/reassign.
- Admin leave queue with status tabs, coverage impact preview, approve/reject review dialog, and reviewer notes.
- Teacher leave page with request form, overlap warning, status filters, history, and pending cancellation.
- Teacher cover page with pending/accepted/completed filters, fairness explanation, accept/decline with reason, and mark complete.
- Admin fairness tab with weekly load, substitution counts, free periods, and fairness scores.
- Live invalidation of attendance, cover, leave, and dashboard queries through Socket.IO.

---

## What Phase 7 includes

**Backend**

- `SchoolSettings` singleton with runtime cache, validation, audit logging, and `TIMETABLE_REGEN_REQUIRED` protection when bell times change under a published timetable.
- Six admin report services: attendance trends and per-teacher totals, weekly workload, substitutions and cover rate, active-duty compliance, section-subject coverage, and fairness with the active weights.
- CSV export for every report, plus own-workload and own-attendance endpoints for teachers.
- `Notification` model with 90-day TTL, category toggles, unread counts, read/read-all, and Socket.IO `notification:new` delivery.
- Notification fan-out for registration, approval decisions, attendance, leave submission/decisions, cover assignment/accept/decline/cancel/uncovered, and timetable publication.
- Background maintenance scheduler for expired notifications, optional attendance auto-close, and fairness refresh; started and stopped with the server.
- Audit search and date-range filters across summary, actor, action, and entity type; expanded audit indexes.
- Runtime settings feed fairness weights, period times, attendance policy, and substitution caps instead of hard-coded constants.

**Frontend**

- Reports workspace with attendance, workload, substitution, duty, coverage, and fairness tabs, SVG/CSS charts, date/week filters, and CSV downloads.
- Settings page with school profile, campus day, period timeline preview, fairness sliders that must total 100, substitution policy, Saturday specials, notification toggles, and auto-close attendance.
- Notification center with unread-only/type filters, pagination, read/read-all, and a header bell with live unread badges.
- Teacher workload page with effective load, cover, free periods, fairness score, and monthly attendance trend.
- Audit page upgraded to server-side search and date-range filtering.
- Printed timetable layout for admin and teacher grids with school, version, and effective-date headers.
- Motion, responsive, dark-mode, and print polish across the Phase 7 surfaces.

---

## What Phase 8 includes

**Profiles**

- Administrators get `/admin/profile`; teachers keep `/teacher/profile`. Both use the same sign-in details and password cards.
- Sign in with either the account email or the linked 10-digit mobile number. `identifier` is the canonical request field; `email` remains a legacy alias.
- Change the login email or linked mobile number with the current password. Both are unique across all accounts, and the change revokes every other session.
- Upload, square-crop, zoom, preview, save, and remove a profile photo. Images are re-encoded to a 512 × 512 JPEG in the browser, capped at 500 KB on the server, stored in the `Avatar` collection, and served publicly from `/api/v1/avatars/:publicId`.

**Hardening**

- Explicit production CSP (Google Fonts allowlisted, no inline scripts), `x-powered-by` disabled, `Cache-Control: no-store` on API responses, and configurable proxy hops.
- Configurable rate limits sized for a school behind one NAT; login attempts are keyed by normalized identifier + IP.
- HTTP hardening tests for headers, readiness, JSON 404s, and CORS; production dependency audit at 0 vulnerabilities.

**Testing**

- Playwright E2E suite: 18 tests across public, admin, and teacher projects, with refresh-token rotation handled in the auth fixture.
- ESLint 10 flat config and Prettier gate; `npm run verify` runs the same checks as CI.
- GitHub Actions workflow with a verify job and a MongoDB-backed E2E job.

**Performance**

- Five-minute fairness read cache with mutation invalidation, published-slot cache, and parallelized admin overview/teacher directory queries.
- Load probe covering health, dashboard, directory, workload, notifications, and timetable generation.

**Deployment and operations**

- Multi-stage Dockerfile, `docker-compose.yml` with MongoDB 7 and backup volume, non-root runtime, and readiness health check.
- Compressed EJSON backup/restore scripts with collection-count and index verification; `db:indexes` sync.
- README runbook plus [08 — Hardening, testing, deployment](docs/08-hardening-deployment.md) with the security review, load results, Atlas steps, backup drills, deployment guide, and known issues.

---

## Development status

| Phase                                                  | Status      |
| ------------------------------------------------------ | ----------- |
| 0. Blueprint and project mapping                       | ✅ Complete |
| 1. Foundation, auth, design system                     | ✅ Complete |
| 2. Teacher onboarding, master data, subject assignment | ✅ Complete |
| 3. Attendance and dashboards                           | ✅ Complete |
| 4. Subject assignments and coverage                    | ✅ Complete |
| 5. Timetable generation and publishing                 | ✅ Complete |
| 6. Leave, substitutions, fairness                      | ✅ Complete |
| 7. Reports, settings, audit, polish                    | ✅ Complete |
| 8. Hardening and deployment                            | ✅ Complete |

**Next step:** all phases are complete. Follow [08 — Hardening, testing, deployment](docs/08-hardening-deployment.md) for the production checklist, backups, and the handover runbook.

