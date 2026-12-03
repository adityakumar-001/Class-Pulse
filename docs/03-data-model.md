# 03 — Data Model

> MongoDB collections, relationships, indexes, and invariants.
> MongoDB is the only database. All timestamps are UTC; school-facing dates use `dateKey`.

---

## 1. Modeling principles

1. **Reference master data** (users, sections, subjects); **embed small snapshots** where history must not change.
2. **Unique indexes enforce business invariants** — one attendance record per teacher per date, one teacher per section-subject-year, one substitution per slot per date.
3. **Weekly stats are a cache**, rebuildable from attendance + substitutions + timetable.
4. **Published timetable slots are immutable**; edits create a new version.
5. **No hard deletes** for users with history; suspend/deactivate instead.
6. **Date keys are strings** (`YYYY-MM-DD`) in `Asia/Kolkata` to avoid timezone drift.
7. **Day of week** uses `1 = Monday` through `6 = Saturday`; Sunday is not a working day.
8. **Week starts Monday**; `weekStartKey` is the Monday date key.

---

## 2. Relationship overview

```mermaid
erDiagram
    USER ||--o| TEACHER_PROFILE : has
    USER ||--o{ TEACHING_ASSIGNMENT : teaches
    USER ||--o{ TEACHER_ATTENDANCE : has
    USER ||--o{ LEAVE_REQUEST : requests
    USER ||--o{ SUBSTITUTION : covers
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ AUTH_SESSION : owns

    SUBJECT ||--o{ TEACHER_PROFILE : main_or_extra
    SUBJECT ||--o{ TEACHING_ASSIGNMENT : assigned
    SUBJECT ||--o{ CURRICULUM_RULE : quota
    SUBJECT ||--o{ TIMETABLE_SLOT : scheduled

    CLASS_LEVEL ||--o{ SECTION : contains
    CLASS_LEVEL ||--o{ CURRICULUM_RULE : follows

    SECTION ||--o{ TEACHING_ASSIGNMENT : covered_by
    SECTION ||--o{ TIMETABLE_SLOT : has
    SECTION ||--o{ SUBSTITUTION : affected

    TIMETABLE ||--o{ TIMETABLE_SLOT : contains
    TIMETABLE_SLOT ||--o{ SUBSTITUTION : may_be_covered

    TEACHER_ATTENDANCE ||--o{ SUBSTITUTION : triggers
    USER ||--o{ TEACHER_WEEKLY_STAT : accumulates
    USER ||--o{ AUDIT_LOG : performs
```

---

## 3. Collections

### 3.1 `users`

The identity and role record for admins and teachers.

```ts
{
  _id: ObjectId,
  role: "admin" | "teacher",
  fullName: string,
  email: string,                 // lowercase, unique sign-in identifier
  phone: string,                 // 10-digit sign-in identifier, unique in application code
  passwordHash: string,
  avatarUrl: string | null,      // /api/v1/avatars/<publicId>?v=<timestamp>
  status: "pending" | "active" | "suspended" | "rejected",
  rejectionReason?: string,
  lastLoginAt?: Date,
  passwordChangedAt?: Date,
  failedLoginAttempts: number,
  lockedUntil?: Date,
  createdAt: Date,
  updatedAt: Date
}
```

Indexes:

```js
{ email: 1 } unique
{ phone: 1 }                 // application-enforced uniqueness + lookup
{ role: 1, status: 1 }
{ createdAt: -1 }
```

Rules:

- The last active admin cannot be suspended/deleted.
- Only `active` users can access role dashboards.
- `passwordHash` is never returned by any API.
- Both `email` and `phone` can sign in. Application writes check both across every role; the mobile index stays non-unique for backwards compatibility.
- Changing an email, mobile number, or password revokes every refresh session except the device that made the change.
- `status` is controlled by admin actions; teachers cannot self-activate.

---

### 3.2 `teacher_profiles`

Teacher-specific data, one-to-one with `users`.

```ts
{
  _id: ObjectId,
  userId: ObjectId,              // ref users, unique
  employeeId?: string,           // generated on approval, unique sparse
  mainSubjectId: ObjectId,       // ref subjects (type=main)
  extraSubjectIds: ObjectId[],   // ref subjects (type=extra)
  qualification?: string,
  experienceYears?: number,
  dateOfBirth?: Date,
  gender?: "female" | "male" | "other" | "prefer_not_to_say",
  address?: string,
  joiningDate?: Date,
  preferredStages?: ("pre_primary" | "primary" | "middle" | "secondary")[],
  createdAt: Date,
  updatedAt: Date
}
```

Indexes:

```js
{
  userId: 1;
}
unique;
{
  employeeId: 1;
}
(unique, sparse);
{
  mainSubjectId: 1;
}
{
  extraSubjectIds: 1;
}
```

Rules:

- Main subject must be one of the five main subjects.
- Extra subject eligibility is optional and used only as a soft preference.
- Employee ID format: `CP-2026-0001` (configurable).

---

### 3.3 `auth_sessions`

Refresh-token sessions, one per login/device.

```ts
{
  _id: ObjectId,
  userId: ObjectId,
  refreshTokenHash: string,      // SHA-256 of the opaque token
  userAgent?: string,
  ip?: string,
  expiresAt: Date,
  revokedAt?: Date,
  lastUsedAt: Date,
  createdAt: Date
}
```

Indexes:

```js
{ userId: 1, revokedAt: 1 }
{ expiresAt: 1 } TTL: 0
{ refreshTokenHash: 1 } unique
```

---

### 3.3a `avatars`

Profile photo bytes, one record per user. Stored in MongoDB so photos survive container restarts and are covered by database backups.

```ts
{
  _id: ObjectId,
  userId: ObjectId,              // ref users, unique
  publicId: string,              // random 32-char hex id used in the URL
  contentType: "image/jpeg" | "image/png" | "image/webp",
  data: Buffer,                  // <= 500 KB
  byteSize: number,
  createdAt: Date,
  updatedAt: Date
}
```

Indexes:

```text
{ userId: 1 } unique
{ publicId: 1 } unique
```

Served publicly at `/api/v1/avatars/:publicId` with `Cache-Control: public, max-age=86400`. The random public id prevents enumeration; replacing a photo rotates the id and the `?v=` cache-buster in `users.avatarUrl`.

---

### 3.4 `class_levels`

Master list of classes (not sections).

```ts
{
  _id: ObjectId,
  name: string,                  // "Class 6", "L.K.G."
  slug: string,                  // "class-6", "lkg"
  stage: "pre_primary" | "primary" | "middle" | "secondary",
  order: number,                 // display/sorting order
  active: boolean,
  createdAt: Date,
  updatedAt: Date
}
```

Indexes:

```js
{
  slug: 1;
}
unique;
{
  order: 1;
}
```

Seed: 13 class levels — Pre-Nursery, Nursery, L.K.G., Class 1–10.

---

### 3.5 `sections`

A teachable group within a class level.

```ts
{
  _id: ObjectId,
  classLevelId: ObjectId,
  name: string,                  // "A", "B", "C"
  code: string,                  // "C6-A", unique
  room?: string,
  capacity?: number,
  classTeacherId?: ObjectId,     // optional, ref users
  active: boolean,
  createdAt: Date,
  updatedAt: Date
}
```

Indexes:

```js
{ code: 1 } unique
{ classLevelId: 1, name: 1 } unique
{ classTeacherId: 1 } sparse
```

Seed: **48 sections** as specified in the project brief.

---

### 3.6 `subjects`

Main, extra, and special subjects.

```ts
{
  _id: ObjectId,
  name: string,
  code: string,                  // "MATH", "GAME", "YOGA"
  type: "main" | "extra" | "special",
  color?: string,                // UI token, e.g. "#4F46E5"
  icon?: string,                 // Lucide icon name
  applicableStages: ("pre_primary" | "primary" | "middle" | "secondary")[],
  active: boolean,
  createdAt: Date,
  updatedAt: Date
}
```

Indexes:

```js
{ code: 1 } unique
{ type: 1, active: 1 }
```

Seed:

| Type    | Subjects                                      |
| ------- | --------------------------------------------- |
| Main    | Math, Science, English, Hindi, Social Science |
| Extra   | Game, Moral Classes, Computer, Library        |
| Special | Yoga/PT, Extra Curriculum Activity            |

---

### 3.7 `curriculum_rules`

Weekly quota for a subject in a class level. Sections inherit the rule.

```ts
{
  _id: ObjectId,
  academicYear: string,          // "2026-27"
  classLevelId: ObjectId,
  subjectId: ObjectId,
  weeklyPeriods: number,
  maxPerDay: number,             // default 1 or 2
  firstPeriodEligible: boolean,  // main = true; extra = false
  fixedDayOfWeek?: 6,            // Saturday-only specials
  fixedPeriods?: number[],       // [1] or [7, 8]
  active: boolean,
  createdAt: Date,
  updatedAt: Date
}
```

Indexes:

```js
{ academicYear: 1, classLevelId: 1, subjectId: 1 } unique
{ academicYear: 1, classLevelId: 1 }
```

Seed defaults per section:

| Subject type              |     Weekly periods | First period eligible | Max/day |
| ------------------------- | -----------------: | :-------------------: | ------: |
| Main                      | 8/8/7/7/7 rotation |          ✅           |       2 |
| Extra                     |   2 each (8 total) |          ❌           |       1 |
| Yoga/PT                   |    1 (Saturday P1) |     ✅ (special)      |       1 |
| Extra Curriculum Activity | 2 (Saturday P7–P8) |          ❌           |       2 |

The sum must equal **48** for every class level, including Saturday specials.

---

### 3.8 `teaching_assignments`

Which teacher owns a subject in a section.

```ts
{
  _id: ObjectId,
  academicYear: string,
  teacherId: ObjectId,           // ref users, role=teacher
  subjectId: ObjectId,
  sectionId: ObjectId,
  weeklyPeriods: number,         // copied from curriculum rule
  source: "auto" | "manual",
  active: boolean,
  createdBy: ObjectId,
  updatedBy: ObjectId | null,
  createdAt: Date,
  updatedAt: Date
}
```

Indexes:

```js
{ academicYear: 1, sectionId: 1, subjectId: 1 } unique
{ academicYear: 1, teacherId: 1 }
{ academicYear: 1, subjectId: 1 }
```

Rules:

- One teacher per `(section, subject, academicYear)` in v1.
- Teacher must have the subject as main or be eligible for it as extra.
- Inactive sections/subjects cannot receive new assignments.
- Weekly load warnings are computed, not stored here.

---

### 3.9 `timetables`

A versioned weekly timetable.

```ts
{
  _id: ObjectId,
  academicYear: string,
  version: number,               // 1, 2, 3...
  status: "draft" | "published" | "archived",
  effectiveFrom: string,         // dateKey
  name?: string,
  createdBy: ObjectId,
  publishedBy?: ObjectId,
  publishedAt?: Date,
  validationSummary?: {
    hardConflicts: number,
    softWarnings: number,
    teacherLoadWarnings: number
  },
  generationMeta?: {
    seed: number,
    durationMs: number,
    attempts: number
  },
  notes?: string,
  createdAt: Date,
  updatedAt: Date
}
```

Indexes:

```js
{ academicYear: 1, version: 1 } unique
{ academicYear: 1, status: 1 }
// one published timetable per academic year
{ academicYear: 1 } unique, partialFilterExpression: { status: "published" }
```

Rules:

- Only one published version per academic year.
- Publishing archives the previous published version in one transaction/atomic sequence.
- Drafts can be deleted; published/archived versions are retained.

---

### 3.10 `timetable_slots`

The actual grid. One document per section × day × period.

```ts
{
  _id: ObjectId,
  timetableId: ObjectId,
  academicYear: string,
  sectionId: ObjectId,
  classLevelId: ObjectId,        // denormalized for fast filters
  dayOfWeek: 1 | 2 | 3 | 4 | 5 | 6,
  periodNo: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8,
  subjectId: ObjectId,
  teacherId?: ObjectId,          // optional for combined special activities
  room?: string,
  slotType: "main" | "extra" | "special" | "activity",
  label?: string,                // e.g. "Yoga/PT", "Club Activity"
  isFixed: boolean,              // Saturday specials and other locked slots
  createdAt: Date,
  updatedAt: Date
}
```

Indexes:

```js
// one section slot
{ timetableId: 1, sectionId: 1, dayOfWeek: 1, periodNo: 1 } unique

// one teacher slot (regular teaching only)
{ timetableId: 1, teacherId: 1, dayOfWeek: 1, periodNo: 1 }
  unique, partialFilterExpression: { teacherId: { $type: "objectId" } }

// query views
{ timetableId: 1, teacherId: 1, dayOfWeek: 1, periodNo: 1 }
{ timetableId: 1, sectionId: 1, dayOfWeek: 1, periodNo: 1 }
{ timetableId: 1, dayOfWeek: 1, periodNo: 1 }
```

Rules:

- 48 sections × 6 days × 8 periods = **2,304 slot documents** per timetable.
- Teacher conflict index prevents double-booking at the database level.
- Saturday P1, P7, P8 are `isFixed: true`.
- Special activity slots may omit `teacherId` if delivered as a combined group; supervision is managed separately in v1.
- `teacherId` on regular slots must reference an active teacher.

---

### 3.11 `teacher_attendance`

One record per teacher per school date.

```ts
{
  _id: ObjectId,
  teacherId: ObjectId,           // ref users
  dateKey: string,               // "2026-11-29"
  academicYear: string,
  status: "present" | "absent" | "late" | "half_day" | "leave" | "not_marked",
  checkInAt?: Date,
  checkOutAt?: Date,
  campusMinutes: number,         // check-out minus check-in, 0 if absent
  breakMinutes: number,          // official lunch/recess/prep breaks inside the window
  dutyMinutes: number,           // active duty = campusMinutes - breakMinutes
  shortDuty: boolean,            // dutyMinutes < requiredDutyMinutes
  source: "self" | "admin" | "system" | "leave",
  markedBy?: ObjectId,
  markedByName: string,          // snapshot for admin/office attribution
  note?: string,
  leaveRequestId?: ObjectId,
  locked: boolean,               // set after payroll/export, optional v1
  createdAt: Date,
  updatedAt: Date
}
```

Indexes:

```js
{ teacherId: 1, dateKey: 1 } unique
{ dateKey: 1, status: 1 }
{ academicYear: 1, dateKey: 1 }
{ teacherId: 1, dateKey: -1 }
```

Rules:

- `absent` and `leave` make the teacher unavailable for that day.
- `late` is still available after check-in.
- `half_day` availability is controlled by admin (default available for periods before the half-day cutoff; configurable).
- A status change to absent/leave triggers substitution recalculation for **remaining** periods.
- Active duty is recalculated from check-in/out minus official breaks; admin overrides win.
- Free periods count as active duty; official lunch/recess/prep breaks do not.
- The 6-hour target is active duty, not total campus presence (the campus day is 8 hours).
- Phase 3 policy: check-in opens at 07:00, the campus day runs 08:00–16:00, and arrivals after 08:15 are `late`.
- `calculateCampusDuty` caps campus presence at 480 minutes and deducts the official 10:30–11:00 and 13:00–14:30 break windows.
- Admin marking present/late/half-day without timestamps falls back to standard school times; a duty override with a note wins.

---

### 3.12 `leave_requests`

```ts
{
  _id: ObjectId,
  teacherId: ObjectId,
  academicYear: string,
  fromDateKey: string,
  toDateKey: string,
  type: "casual" | "sick" | "comp_off" | "other",
  reason: string,
  status: "pending" | "approved" | "rejected" | "cancelled",
  reviewedBy: ObjectId | null,
  reviewerName: string,
  reviewNote: string,
  reviewedAt: Date | null,
  createdAt: Date,
  updatedAt: Date
}
```

`calendarDays` and `workingDays` are computed on read; working days exclude Sundays and declared holidays.

Indexes:

```js
{ teacherId: 1, status: 1, fromDateKey: -1 }
{ status: 1, createdAt: 1 }
{ fromDateKey: 1, toDateKey: 1 }
{ academicYear: 1, status: 1, fromDateKey: 1 }
```

Rules:

- No overlapping pending/approved requests for the same teacher.
- Requests cannot start in the past, are capped at 30 calendar days, and only pending requests can be cancelled.
- Approving rejects a request whose start date is already in the past.
- Approving creates/updates `teacher_attendance` records with `status=leave` for each working date.
- Approved leave triggers cover generation for the affected periods.
- Historical approved leave cannot be hard-deleted.

---

### 3.13 `substitutions`

Date-specific coverage for a timetable slot.

```ts
{
  _id: ObjectId,
  dateKey: string,
  academicYear: string,
  timetableId: ObjectId,
  timetableSlotId: ObjectId,
  sectionId: ObjectId,
  dayOfWeek: 1..6,
  periodNo: 1..8,
  subjectId: ObjectId,
  absentTeacherId: ObjectId,
  substituteTeacherId: ObjectId | null,
  status: "pending" | "accepted" | "completed" | "missed" | "uncovered" | "self_study" | "combined" | "cancelled",
  reason: "teacher_absent" | "leave" | "manual" | "reassignment",
  assignedBy: "auto" | "admin",
  assignedByUserId: ObjectId | null,
  score: number | null,
  scoreBreakdown: {
    subjectMatch: number,
    freePeriods: number,
    substitutionsTaken: number,
    loadRatio: number,
    recencyPenalty: number,
    total: number
  } | null,
  candidateCount: number | null,
  notes: string,
  acceptedAt: Date | null,
  completedAt: Date | null,
  cancelledAt: Date | null,
  createdAt: Date,
  updatedAt: Date,
  // immutable display snapshots for history
  snapshot: {
    sectionCode: string,
    subjectName: string,
    absentTeacherName: string,
    substituteTeacherName: string
  }
}
```

Indexes:

```js
{ dateKey: 1, timetableSlotId: 1 } unique
{ dateKey: 1, substituteTeacherId: 1, periodNo: 1 }
{ dateKey: 1, status: 1 }
{ absentTeacherId: 1, dateKey: -1 }
{ substituteTeacherId: 1, dateKey: -1 }
{ academicYear: 1, dateKey: 1, status: 1 }
{ substituteTeacherId: 1, dateKey: 1, status: 1 }
```

Rules:

- Substitute cannot equal absent teacher.
- Substitute must be free in that period and not absent/on leave.
- Reassignment updates the same document and records audit history.
- Completed cover is immutable.
- Snapshots preserve names/codes if master data changes later.
- Idempotent creation: rerunning the engine upserts by `(dateKey, timetableSlotId)`.
- A `cancelled` row keeps the unique key and is revived by the upsert when the teacher is absent again.

---

### 3.14 `teacher_weekly_stats`

Cached workload per teacher per week, used by fairness and reports.

```ts
{
  _id: ObjectId,
  academicYear: string,
  weekStartKey: string,          // Monday dateKey
  teacherId: ObjectId,
  assignedPeriods: number,       // from published timetable
  substitutionPeriods: number,   // pending + accepted + completed covers
  completedSubstitutions: number,
  missedPeriods: number,         // slots missed due to absence/leave
  effectiveTeachingLoad: number, // assigned - missed + substitutionPeriods
  teachingMinutes: number,
  dutyMinutes: number,           // active duty only
  absentDays: number,
  leaveDays: number,
  freePeriods: number,           // 48 - assignedPeriods - substitutionPeriods
  fairnessScore: number,         // 0-100 headroom score, higher = more room
  computedAt: Date,
  createdAt: Date,
  updatedAt: Date
}
```

Indexes:

```js
{ weekStartKey: 1, teacherId: 1 } unique
{ academicYear: 1, weekStartKey: 1, fairnessScore: 1 }
{ teacherId: 1, weekStartKey: -1 }
```

Rules:

- Rebuilt from the published timetable + attendance + substitutions; never edited manually.
- `substitutionPeriods` counts pending, accepted, and completed cover.
- `freePeriods = 48 - assignedPeriods - substitutionPeriods` (floored at 0).
- `effectiveTeachingLoad = max(0, assignedPeriods - missedPeriods + substitutionPeriods)`.
- `fairnessScore = round(headroomRatio * 50 + (1 - substitutionRatio) * 50)`, where `headroomRatio = clamp((48 - effectiveTeachingLoad) / 12, 0, 1)` and `substitutionRatio = clamp(substitutionPeriods / 6, 0, 1)`.
- Rebuilt after leave/cover mutations and on demand from `GET /admin/substitutions/fairness`.

---

### 3.15 `school_settings`

Singleton configuration document.

```ts
{
  _id: ObjectId,
  key: "school",
  schoolName: string,
  academicYear: string,
  timezone: "Asia/Kolkata",
  workingDays: (1 | 2 | 3 | 4 | 5 | 6)[],
  dayStart: string,              // "08:00"
  dayEnd: string,                // "16:00"
  campusMinutesPerDay: number,   // 480 = 8 hours
  officialBreakMinutes: number,  // 120 = lunch + recess + prep breaks
  assemblyMinutes: number,
  periods: [
    { periodNo: 1, durationMinutes: 40 },
    { periodNo: 2, durationMinutes: 30 },
    ...
  ],
  lunch: { afterPeriod: 4, durationMinutes: 30 },
  attendanceCutoff: string,      // "08:15"
  requiredDutyMinutes: 360,
  maxPeriodsPerDay: 6,
  maxPeriodsPerWeek: 36,
  allowOverloadForSubstitution: false,
  allowGeneralCover: true,       // any free teacher can cover if no subject match
  fairnessWeights: {
    subjectMatch: 0.30,
    freePeriods: 0.25,
    substitutionsTaken: 0.20,
    loadRatio: 0.20,
    recency: 0.05
  },
  extraSubjectsPerWeek: 2,
  mainSubjectsStartDay: true,
  saturday: {
    yogaPeriod: 1,
    activityPeriods: [7, 8]
  },
  updatedBy: ObjectId,
  updatedAt: Date
}
```

Index:

```js
{
  key: 1;
}
unique;
```

Validation:

- Period durations sum to 250 minutes; lunch 30 minutes.
- `dayEnd - dayStart` must equal `campusMinutesPerDay` (480 minutes = 8 hours).
- `requiredDutyMinutes` (360) = `campusMinutesPerDay` - `officialBreakMinutes` (120).
- Working days must include Saturday for the special schedule.
- Weights must sum to 1.0.

---

### 3.16 `holidays`

```ts
{
  _id: ObjectId,
  dateKey: string,
  name: string,
  academicYear: string,
  createdBy: ObjectId | null,
  createdAt: Date,
  updatedAt: Date
}
```

Indexes:

```js
{
  dateKey: 1;
}
unique;
{
  academicYear: 1;
}
```

Phase 3 ships a simple holiday flag: holidays make the date non-working for attendance and are reflected in summary/month views. Holiday types, exam events, and timetable effects are added when the settings module lands.

---

### 3.17 `notifications`

```ts
{
  _id: ObjectId,
  userId: ObjectId,
  type:
    | "teacher_registered"
    | "teacher_approved"
    | "teacher_rejected"
    | "attendance_marked"
    | "substitution_assigned"
    | "substitution_accepted"
    | "substitution_uncovered"
    | "timetable_published"
    | "leave_decided"
    | "short_duty",
  title: string,
  body: string,
  data?: Record<string, unknown>,
  readAt?: Date,
  createdAt: Date,
  expiresAt: Date
}
```

Indexes:

```js
{ userId: 1, readAt: 1, createdAt: -1 }
{ expiresAt: 1 } TTL: 0
```

---

### 3.18 `audit_logs`

```ts
{
  _id: ObjectId,
  actorId: ObjectId,
  actorRole: "admin" | "teacher" | "system",
  action: string,                // "attendance.override", "timetable.publish"
  entityType: string,
  entityId?: ObjectId,
  before?: Record<string, unknown>,
  after?: Record<string, unknown>,
  requestId?: string,
  ip?: string,
  userAgent?: string,
  createdAt: Date
}
```

Indexes:

```js
{ createdAt: -1 }
{ actorId: 1, createdAt: -1 }
{ entityType: 1, entityId: 1, createdAt: -1 }
{ action: 1, createdAt: -1 }
```

Never store passwords, tokens, or full secrets in audit documents.

---

## 4. Index summary and why

| Collection             | Critical index                                         | Guards                               |
| ---------------------- | ------------------------------------------------------ | ------------------------------------ |
| `users`                | `email` unique                                         | duplicate accounts                   |
| `teacher_profiles`     | `userId` unique                                        | one profile per user                 |
| `teaching_assignments` | `(academicYear, sectionId, subjectId)` unique          | one owner per subject-section        |
| `timetable_slots`      | `(timetableId, sectionId, day, period)` unique         | one class per section slot           |
| `timetable_slots`      | `(timetableId, teacherId, day, period)` unique partial | no teacher double-booking            |
| `teacher_attendance`   | `(teacherId, dateKey)` unique                          | one attendance per teacher per day   |
| `leave_requests`       | `(teacherId, status, fromDateKey)`                     | fast own-request and overlap queries |
| `substitutions`        | `(dateKey, timetableSlotId)` unique                    | one cover per slot per day           |
| `teacher_weekly_stats` | `(weekStartKey, teacherId)` unique                     | one stat row per week                |
| `auth_sessions`        | `refreshTokenHash` unique                              | no duplicate session token           |
| `school_settings`      | `key` unique                                           | one settings document                |
| `holidays`             | `dateKey` unique                                       | one calendar entry per day           |

---

## 5. Denormalization and snapshots

| Where                  | What is copied                            | Why                                                   |
| ---------------------- | ----------------------------------------- | ----------------------------------------------------- |
| `timetable_slots`      | `classLevelId`, `teacherId`, `subjectId`  | Fast teacher/section/day queries                      |
| `substitutions`        | section code, subject name, teacher names | History survives renames/transfers                    |
| `teacher_weekly_stats` | workload totals                           | Fairness queries and charts without heavy aggregation |
| `audit_logs`           | before/after summaries                    | Explain overrides and disputes                        |

Keep copied fields immutable once the source is published, except where the service explicitly refreshes them.

---

## 6. Date, time, and period policy

- `dateKey`: `YYYY-MM-DD` computed in `Asia/Kolkata`.
- Week starts Monday; `weekStartKey` is the Monday date.
- `dayOfWeek`: 1 = Monday … 6 = Saturday.
- Period times are derived from `school_settings`; never hardcode in the client.
- Lunch is not a period and does not appear in `timetable_slots`.
- Attendance cutoff and duty minutes come from settings.
- Use a single shared `dateKey()` utility in `packages/shared`.

---

## 7. State enums (single source of truth)

```ts
export const USER_STATUSES = ["pending", "active", "suspended", "rejected"] as const;
export const ATTENDANCE_STATUSES = [
  "present",
  "absent",
  "late",
  "half_day",
  "leave",
  "not_marked",
] as const;
export const TIMETABLE_STATUSES = ["draft", "published", "archived"] as const;
export const SUBSTITUTION_STATUSES = [
  "pending",
  "accepted",
  "completed",
  "missed",
  "uncovered",
  "self_study",
  "combined",
  "cancelled",
] as const;
export const LEAVE_STATUSES = ["pending", "approved", "rejected", "cancelled"] as const;
```

All enums live in `packages/shared/src/constants` and are used by Mongoose, Zod, and the UI.

---

## 8. Seed data plan

| Data                 |                 Count | Notes                                                                         |
| -------------------- | --------------------: | ----------------------------------------------------------------------------- |
| Admin                |                     1 | Email/password from env; forced change on first login (recommended)           |
| Main subjects        |                     5 | Math, Science, English, Hindi, Social Science                                 |
| Extra subjects       |                     4 | Game, Moral Classes, Computer, Library                                        |
| Special subjects     |                     2 | Yoga/PT, Extra Curriculum Activity                                            |
| Class levels         |                    13 | Pre-Nursery → Class 10                                                        |
| Sections             |                    48 | Exact counts from the brief                                                   |
| Teachers             | 60 active + 4 pending | 12 active per main subject; demo names/emails; four approval-queue applicants |
| Curriculum rules     |         13 × 11 = 143 | Main + extra + Saturday special quotas per class level                        |
| Teaching assignments |  240 main + 192 extra | Every section covered (Phase 4)                                               |
| Timetable            |     1 draft/published | Optional; generated by the seed command (Phase 5)                             |
| Attendance           |     Six weeks + today | 2,280 history records plus today's demo mix; one teacher left unmarked        |
| Leave requests       |                     0 | Created through the teacher flow or Postman; not seeded                       |
| Substitutions        |                     0 | Generated by attendance/leave hooks or the admin board; not seeded            |
| Weekly stats         |                     0 | Rebuilt on demand from timetable + attendance + substitutions                 |

Seed command must be idempotent (`npm run seed` can run repeatedly without duplicates).

Phases 1–6 ship the admin, subjects, class levels, sections, 143 rules, 60 active plus 4 pending teachers, the attendance history, assignments, and the published timetable. Leave and cover rows are created by real workflows rather than the seed so their audit trail stays meaningful.

---

## 9. Data retention

| Data                              | Retention                                    |
| --------------------------------- | -------------------------------------------- |
| Attendance, substitutions, leaves | Academic year + 2 years                      |
| Audit logs                        | 2 years                                      |
| Read notifications                | 90 days (TTL)                                |
| Auth sessions                     | 7 days after expiry (TTL)                    |
| Draft timetables                  | 30 days after superseded                     |
| Archived published timetables     | Retained for history                         |
| Suspended users                   | Retained; anonymize only on explicit request |

Backups: MongoDB Atlas daily snapshots + monthly restore test.

---

## 10. Data invariants checklist

Use this list in service tests:

- [ ] One attendance record per teacher/date.
- [ ] One assignment per section/subject/year.
- [ ] One slot per section/day/period.
- [ ] No teacher in two sections at the same day/period.
- [ ] No substitution where substitute = absent teacher.
- [ ] No substitution for an inactive timetable.
- [ ] No cover assigned to an absent or on-leave teacher.
- [ ] One cover row per date/timetable slot; reruns and cancelled-row revival do not duplicate.
- [ ] No overlapping pending/approved leave for a teacher.
- [ ] Every section has 48 slots per published timetable.
- [ ] Every section has all 5 main subjects and all 4 extras.
- [ ] Extra subjects appear exactly twice/week.
- [ ] Saturday P1/P7/P8 are special.
- [ ] P1 Monday–Friday is a main subject.
- [ ] Weekly stats can be rebuilt to the same values.
