# 00 — Project Brief

> Source of truth for scope, school data, business rules, and decisions.
> If code and this document disagree, stop and resolve the difference before continuing.

---

## 1. Product summary

**ClassPulse** is a single-school management system focused on the teaching staff.

It replaces paper registers and manual substitution planning with:

- teacher self-registration and admin approval;
- daily teacher attendance and 6-hour active-duty tracking;
- main-subject allocation by the admin;
- automatic weekly timetable generation with hard business rules;
- absence handling with fair substitution allocation;
- separate admin and teacher dashboards on one common server;
- live notifications and an attractive, responsive interface.

### Primary users

| Role        | What they do                                                                                                                                                      |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Admin**   | Approves teachers, assigns subjects/sections, marks or reviews attendance, publishes timetables, handles leave/substitutions, monitors fairness, manages settings |
| **Teacher** | Registers, checks in/out, views timetable and substitutions, requests leave, views personal workload                                                              |

### Product principles

1. **Fairness over convenience** — substitutions must balance weekly work, not just fill a gap.
2. **Admin remains in control** — automation proposes; admin can review and override.
3. **One source of truth** — MongoDB holds the published timetable, attendance, and substitutions.
4. **Fast daily use** — attendance and today's schedule must be reachable in one click.
5. **Explainable automation** — every auto-substitution stores the score/reason used.
6. **Attractive but calm UI** — motion supports comprehension; it never hides data.

---

## 2. Scope — v1

### Included

- Public landing page, login, teacher registration.
- Admin approval/rejection of teacher accounts.
- Teacher profile and admin controls (activate, suspend, reset password).
- Admin dashboard with live daily snapshot.
- Teacher dashboard with duty status, schedule, substitutions, workload.
- Daily teacher attendance:
  - admin mark/override as present, absent, late, half-day, or leave;
  - optional teacher self check-in/out;
  - 6-hour active-duty calculation and short-duty flag.
- Subject management and main-subject assignment.
- Section/class master data (48 sections seeded).
- Weekly timetable generation, preview, conflict check, publish, versioning.
- Date-specific substitutions when a teacher is absent.
- Fairness engine based on weekly free periods, teaching load, and substitutions.
- Leave request and approval flow.
- In-app notifications + Socket.IO live updates.
- Reports:
  - daily/monthly attendance;
  - weekly teacher workload;
  - substitution/fairness report;
  - section coverage.
- School settings: periods, timings, working days, attendance cutoff, workload caps.
- Seed data for 60 teachers and 48 sections for development/demo.
- Responsive UI, light/dark theme, page transitions, reduced-motion support.
- API contract, automated tests, and deployment notes.

### Explicitly out of scope for v1

- Student records, student attendance, report cards, exams, fees.
- Parent portal or mobile apps.
- Payroll, salary, accounting, HR documents.
- Transport, hostel, inventory, library book issuing.
- Multi-school / multi-tenant SaaS.
- Biometric hardware integration (design leaves an adapter point).
- Automatic SMS/WhatsApp/email; v1 uses in-app + realtime notifications.
- Full drag-and-drop timetable editor; v1 provides generate + slot edit dialogs.
- AI features.

---

## 3. Fixed school data

### 3.1 Teachers

- Total teachers: **60** (seeded demo data in development; admin can add/remove in production).
- Every teacher has one **main subject** from the five listed below.
- A teacher may optionally be marked eligible for extra subjects.
- Every teacher is on campus for the **8-hour school day**, teaches exactly **36 periods/week** balanced as two 7-period weekdays, three 6-period weekdays, and a 4-period Saturday, and completes **6 hours of active duty** (2 hours are official breaks/prep).

### 3.2 Classes and sections

| Class       | Sections | Section labels |
| ----------- | -------: | -------------- |
| Pre-Nursery |        3 | A, B, C        |
| Nursery     |        3 | A, B, C        |
| L.K.G.      |        3 | A, B, C        |
| Class 1     |        4 | A–D            |
| Class 2     |        4 | A–D            |
| Class 3     |        4 | A–D            |
| Class 4     |        5 | A–E            |
| Class 5     |        5 | A–E            |
| Class 6     |        5 | A–E            |
| Class 7     |        5 | A–E            |
| Class 8     |        3 | A–C            |
| Class 9     |        2 | A–B            |
| Class 10    |        2 | A–B            |
| **Total**   |   **48** |                |

### 3.3 Daily period structure

| Component                                                         |             Duration |
| ----------------------------------------------------------------- | -------------------: |
| Period 1                                                          |               40 min |
| Periods 2–4                                                       |               90 min |
| Lunch + other official breaks                                     |              120 min |
| Periods 5–8                                                       |              120 min |
| Active non-teaching duty (assembly, supervision, meetings, cover) |              110 min |
| **School campus day**                                             |     **480 min = 8h** |
| **of which instruction**                                          | **250 min = 4h 10m** |
| **of which active duty**                                          |     **360 min = 6h** |

The school is open for **8 hours including breaks**. Teachers are on campus for that window and complete **6 hours of active duty**; the other 2 hours are official lunch/recess/prep breaks. Free periods in the timetable still count as active duty because the teacher must remain available for cover. Lunch is 30 minutes of the 120-minute break allowance.

**Default window (configurable):** 08:00–16:00. Exact bell times live in `school_settings`; the period durations and lunch rule are fixed by the brief.

### 3.4 Subjects

| Type        | Subjects                                                          | Weekly rule                                                                |
| ----------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **Main**    | Math, Science, English, Hindi, Social Science                     | Must start the day (Period 1, Mon–Fri); core weekly curriculum             |
| **Extra**   | Game, Moral Classes, Computer, Library                            | Each subject **2 periods/week** for every section, Pre-Nursery to Class 10 |
| **Special** | Yoga/PT (Saturday P1), Extra Curriculum Activity (Saturday P7–P8) | Fixed Saturday slots                                                       |

### 3.5 Weekly slot arithmetic (recommended default)

A section has **6 days × 8 periods = 48 slots per week**.

| Allocation                       | Slots/week |
| -------------------------------- | ---------: |
| Five main subjects               |         37 |
| Four extra subjects × 2 periods  |          8 |
| Saturday specials (P1 + P7 + P8) |          3 |
| **Total**                        |     **48** |

The 37 main periods are distributed as **8 + 8 + 7 + 7 + 7**, rotating which subject receives 8 periods across class levels so the school-wide totals stay balanced.

> This allocation is a design decision required to make all stated rules fit a 48-slot week. It is confirmed in [Decisions](#8-decisions). The engine must read quotas from configuration, not hardcode 37.

---

## 4. Business rules

### BR-01 — Teacher onboarding

A teacher creates an account with name, email, phone, password, main subject, and qualification. The account starts as `pending`. Only an admin can approve, reject, or suspend it. A pending teacher can log in only to the pending-approval screen.

### BR-02 — Subject assignment

The admin assigns each teacher a main subject from Math, Science, English, Hindi, or Social Science. The system can auto-allocate sections to balance load, and the admin can override any assignment. Every section must have coverage for all five main subjects before a timetable can be published.

### BR-03 — Daily attendance

There is exactly one attendance record per teacher per date. The admin view shows present, absent, late, half-day, on leave, and not-marked teachers. An absent or on-leave teacher is unavailable for teaching that day. Attendance changes after the day starts affect only remaining periods.

### BR-04 — Six-hour duty

Duty time is **active duty**: check-in to check-out minus official lunch/recess/prep breaks. The target is 360 minutes. A teacher with less than 360 active minutes is flagged as `short_duty`. Free periods still count as active duty because the teacher must remain available for cover; official breaks do not. Teaching load is balanced separately from duty compliance.

### BR-05 — Daily timetable

Every section has 8 periods per working day. Period 1 Monday–Friday must be one of the five main subjects. Saturday Period 1 is Yoga/PT. Extra subjects cannot appear in Period 1 Monday–Friday.

### BR-06 — Extra subjects

Each of Game, Moral Classes, Computer, and Library appears twice per week for every section, Pre-Nursery to Class 10. The same extra subject should not appear twice in one day for a section.

### BR-07 — Saturday

Saturday has 8 periods:

- P1: Yoga/PT (all sections);
- P2–P6: regular teaching slots;
- P7–P8: Extra Curriculum Activity.

### BR-08 — Teacher availability and conflicts

A teacher cannot teach two sections in the same day/period. A teacher cannot be assigned a class while absent, on approved leave, or suspended. The teaching load is exactly **36 periods/week**. Daily loads are balanced as two 7-period weekdays, three 6-period weekdays, and a 4-period Saturday, with hard caps of **7 periods on weekdays and 5 on Saturday**. A flat 6 periods every day is mathematically impossible: 48 sections × 8 weekday periods need 384 teacher-periods/day, while 60 teachers × 6 provide only 360. Remaining periods stay free for prep, duty, and substitution cover.

### BR-09 — Substitution fairness

When a teacher is absent, affected periods are covered by eligible free teachers. Selection must use a weekly fairness score so no teacher is repeatedly overloaded or underused. Priority factors:

1. free in that exact period;
2. active and not absent/on leave;
3. subject-qualified (main subject preferred);
4. under weekly teaching-load target;
5. more remaining free periods / fewer substitutions already taken;
6. least recently used as a substitute;
7. deterministic tie-break (employee ID) for reproducibility.

The absent teacher's own reduced load is considered in later-week balancing; they cannot be assigned on the day they are absent.

### BR-10 — Admin override

Auto-assigned substitutions can be reassigned or cancelled by the admin with a reason. Overrides are audited and reflected in fairness reports.

### BR-11 — Publishing

Only an admin can publish a timetable. A timetable with hard-rule violations cannot be published. Published timetables are versioned; edits create a new draft/version effective from a chosen date.

### BR-12 — Live updates

Teacher registration, attendance changes, substitution assignments, and timetable publishing emit realtime events. All panels connect to the same API and Socket.IO server.

---

## 5. Key user outcomes

### Admin can answer in under 10 seconds

- How many teachers are present/absent today?
- Which classes are uncovered right now?
- Which teacher is absent and who is covering?
- Which teachers are overloaded or underused this week?
- Are all sections fully staffed for all five main subjects?

### Teacher can answer in under 10 seconds

- Am I marked present? How long have I been on duty?
- What is my next class and where?
- Did I get a substitution today?
- How many periods am I teaching this week?
- Is my leave approved?

---

## 6. Non-functional requirements

| Area                   | Target                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------ |
| First meaningful paint | < 2.5s on a normal school network                                                    |
| API response (p95)     | < 500ms for dashboards, < 2s for timetable generation preview                        |
| Availability           | 99.5% during school hours                                                            |
| Security               | Hashed passwords, JWT in httpOnly cookie, RBAC, validation, rate limiting, audit log |
| Accessibility          | WCAG 2.1 AA for color contrast, keyboard navigation, focus states                    |
| Responsiveness         | 360px mobile through 1440px+ desktop                                                 |
| Browser support        | Latest Chrome, Edge, Firefox, Safari                                                 |
| Timezone               | `Asia/Kolkata`; date keys stored as `YYYY-MM-DD`                                     |
| Data retention         | Attendance and substitutions retained for the academic year + 2 years                |

---

## 7. Assumptions

These assumptions are used to make the blueprint concrete.

| ID  | Assumption                                                                                                                                                                                                                                                                              |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | One school, one campus, one active academic year at a time.                                                                                                                                                                                                                             |
| A2  | Teachers self-register; admin approval is required before activation.                                                                                                                                                                                                                   |
| A3  | The school works Monday–Saturday.                                                                                                                                                                                                                                                       |
| A4  | The school campus day is **8 hours including breaks**; there are **8 class periods per day**; teachers teach exactly **36 periods/week** (balanced 7/6/6/6/7/4 with hard caps of 7 weekdays / 5 Saturday) and complete **6 hours of active duty** plus 2 hours of official breaks/prep. |
| A5  | 60 teachers and 48 sections are fixed for v1; the app can still add/edit records.                                                                                                                                                                                                       |
| A6  | All sections, including Pre-Nursery to L.K.G., follow the same five main-subject categories; content is adapted by stage.                                                                                                                                                               |
| A7  | Each extra subject runs **2 periods per week** for every section.                                                                                                                                                                                                                       |
| A8  | Saturday P1/P7/P8 are fixed specials; P2–P6 are regular slots.                                                                                                                                                                                                                          |
| A9  | Admin attendance is authoritative; teacher self check-in/out is available and can be overridden.                                                                                                                                                                                        |
| A10 | The school timezone is Asia/Kolkata.                                                                                                                                                                                                                                                    |
| A11 | A teacher may teach more than one section of the same subject; the admin controls assignments.                                                                                                                                                                                          |
| A12 | The timetable engine generates a draft; the admin reviews and publishes it.                                                                                                                                                                                                             |
| A13 | In-app notifications are the v1 notification channel.                                                                                                                                                                                                                                   |
| A14 | Official breaks are excluded from the 6-hour active duty calculation; free periods are included.                                                                                                                                                                                        |

---

## 8. Decisions

Confirmed by the product owner on **29 Nov 2026**. D6–D7 remain optional setup choices.

| ID     | Question                                                         | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                      | Status                 |
| ------ | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| **D1** | Does "Daily 8Hr Class" mean 8 periods/day or 8 clock hours?      | **8-hour campus day including breaks; 8 periods/day; every teacher teaches exactly 36 periods/week.** The original flat 6 periods/day was revised on 1 Dec 2026 after the feasibility check: weekday demand is 384 teacher-periods/day but 60 × 6 = 360, so the scheduler balances two 7-period weekdays, three 6-period weekdays, and a 4-period Saturday (hard caps 7/5). Active duty remains 6 hours plus 2 hours of official breaks/prep. | ✅ Confirmed (revised) |
| **D2** | Who marks daily teacher attendance?                              | Teacher self check-in/out + admin override; admin is authoritative                                                                                                                                                                                                                                                                                                                                                                            | ✅ Confirmed           |
| **D3** | Do the four extra subjects each run twice/week?                  | Each extra subject **2 periods/week** (8 slots total per section)                                                                                                                                                                                                                                                                                                                                                                             | ✅ Confirmed           |
| **D4** | Does Pre-Nursery/Nursery/L.K.G. use the same five main subjects? | Same five categories, age-appropriate content                                                                                                                                                                                                                                                                                                                                                                                                 | ✅ Confirmed           |
| **D5** | What happens in Saturday P2–P6?                                  | Regular main/extra classes                                                                                                                                                                                                                                                                                                                                                                                                                    | ✅ Confirmed           |
| **D6** | Should one teacher be assigned as class teacher per section?     | Optional v1.1; not required for attendance/substitution                                                                                                                                                                                                                                                                                                                                                                                       | ⏳ Optional            |
| **D7** | Are the 60 teachers demo records or real staff to import?        | Seed 60 demo teachers; admin can edit/replace                                                                                                                                                                                                                                                                                                                                                                                                 | ⏳ Optional            |

---

## 9. Definition of success (v1)

The build is successful when:

1. A teacher can register, get approved, and sign in.
2. Admin sees an accurate daily present/absent board and can override it.
3. Admin can assign all five main subjects and see coverage gaps.
4. A conflict-free weekly timetable can be generated, previewed, and published.
5. The timetable satisfies P1, extra-subject, lunch, and Saturday rules.
6. Marking a teacher absent produces fair, explainable substitutions.
7. A teacher can see today's schedule, substitutions, and weekly load.
8. 6-hour active-duty compliance and short-duty cases are visible.
9. Both panels work on mobile and desktop with polished transitions.
10. Core scheduling and fairness logic has automated tests.

---

## 10. Glossary

| Term                    | Meaning                                                                  |
| ----------------------- | ------------------------------------------------------------------------ |
| **Section**             | A teachable group, e.g. Class 6-B. There are 48.                         |
| **Main subject**        | One of Math, Science, English, Hindi, Social Science.                    |
| **Extra subject**       | Game, Moral Classes, Computer, Library.                                  |
| **Special**             | Yoga/PT or Extra Curriculum Activity on Saturday.                        |
| **Slot**                | A specific day + period + section.                                       |
| **Duty hours**          | Active on-campus duty, target 6 hours/day; official breaks are excluded. |
| **Teaching load**       | Number/minutes of classes taught, used for fairness.                     |
| **Substitution**        | A date-specific teacher change for an uncovered slot.                    |
| **Weekly stat**         | Cached per-teacher weekly workload used by the fairness engine.          |
| **Draft timetable**     | Generated but not visible to teachers.                                   |
| **Published timetable** | Active timetable used for daily schedules and substitutions.             |
