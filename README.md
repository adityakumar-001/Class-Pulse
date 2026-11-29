# ClassPulse

A school management system for **teacher attendance, subject allocation, timetable generation, substitutions, and workload fairness**.

> **Current status:** Blueprint complete and key decisions confirmed. Implementation has not started yet.
> The documents below are the source of truth for the build. Read them before adding code.

---

## Product in one line

One common server, two focused panels:

- **Admin panel** — approve teachers, assign subjects, mark daily attendance, publish timetables, handle absences/leaves, and monitor fair workload.
- **Teacher panel** — account onboarding, daily duty/attendance, timetable, substitutions, leave requests, and personal workload.

Built with **React + TypeScript**, **Node.js + Express + TypeScript**, **MongoDB + Mongoose**, and **Socket.IO** for live updates.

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

## Planned repository layout

```text
ClassPulse/
├── client/                 # React + Vite + TypeScript
├── server/                 # Express + TypeScript + Mongoose
├── packages/
│   └── shared/             # Shared types, constants, Zod schemas
├── docs/                   # Source-of-truth project documentation
├── postman/                # Local API contract, collection, environments
├── .env.example
├── package.json            # npm workspaces
└── README.md
```

---

## Development status

| Phase | Status |
| --- | --- |
| 0. Blueprint and project mapping | ✅ Complete |
| 1. Foundation, auth, design system | ⏳ Next |
| 2. Teacher onboarding, master data, subject assignment | ⏳ Planned |
| 3. Attendance and dashboards | ⏳ Planned |
| 4. Timetable generation and publishing | ⏳ Planned |
| 5. Substitution and fairness engine | ⏳ Planned |
| 6. Reports, notifications, polish, testing | ⏳ Planned |
| 7. Deployment | ⏳ Planned |

**Next step:** start Phase 1 — foundation, authentication, seed data, and design system. See [07 — Build plan](docs/07-build-plan.md#7-immediate-next-actions).
