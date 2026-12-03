# 07 — Build Plan

> Execution order, requirement traceability, acceptance criteria, and risks.
> Work in vertical slices: each phase should leave the app runnable.

---

## 1. Delivery principles

1. **Docs first, then code** — this blueprint is the source of truth.
2. **Vertical slices** — database → API → UI → test for each feature, not all models then all pages.
3. **Hard rules in services** — never rely on the UI to enforce timetable/attendance invariants.
4. **Seed early** — 60 teachers and 48 sections make every screen realistic.
5. **Explain automation** — substitution scores, conflicts, and coverage gaps must be visible.
6. **Demo-ready at every phase** — no broken routes; use empty states and feature flags if needed.
7. **No silent failures** — uncovered classes, generation conflicts, and short duty are surfaced.

---

## 2. Phase plan

### Phase 0 — Blueprint and mapping ✅

**Deliverables**

- Project brief and assumptions.
- Workflow diagrams.
- Architecture and folder map.
- MongoDB data model.
- Scheduling/fairness design.
- API and UI maps.
- Build plan and traceability.

**Exit criteria:** key decisions confirmed and the plan approved. ✅ D1–D5 confirmed on 29 Nov 2026.

---

### Phase 1 — Foundation, auth, design system ✅

**Backend**

- Initialize npm workspaces, TypeScript, ESLint, Prettier.
- Express app, env validation, Mongo connection, health/readiness.
- Request ID, structured logging, error envelope, Zod validation middleware.
- Shared constants and schemas.
- `User`, `TeacherProfile`, `AuthSession` models.
- Auth: teacher registration, login, refresh rotation, logout, me, change password.
- RBAC middleware and rate limiting.
- Seed admin account.
- OpenAPI contract + runnable Postman collection covering health, registration, approval gating, login, refresh rotation, and logout.

**Frontend**

- Vite + React + TypeScript + Tailwind + fonts/tokens.
- UI primitives: button, input, select, dialog, drawer, table, tabs, badge, toast, skeleton.
- Public landing, login, register, pending.
- Admin/teacher shells, route guards, 404/403.
- Theme toggle, reduced-motion support.
- Auth store and API client with refresh retry.

**Exit criteria**

- Admin can log in and reach an empty dashboard shell.
- Teacher can register and see the pending screen.
- Session refresh works after a reload.
- Health check passes; seed is idempotent.

---

### Phase 2 — Master data, approvals, teacher management ✅

**Backend**

- Models: `ClassLevel`, `Section`, `Subject`, `CurriculumRule`, `AuditLog`.
- Seed: 13 class levels, 48 sections, 11 subjects, 143 curriculum rules (13 × 11), 60 active demo teachers + 4 pending applicants.
- Admin teacher list/detail/create/update/status/reset-password/soft-deactivate.
- Admin overview stats and audit log.
- Teacher profile read/update.
- Catalog read and subject/class-level/section/curriculum updates.
- Registration options for the public signup form; registration stores main subject, experience, and preferred stages.
- API tests for approval and RBAC.

**Frontend**

- Live admin dashboard: teacher/subject/section counts, pending approvals, subject distribution, recent registrations.
- Approvals page + review drawer.
- Teachers list/detail with edit, approve, suspend, reset-password.
- Classes & sections page with room/capacity/class-teacher editing.
- Subjects & curriculum page with the 48-period quota matrix.
- Audit log page.
- Teacher profile page with contact edit and password change.
- Registration subject/experience/stage picker.
- Empty/loading/error states.

**Exit criteria**

- Admin sees 60 active teachers, 4 pending applicants, 48 sections, 5 main subjects.
- Admin approves a pending teacher; teacher can log in.
- Rejected/suspended states are handled.
- All master data is editable by admin only.

---

### Phase 3 — Attendance and daily dashboards ✅

**Status:** ✅ Complete — attendance API, admin board, teacher duty card, month heatmap, realtime updates, holidays, and CSV export shipped.

**Backend**

- Models: `TeacherAttendance`, `Holiday`.
- Self check-in/check-out; idempotency; cutoff/late logic.
- Admin daily board, bulk mark, override, duty calculation.
- Attendance summary and history.
- Basic admin/teacher dashboard endpoints.
- Socket auth + `attendance:marked` and `attendance:updated` events.
- Holiday management and CSV export.
- `autoCover` accepted as a forward-compatible flag; cover generation was wired in Phase 6.
- Tests for uniqueness, duty, cutoff, RBAC.

**Frontend**

- Admin attendance board with date picker, filters, inline status, bulk save.
- Mark-absent confirmation with a cover-impact summary.
- Teacher duty card with 8-hour campus check-in/out, 6-hour active-duty ring, and break deduction.
- Teacher attendance history + heatmap.
- Dashboard stat cards and activity feed.
- Responsive tables/cards.

**Exit criteria**

- One attendance record per teacher/date.
- Admin can mark present/absent/leave/late.
- 6-hour active-duty compliance and short-duty flag work.
- Teacher sees own status; cannot see others.
- Real-time update refreshes the admin board.

---

### Phase 4 — Subject assignments and coverage ✅

**Status:** ✅ Complete — 432 assignments across 48 sections and 9 subjects, 100% coverage, exactly 36 periods/week per teacher, deterministic auto-allocation with section-conflict repair, admin overrides, and teacher load views shipped.

**Backend**

- Model: `TeachingAssignment`.
- Admin assignment CRUD.
- Auto-allocation dry run and apply.
- Coverage matrix endpoint with gaps and load warnings.
- Teacher weekly load summary.
- Tests for uniqueness, subject eligibility, caps, coverage, and section conflicts.

**Frontend**

- Assignments page with coverage matrix.
- Teacher picker with load preview.
- Auto-allocate preview dialog.
- Coverage gaps banner.
- Teacher assignment tab.

**Exit criteria**

- Every section has all 5 main subjects covered.
- Auto-allocation balances load across 60 teachers.
- Admin can override any assignment.
- Coverage gaps are explicit and block publishing later.

---

### Phase 5 — Timetable generation and publishing ✅

**Status:** ✅ Complete — 2,304 conflict-free slots across 48 sections and 60 teachers, deterministic scheduling, draft editing/versioning, validation, publishing, and published-only teacher views shipped. Print/export styles are deferred to Phase 7.

**Backend**

- Models: `Timetable`, `TimetableSlot`.
- Slot grid builder and fixed Saturday specials.
- Extra-subject placement.
- Subject/day grid, Period 1 matching, teacher-day balancing, per-day edge colouring.
- Validation engine (all hard constraints).
- Draft save, slot edit, same-section swap, versioning, publish/archive.
- Seeded generation and performance guard.
- Tests: 2,304 slots, no double-booking, P1 rule, extras twice, Saturday, quotas, exact 36-period loads, determinism, and validation corruption.

**Frontend**

- Timetable page: generate, version selector, section/teacher view.
- Conflict panel and validation summary.
- Slot edit dialog with live conflict check.
- Publish flow with effective date.
- Generation progress states.
- Print/export styles (deferred to Phase 7).

**Exit criteria**

- A full 48-section timetable generates in the target time.
- All hard rules pass validation.
- Admin can preview, edit, regenerate, and publish.
- Teachers see only the published timetable.
- Published version is immutable; new edits create a new version.

---

### Phase 6 — Leave, substitutions, fairness ✅

**Status:** ✅ Complete — leave request/approval with coverage impact, idempotent remaining-period cover generation, explainable candidate ranking, admin overrides and fallbacks, teacher accept/decline/complete, weekly fairness stats, CSV export, and realtime cover/leave events shipped.

**Backend**

- Models: `LeaveRequest`, `Substitution`, `TeacherWeeklyStat`.
- Leave request/approval flow.
- Weekly stats rebuild.
- Candidate filtering + fairness scoring + scarcity ordering.
- Idempotent cover generation.
- Admin reassign/cancel/override.
- Teacher accept/decline/complete.
- Notifications + Socket.IO events.
- Tests: fairness, caps, uncovered, idempotency, absence timing, duty.

**Frontend**

- Admin leave queue + review with coverage impact.
- Admin substitutions board + candidate drawer with score explanation.
- Teacher substitution cards + accept/decline/complete.
- Leave request form/history.
- Live cover updates.
- Fairness explanation in UI.

**Exit criteria**

- Marking absent creates fair cover for remaining periods only.
- No duplicate cover on rerun.
- Overloaded teachers are skipped unless admin overrides.
- Uncovered slots alert the admin.
- Teacher receives and accepts a cover assignment in real time.

**Implementation notes**

- Cover is upserted by `(dateKey, timetableSlotId)`. A cancelled row is revived if the teacher is marked absent again, so reruns never duplicate periods.
- Today covers only periods that have not started; future dates cover every period; past dates require `force`.
- Caps are 6/week, 7/day on weekdays, and 5 on Saturday. `allowOverload` is an explicit admin override and never bypasses the absent/on-leave or not-free-in-period blocks.
- Weekly stats use `freePeriods = 48 - assignedPeriods - substitutionPeriods` and a 0–100 headroom `fairnessScore`; they are rebuilt after leave/cover mutations and on demand.
- Cover failures are logged and never fail the attendance write.

---

### Phase 7 — Reports, settings, audit, polish

**Backend**

- Reports: attendance, workload, substitutions, duty, coverage, fairness.
- CSV exports.
- Settings update + validation + timetable regeneration warning.
- Audit log queries.
- Notification center endpoints.
- Background jobs: attendance close, weekly stats, reconciliation.
- Performance indexes and query review.

**Frontend**

- Reports tabs with charts, tables, exports.
- Settings with period timeline and fairness sliders.
- Notification center.
- Audit log page.
- Motion polish, responsive QA, accessibility pass.
- Print/export timetable.

**Exit criteria**

- Admin can answer all key questions from dashboards/reports.
- Settings changes validate and warn about regeneration.
- Every page has loading/empty/error/offline states.
- WCAG AA keyboard and contrast checks pass.
- No raw errors or blank screens.

---

### Phase 8 — Hardening and deployment

- Full E2E suite (Playwright).
- Load test dashboards and generation.
- Security review: auth, RBAC, rate limits, headers, dependency scan.
- MongoDB Atlas setup, indexes, backups.
- Single-origin deployment, TLS, health checks.
- Seed/demo data script for presentation.
- README runbook and handover docs.
- Postman collection/OpenAPI published locally.

**Exit criteria**

- A new developer can run the app from README.
- CI passes lint, typecheck, unit, integration, and E2E tests.
- Staging demo completes the full admin/teacher journey.
- Backups and restore are verified.
- Known issues are documented.

---

## 3. Requirement traceability matrix

| ID   | Requirement                                             | Docs       | Data                                              | API                                                    | UI                            | Phase | Test                      |
| ---- | ------------------------------------------------------- | ---------- | ------------------------------------------------- | ------------------------------------------------------ | ----------------------------- | :---: | ------------------------- |
| R-01 | Teacher creates account; admin controls/approves        | 00, 01     | `users`, `teacher_profiles`                       | `/auth/register/teacher`, `/admin/teachers/:id/status` | Register, Pending, Approvals  |  1–2  | Auth/approval integration |
| R-02 | Admin sees daily teacher present/absent                 | 00, 01     | `teacher_attendance`                              | `/admin/attendance`, `/admin/attendance/summary`       | Admin attendance              |   3   | Attendance API + E2E      |
| R-03 | Admin assigns main subjects                             | 00, 01, 04 | `teaching_assignments`, `subjects`                | `/admin/assignments/*`                                 | Assignments/coverage          |   4   | Coverage tests            |
| R-04 | Separate admin/teacher panels on one server             | 01, 02     | shared DB                                         | one `/api/v1`                                          | AdminShell, TeacherShell      |   1   | Route guard tests         |
| R-05 | 60 teachers                                             | 00         | seed `users`                                      | `/admin/teachers`                                      | Teachers list                 |   2   | Seed assertion            |
| R-06 | 48 sections, given distribution                         | 00         | `class_levels`, `sections`                        | `/sections`                                            | Classes                       |   2   | Seed assertion            |
| R-07 | 8 periods, durations, lunch                             | 00, 04     | `school_settings`, `timetable_slots`              | `/admin/settings`, `/timetable`                        | Timetable grid, settings      |   5   | Scheduler tests           |
| R-08 | 6 active-duty hours per teacher in an 8-hour campus day | 00, 04     | `teacher_attendance.dutyMinutes`, `campusMinutes` | check-in/out, reports                                  | Duty card, reports            | 3, 7  | Duty tests                |
| R-09 | Fair substitute based on weekly vacant/load             | 01, 04     | `substitutions`, `teacher_weekly_stats`           | `/admin/substitutions/*`                               | Cover board, candidate scores |   6   | Fairness tests            |
| R-10 | Main subjects start the day                             | 00, 04     | `curriculum_rules`, slots                         | validation                                             | Timetable conflict panel      |   5   | P1 rule tests             |
| R-11 | 4 extras twice/week, Pre-10                             | 00, 04     | `curriculum_rules`, slots                         | validation                                             | Timetable grid                |   5   | Extra quota tests         |
| R-12 | Saturday Yoga P1 + activity P7/P8                       | 00, 04     | settings, slots                                   | validation                                             | Timetable grid                |   5   | Saturday tests            |
| R-13 | Attractive UI + transitions                             | 06         | —                                                 | —                                                      | all                           |  1–7  | Visual QA, reduced motion |
| R-14 | React + MongoDB                                         | 02         | MongoDB                                           | —                                                      | React                         |  all  | Stack review              |
| R-15 | Auto-cover sections while balancing load                | 04         | assignments, stats                                | `/assignments/auto-allocate`                           | Coverage matrix               |   4   | Allocation tests          |
| R-16 | Leave requests and approvals                            | 01         | `leave_requests`                                  | `/teacher/leaves`, `/admin/leaves`                     | Leaves                        |   6   | Leave tests               |
| R-17 | Workload/attendance reports                             | 00, 06     | stats, attendance                                 | `/admin/reports/*`                                     | Reports                       |   7   | Report tests              |
| R-18 | Live updates                                            | 01, 02     | notifications                                     | Socket.IO                                              | live badges/feeds             | 3, 6  | Socket integration        |

---

## 4. Indicative effort

For one experienced full-stack developer, part-time assumptions excluded:

| Phase                         |             Effort | Risk     |
| ----------------------------- | -----------------: | -------- |
| 0 Blueprint                   |            ✅ done | Low      |
| 1 Foundation/auth/design      |           3–4 days | Medium   |
| 2 Master data/approvals       |           3–4 days | Low      |
| 3 Attendance/dashboards       |           4–5 days | Medium   |
| 4 Assignments/coverage        |           3–4 days | Medium   |
| 5 Timetable engine            |           6–8 days | **High** |
| 6 Leave/substitution/fairness |           5–6 days | **High** |
| 7 Reports/settings/polish     |           5–7 days | Medium   |
| 8 Hardening/deploy            |           2–3 days | Medium   |
| **Total**                     | **31–41 dev days** |          |

These are planning estimates, not commitments. The timetable engine and substitution fairness are the highest-risk items; build them behind clear interfaces and test with seeded data early.

---

## 5. Risks and mitigations

| Risk                                                                      | Impact                 | Mitigation                                                                          |
| ------------------------------------------------------------------------- | ---------------------- | ----------------------------------------------------------------------------------- |
| Teachers confuse the 8-hour campus day with the 6-hour active-duty target | Attendance disputes    | Show both clearly in UI; separate `campusMinutes` and `dutyMinutes`; explain breaks |
| Extra-subject quota or pre-primary curriculum changes after confirmation  | Timetable regeneration | Quotas live in `curriculum_rules`; settings warn that regeneration is required      |
| Not exactly 12 teachers per main subject                                  | Coverage gaps/overload | Coverage report, auto-allocation warnings, admin override                           |
| Timetable generation fails for some seeds                                 | Cannot publish         | Seeded retries, local repair, conflict report, manual edit                          |
| Too many simultaneous absences                                            | Uncovered classes      | Scarcity ordering, general cover, admin fallback, clear alerts                      |
| MongoDB standalone in dev lacks transactions                              | Partial writes         | Idempotent upserts, reconciliation job; replica set for transaction tests           |
| Substitution fairness disputes                                            | Trust issues           | Store score breakdown + reason; show “why chosen” in UI                             |
| Timezone/date bugs                                                        | Wrong attendance day   | Shared `dateKey` utility, Asia/Kolkata, tests around midnight                       |
| Scope creep into students/fees                                            | Delays                 | Explicit non-goals; phase gates                                                     |
| Motion hurts accessibility/performance                                    | Poor UX                | Reduced-motion, transform/opacity only, performance budget                          |
| Sensitive teacher data                                                    | Privacy risk           | RBAC, minimal PII, audit logs, no secrets in repo                                   |
| Solo build drifts from docs                                               | Rework                 | Update docs with every behavior change; traceability matrix                         |

---

## 6. Definition of Done (per feature)

- [ ] API contract updated (OpenAPI/Postman when implementation starts).
- [ ] Server validation + RBAC + error codes implemented.
- [ ] UI has loading, empty, error, and offline states.
- [ ] Responsive at 360px and 1440px.
- [ ] Keyboard and screen-reader basics pass.
- [ ] Unit/integration tests added; critical flow has E2E.
- [ ] No console errors; no unhandled promise rejections.
- [ ] Audit entries for privileged actions.
- [ ] Docs updated if behavior or rules changed.
- [ ] Seed/demo data still works.

---

## 7. Immediate next actions

1. **Decisions D1–D5 are confirmed** in [00 — Project brief](00-project-brief.md#8-decisions).
2. Initialize Phase 1: workspaces, server, Mongo connection, auth, design system.
3. Seed the 60/48 dataset before building dashboards so the UI is realistic.
4. Build attendance before substitution; build assignments/timetable before cover generation.
5. Create the OpenAPI/Postman contract alongside the first endpoints.

---

## 8. Demo script (target end state)

1. Admin logs in → dashboard shows 60 teachers, 48 sections, live attendance.
2. A new teacher registers → admin approves in the approvals queue.
3. Admin assigns the teacher a main subject and sections → coverage matrix updates.
4. Admin generates a timetable → conflict panel shows all rules pass → publishes.
5. Teacher logs in → sees today’s timetable and checks in.
6. Admin marks another teacher absent → cover board assigns a fair substitute → teacher receives a live alert and accepts.
7. Admin opens reports → weekly workload is balanced, no teacher overloaded.
8. Teacher opens workload → sees assigned periods, covers, free periods, and duty compliance.
