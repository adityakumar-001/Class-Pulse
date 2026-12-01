# 05 — API Map

> REST contract for the React panels. Versioned under `/api/v1`.
> Implementation will also produce `postman/classpulse.openapi.yaml` and a runnable Postman collection.

---

## 1. Conventions

| Topic | Convention |
| --- | --- |
| Base URL | `/api/v1` |
| Format | JSON only; `Content-Type: application/json` |
| Auth | `Authorization: Bearer <accessToken>` |
| Refresh | httpOnly, Secure, SameSite cookie at `/api/v1/auth` |
| Dates | `dateKey` = `YYYY-MM-DD` in `Asia/Kolkata`; timestamps = ISO 8601 UTC |
| Week | `weekStart` is a Monday date key |
| Pagination | `?page=1&limit=20`; `limit` max 100 |
| Sorting | `?sort=-createdAt` (prefix `-` = descending) |
| Search | `?q=sharma` |
| Filtering | Explicit query params per endpoint |
| Success | `{ "success": true, "data": ..., "meta"?: ... }` |
| Error | `{ "success": false, "error": { "code", "message", "details"? }, "requestId" }` |
| Idempotency | `Idempotency-Key` supported for timetable generation and cover generation |
| Versioning | Breaking changes require `/api/v2` |

### Common status codes

| Code | Meaning |
| --- | --- |
| 200 | OK |
| 201 | Created |
| 202 | Accepted (background job) |
| 204 | No content |
| 400 | Malformed request |
| 401 | Not authenticated / expired token |
| 403 | Authenticated but not allowed |
| 404 | Resource not found |
| 409 | Conflict (duplicate, already published, already covered) |
| 422 | Validation failed |
| 429 | Rate limited |
| 500 | Unexpected server error |

### Validation error example

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "details": [
      { "path": "email", "message": "Invalid email address" }
    ]
  },
  "requestId": "req_01J..."
}
```

---

## 2. Permission matrix

| Endpoint group | Admin | Teacher | Public |
| --- | :---: | :---: | :---: |
| `/auth/register/teacher` | — | — | ✅ |
| `/auth/login`, `/auth/refresh` | ✅ | ✅ | ✅ |
| `/auth/me` | ✅ | ✅ | — |
| `/public/*` | ✅ | ✅ | ✅ |
| `/admin/teachers/*` | ✅ | — | — |
| `/admin/assignments/*` | ✅ | — | — |
| `/admin/timetables/*` | ✅ | — | — |
| `/timetable` (read) | ✅ all | ✅ own/sections taught | — |
| `/admin/attendance/*` | ✅ | — | — |
| `/teacher/attendance/*` | — | ✅ own | — |
| `/admin/substitutions/*` | ✅ | — | — |
| `/teacher/substitutions/*` | — | ✅ own | — |
| `/teacher/leaves/*` | — | ✅ own | — |
| `/admin/leaves/*` | ✅ | — | — |
| `/admin/dashboard`, `/admin/reports/*` | ✅ | — | — |
| `/teacher/dashboard`, `/teacher/workload` | — | ✅ own | — |
| `/notifications/*` | ✅ own | ✅ own | — |
| `/admin/settings`, `/admin/holidays/*` | ✅ | — | — |
| `/admin/audit-logs` | ✅ | — | — |

Server-side checks are mandatory. A teacher can read only their own attendance, substitutions, leave, workload, and timetable; section timetable reads are limited to sections they teach or their class-teacher section.

---

## 2.1 Phase 2 implemented surface

> The sections below describe the full target contract. This table is the exact surface shipped in Phase 2 and is the source of truth for the current OpenAPI/Postman files.

### Auth, public, and profile

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Teacher self-registration with optional `mainSubjectId`, `experienceYears`, `preferredStages` |
| POST | `/auth/login` | Public | Email + password; returns access token and sets refresh cookie |
| POST | `/auth/refresh` | Cookie | Rotate the refresh session |
| POST | `/auth/logout` | Cookie | Revoke the session and clear cookies |
| GET | `/auth/me` | Auth | Current user |
| POST | `/auth/change-password` | Auth | Current + new password |
| GET | `/public/registration-options` | Public | Five main subjects, 13 class levels, four stages |
| GET | `/public/school-info` | Public | Academic year, period/duty summary |
| GET | `/profile` | Teacher | Own user + teacher profile |
| PATCH | `/profile` | Teacher | Update own name, phone, qualification, experience, address, emergency contact, bio, preferred stages |

### Admin

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/overview` | Live teacher counts, master-data counts, subject distribution, recent registrations |
| GET | `/admin/teachers?status=&search=&subjectId=&page=&limit=` | Teacher directory with pagination |
| POST | `/admin/teachers` | Create a teacher directly (active) |
| GET | `/admin/teachers/:id` | User + profile + assignments + weekly load |
| PATCH | `/admin/teachers/:id` | Update profile, main subject, extra-subject eligibility, stages |
| PATCH | `/admin/teachers/:id/status` | `active`, `suspended`, `rejected`; approval assigns an employee code |
| POST | `/admin/teachers/:id/reset-password` | Generate a one-time temporary password |
| DELETE | `/admin/teachers/:id` | Soft-deactivate (suspended, history retained) |
| GET | `/admin/catalog?academicYear=` | Subjects, class levels with sections, curriculum rules |
| PATCH | `/admin/subjects/:id` | Update name, short label, colour, stages, active |
| PATCH | `/admin/class-levels/:id` | Update name, section plan, active |
| POST | `/admin/sections` | Add a section to a class level |
| PATCH | `/admin/sections/:id` | Update room, capacity, class teacher, active |
| PATCH | `/admin/curriculum-rules/:id` | Update weekly periods and P1 eligibility |
| GET | `/admin/audit?page=&limit=&action=&entityType=` | Append-only admin audit trail |

### Auth-scoped catalog

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/catalog/subjects` | Active subjects |
| GET | `/catalog/class-levels` | Active class levels with sections |
| GET | `/catalog/sections` | Flat section list |

### Phase 2 audit actions

```text
teacher.created
teacher.updated
teacher.status.active
teacher.status.suspended
teacher.status.rejected
teacher.password_reset
teacher.deactivated
profile.updated
subject.updated
class_level.updated
section.created
section.updated
curriculum_rule.updated
```

---

## 2.2 Phase 3 implemented surface

> Phase 3 ships the attendance lifecycle on top of the Phase 2 contract. The table below is the exact surface now covered by the OpenAPI spec and Postman collection.

### Teacher self-service

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/teacher/attendance/today` | Teacher | Today's record, working-day/holiday context, and check-in/out availability |
| POST | `/teacher/attendance/check-in` | Teacher | Start the campus day; idempotent per teacher/date |
| POST | `/teacher/attendance/check-out` | Teacher | Close the campus day and calculate campus, break, and active-duty minutes |
| GET | `/teacher/attendance/summary?month=YYYY-MM` | Teacher | Month calendar, counts, duty totals, and compliance rate |
| GET | `/teacher/attendance?from=&to=&page=&limit=` | Teacher | Paginated history scoped to the signed-in teacher |

### Admin

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/admin/attendance?dateKey=&status=&search=&page=&limit=` | Admin | Daily board with virtual `not_marked` rows and summary counts |
| GET | `/admin/attendance/summary?dateKey=` | Admin | Full-roster counts plus working-day and holiday flags |
| PUT | `/admin/attendance/:teacherId` | Admin | Create, override, or clear one teacher's day |
| POST | `/admin/attendance/bulk` | Admin | Save up to 200 entries for one date |
| POST | `/admin/attendance/:teacherId/recalculate-duty` | Admin | Rebuild duty from stored check-in/out timestamps |
| GET | `/admin/attendance/export?from=&to=` | Admin | UTF-8 CSV attendance register |
| GET | `/admin/attendance/holidays?from=&to=` | Admin | Declared holidays in a range |
| POST | `/admin/attendance/holidays` | Admin | Declare a holiday |
| DELETE | `/admin/attendance/holidays/:id` | Admin | Remove a holiday |

`autoCover` is accepted on upsert and bulk requests for forward compatibility, but Phase 3 returns `substitutionsCreated: 0`; cover generation ships in Phase 6.

### Phase 3 audit actions

```text
attendance.present
attendance.absent
attendance.late
attendance.half_day
attendance.leave
attendance.not_marked
attendance.bulk
attendance.recalculated
holiday.created
holiday.deleted
```

---

## 2.3 Phase 4 implemented surface

> Phase 4 adds subject allocation and coverage on top of the attendance contract. The table below is covered by the OpenAPI spec and Postman collection.

### Admin

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/admin/assignments` | Admin | Workspace: 48 sections, 9 subjects, 432 assignments, 60 teacher loads, coverage, gaps, warnings |
| PUT | `/admin/assignments/:sectionId/:subjectId` | Admin | Manual assign, reassign, or clear (empty `teacherId`); validates eligibility and caps |
| POST | `/admin/assignments/auto-allocate` | Admin | Dry run (`apply: false`) or apply (`apply: true`) allocation with `scope` and `strategy` |

### Teacher

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/teacher/assignments` | Teacher | Own assignments grouped by class, weekly load, and subject breakdown |

Auto-allocation scopes are `main`, `extra`, and `all`; strategies are `replace` and `fill_gaps`. A dry run returns the full proposed plan, counts, coverage, loads, and warnings without writing.

### Phase 4 audit actions

```text
assignment.updated
assignment.cleared
assignment.auto_allocated
```

---

## 3. Auth

### `POST /auth/register/teacher`

Public teacher registration. Account is created as `pending`.

```json
{
  "name": "Ananya Sharma",
  "email": "ananya.sharma@example.com",
  "phone": "9876543210",
  "password": "StrongPass@123",
  "mainSubjectId": "66f...",
  "qualification": "M.Sc., B.Ed.",
  "experienceYears": 4
}
```

Response `201`:

```json
{
  "success": true,
  "data": {
    "user": { "id": "66f...", "name": "Ananya Sharma", "status": "pending", "role": "teacher" },
    "message": "Registration received. An admin must approve your account."
  }
}
```

Errors: `EMAIL_TAKEN`, `PHONE_TAKEN`, `INVALID_MAIN_SUBJECT`, `WEAK_PASSWORD`, `VALIDATION_ERROR`.

### `POST /auth/login`

```json
{ "email": "admin@classpulse.local", "password": "..." }
```

Response `200` sets the refresh cookie and returns:

```json
{
  "success": true,
  "data": {
    "accessToken": "eyJ...",
    "expiresIn": 900,
    "user": {
      "id": "66f...",
      "name": "School Admin",
      "role": "admin",
      "status": "active",
      "avatarUrl": null
    }
  }
}
```

Errors: `INVALID_CREDENTIALS`, `ACCOUNT_PENDING`, `ACCOUNT_REJECTED`, `ACCOUNT_SUSPENDED`, `ACCOUNT_LOCKED`, `RATE_LIMITED`.

Pending teachers receive a `403` with code `ACCOUNT_PENDING` and the rejection reason when applicable.

### Other auth endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/refresh` | Rotate refresh session, return a new access token |
| POST | `/auth/logout` | Revoke current session, clear cookie |
| POST | `/auth/logout-all` | Revoke all sessions for the current user |
| GET | `/auth/me` | Current user + teacher profile |
| PATCH | `/auth/me` | Update own name, phone, avatar URL |
| POST | `/auth/change-password` | Current password + new password |

---

## 4. Public catalog

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/public/registration-options` | Main subjects + class levels for the signup form |
| GET | `/public/school-info` | Name, logo, academic year, contact for the landing page |
| GET | `/public/holidays?year=2026` | Public holiday list (optional) |

Response for registration options:

```json
{
  "success": true,
  "data": {
    "mainSubjects": [
      { "id": "66f...", "name": "Math", "code": "MATH" }
    ],
    "classLevels": [
      { "id": "66f...", "name": "Class 6", "order": 8 }
    ]
  }
}
```

---

## 5. Admin — teachers

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/teachers` | List/filter teachers |
| GET | `/admin/teachers/:id` | Teacher detail, profile, assignments, weekly load |
| POST | `/admin/teachers` | Create a teacher directly |
| PATCH | `/admin/teachers/:id` | Update profile / main subject / extra eligibility |
| PATCH | `/admin/teachers/:id/status` | Approve, reject, suspend, reactivate |
| POST | `/admin/teachers/:id/reset-password` | Generate a temporary password |
| DELETE | `/admin/teachers/:id` | Soft-deactivate (history retained) |
| GET | `/admin/teachers/:id/workload?weekStart=` | Weekly workload detail |

### List query

```text
GET /admin/teachers?status=pending&search=sharma&subjectId=...&page=1&limit=20
```

### Status update

```json
{
  "status": "active",
  "note": "Documents verified."
}
```

For rejection, `note` is required. On approval, the server generates an employee ID and emits a notification.

### Teacher detail response shape

```json
{
  "success": true,
  "data": {
    "user": { "id": "...", "name": "...", "email": "...", "status": "active" },
    "profile": { "employeeId": "CP-2026-0012", "mainSubject": { "id": "...", "name": "Math" } },
    "assignments": [
      { "section": "6-A", "subject": "Math", "weeklyPeriods": 8 }
    ],
    "weeklyLoad": { "assignedPeriods": 36, "substitutionPeriods": 2, "freePeriods": 12 }
  }
}
```

---

## 6. Admin — subjects, classes, sections, curriculum

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/subjects` | List subjects (auth) |
| POST | `/admin/subjects` | Create subject |
| PATCH | `/admin/subjects/:id` | Update subject |
| GET | `/class-levels` | Class levels with sections (auth) |
| POST | `/admin/class-levels` | Create class level |
| PATCH | `/admin/class-levels/:id` | Update class level |
| GET | `/sections` | Sections with class level (auth) |
| POST | `/admin/sections` | Create section |
| PATCH | `/admin/sections/:id` | Update section |
| GET | `/admin/curriculum-rules?academicYear=` | Weekly quotas |
| POST | `/admin/curriculum-rules` | Create quota rule |
| PATCH | `/admin/curriculum-rules/:id` | Update quota rule |
| DELETE | `/admin/curriculum-rules/:id` | Deactivate quota rule |

Section creation is restricted by class-level capacity rules; the seeded data already has 48 sections.

---

## 7. Admin — teaching assignments

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/assignments` | List/filter assignments |
| POST | `/admin/assignments` | Create one assignment |
| POST | `/admin/assignments/bulk` | Replace assignments for a section/subject |
| PATCH | `/admin/assignments/:id` | Change teacher |
| DELETE | `/admin/assignments/:id` | Remove assignment |
| POST | `/admin/assignments/auto-allocate` | Auto-cover sections and balance load |
| GET | `/admin/assignments/coverage?academicYear=` | Missing subjects, duplicate coverage, load warnings |

### Auto-allocate request

```json
{
  "academicYear": "2026-27",
  "dryRun": true,
  "includeExtras": true
}
```

`dryRun: true` returns the proposed assignments without saving. The admin previews, then calls again with `dryRun: false`.

### Coverage response

```json
{
  "success": true,
  "data": {
    "sections": 48,
    "mainCoverage": { "covered": 236, "required": 240 },
    "extraCoverage": { "covered": 188, "required": 192 },
    "gaps": [
      { "section": "9-B", "subject": "Social Science", "reason": "NO_TEACHER" }
    ],
    "loadWarnings": [
      { "teacherId": "...", "teacher": "R. Verma", "weeklyPeriods": 38, "cap": 36 }
    ]
  }
}
```

---

## 8. Timetable

The timetable is versioned per academic year. Generation always writes a **draft**; publishing promotes one draft and archives the previously published version. Published versions are immutable, so slot edits and draft deletion are rejected once a timetable is published. The full generated grid is persisted on creation — 48 sections × 48 slots = **2,304** slot documents.

### Admin — generation and publishing

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/timetables?academicYear=` | List versions, published id, and current draft id |
| GET | `/admin/timetables/:id` | Metadata, validation report, and master-data references |
| GET | `/admin/timetables/:id/slots?sectionId=&teacherId=&dayOfWeek=` | Slot grid with section/subject/teacher references |
| POST | `/admin/timetables/generate` | Generate a draft synchronously |
| GET | `/admin/timetables/:id/validation` | Full validation report |
| PATCH | `/admin/timetables/:id/slots/:slotId` | Edit or swap one draft slot |
| POST | `/admin/timetables/:id/publish` | Publish a valid draft |
| DELETE | `/admin/timetables/:id` | Delete a draft and its slots |

### List response

```json
{
  "success": true,
  "data": {
    "academicYear": "2026-27",
    "publishedId": "...",
    "draftId": null,
    "items": [
      {
        "id": "...",
        "version": 2,
        "status": "published",
        "effectiveFrom": "2026-12-01",
        "slotCount": 2304,
        "sectionCount": 48,
        "validationSummary": { "hardConflicts": 0, "softWarnings": 0, "teacherLoadWarnings": 0 },
        "generationMeta": { "seed": 20261130, "durationMs": 941, "attempts": 1 }
      }
    ]
  }
}
```

### Generate request

```json
{
  "academicYear": "2026-27",
  "effectiveFrom": "2026-12-01",
  "seed": 42,
  "replaceDraftId": null,
  "name": "Timetable v3"
}
```

- `academicYear` defaults to the current academic year.
- `seed` is optional and makes generation deterministic.
- `replaceDraftId` replaces a specific draft; otherwise the current academic-year draft is replaced.
- Generation loads a fresh scheduling snapshot, validates the resulting grid before writing, and returns `201` only after persistence succeeds.

Response `201` (`TimetableGenerateResult`):

```json
{
  "success": true,
  "data": {
    "timetable": {
      "id": "...",
      "version": 3,
      "status": "draft",
      "effectiveFrom": "2026-12-01",
      "validationSummary": { "hardConflicts": 0, "softWarnings": 0, "teacherLoadWarnings": 0 },
      "generationMeta": { "seed": 42, "durationMs": 912, "attempts": 1 }
    },
    "validation": {
      "publishable": true,
      "hardConflicts": [],
      "softWarnings": [],
      "teacherLoads": [{ "periods": 36, "weeklyCap": 36, "maxDayLoad": 7 }],
      "summary": {
        "hardConflicts": 0,
        "softWarnings": 0,
        "teacherLoadWarnings": 0,
        "totalSlots": 2304,
        "placedSlots": 2304,
        "coveredSections": 48,
        "totalSections": 48,
        "teacherCount": 60
      }
    },
    "counts": {
      "slots": 2304,
      "sections": 48,
      "teachers": 60,
      "durationMs": 912,
      "attempts": 1,
      "seed": 42
    }
  }
}
```

Generation is synchronous; there is no queued/`202` path. Failures return `400`/`409` and nothing partial is stored.

### Slot edit and swap

```json
{
  "subjectId": "...",
  "teacherId": "...",
  "room": "R-204",
  "label": "Reading circle"
}
```

Send `swapWithSlotId` to swap two periods inside the same section:

```json
{ "swapWithSlotId": "..." }
```

Swaps validate teacher availability on both sides, temporarily release both teachers to avoid the unique teacher/period index, and rewrite the two slots. The response is `{ slot, validation }` so the UI can refresh the conflict panel immediately.

### Publish request

```json
{
  "confirmSoftWarnings": true,
  "effectiveFrom": "2026-12-01"
}
```

- Publishing requires `publishable: true` (zero hard conflicts).
- Soft warnings require `confirmSoftWarnings: true`; without it the API returns `409 PUBLISH_CONFIRM_REQUIRED`.
- Publishing archives the previously published version and returns `{ timetable, archivedTimetableId, validation }`.
- Publishing an already-published version returns `409 ALREADY_PUBLISHED`; deleting a published version returns `409 PUBLISH_CONFLICT`.

Errors: `TIMETABLE_NOT_PUBLISHABLE`, `PUBLISH_CONFIRM_REQUIRED`, `PUBLISH_CONFLICT`, `ALREADY_PUBLISHED`, `TIMETABLE_NOT_FOUND`, `INVALID_ACADEMIC_YEAR`, `NO_TEACHING_ASSIGNMENTS`.

### Read timetable

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/timetable?sectionId=&teacherId=&dayOfWeek=` | Published timetable, role-scoped |
| GET | `/timetable/today` | Today's published periods for the signed-in user |
| GET | `/timetable/section/:sectionId` | Published section week view |
| GET | `/teacher/timetable` | Own published weekly timetable |
| GET | `/teacher/timetable/today` | Own published day view |

All read endpoints resolve the current academic year's **published** timetable and never expose drafts. Teachers can read only their own timetable or sections they teach; admin scoped reads are unrestricted. Responses contain `{ timetable, slots, sections, subjects }` (or `{ timetable, dateKey, dayOfWeek, slots }` for today).

---

## 9. Attendance

### Teacher self-service

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/teacher/attendance/check-in` | Start the 8-hour campus day; idempotent per date |
| POST | `/teacher/attendance/check-out` | End campus day; calculates campus + active duty minutes |
| GET | `/teacher/attendance/today` | Today's status and timer |
| GET | `/teacher/attendance?from=&to=&page=` | Own attendance history |
| GET | `/teacher/attendance/summary?month=2026-11` | Own monthly summary |

Check-in response:

```json
{
  "success": true,
  "data": {
    "record": {
      "id": "66f...",
      "teacherId": "66f...",
      "dateKey": "2026-11-30",
      "academicYear": "2026-27",
      "status": "present",
      "checkInAt": "2026-11-30T02:32:00.000Z",
      "checkOutAt": null,
      "campusMinutes": 0,
      "breakMinutes": 0,
      "dutyMinutes": 0,
      "shortDuty": true,
      "source": "self",
      "markedBy": null,
      "markedByName": null,
      "note": "",
      "createdAt": "2026-11-30T02:32:00.000Z",
      "updatedAt": "2026-11-30T02:32:00.000Z"
    },
    "alreadyCheckedIn": false,
    "serverTime": "2026-11-30T02:32:00.000Z"
  }
}
```

Check-in opens at 07:00, the campus day runs 08:00–16:00, and arrivals after 08:15 are marked `late`. Self check-in is rejected on holidays, approved leave, and after suspension.

Errors: `OUTSIDE_SCHOOL_HOURS`, `ON_LEAVE`, `NOT_CHECKED_IN`, `TEACHER_NOT_FOUND`, `ATTENDANCE_NOT_FOUND`, `RATE_LIMITED`.

### Admin

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/attendance?dateKey=&status=&search=&page=` | Daily board |
| GET | `/admin/attendance/summary?dateKey=` | Counts by status |
| PUT | `/admin/attendance/:teacherId` | Create/override attendance |
| POST | `/admin/attendance/bulk` | Bulk mark a date |
| POST | `/admin/attendance/:teacherId/recalculate-duty` | Recompute from timestamps |
| GET | `/admin/attendance/export?from=&to=&format=csv` | CSV export |
| GET | `/admin/attendance/holidays?from=&to=` | Declared holidays in a range |
| POST | `/admin/attendance/holidays` | Declare a holiday |
| DELETE | `/admin/attendance/holidays/:id` | Remove a holiday |

Override request:

```json
{
  "dateKey": "2026-11-29",
  "status": "absent",
  "note": "No information received.",
  "autoCover": true
}
```

`autoCover` is accepted but currently returns `substitutionsCreated: 0` and `uncoveredSlots: 0`; the substitution engine ships in Phase 6. The response always includes both fields so the contract stays stable.

### Bulk request

```json
{
  "dateKey": "2026-11-29",
  "entries": [
    { "teacherId": "...", "status": "present" },
    { "teacherId": "...", "status": "absent", "note": "Sick leave" }
  ],
  "autoCover": true
}
```

---

## 10. Leave

### Teacher

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/teacher/leaves` | Submit leave request |
| GET | `/teacher/leaves?status=&page=` | Own requests |
| PATCH | `/teacher/leaves/:id/cancel` | Cancel a pending request |

```json
{
  "fromDateKey": "2026-12-02",
  "toDateKey": "2026-12-03",
  "type": "sick",
  "reason": "Viral fever"
}
```

### Admin

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/leaves?status=&teacherId=&from=&to=` | Review queue |
| PATCH | `/admin/leaves/:id` | Approve/reject |

```json
{ "status": "approved", "reviewNote": "Approved. Get well soon." }
```

Approval creates attendance `leave` records and runs cover generation for affected dates. Response includes a coverage summary.

Errors: `LEAVE_OVERLAP`, `INVALID_DATE_RANGE`, `LEAVE_ALREADY_REVIEWED`, `CANNOT_APPROVE_PAST_DATE`.

---

## 11. Substitutions

### Admin

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/substitutions?dateKey=&status=&teacherId=&sectionId=` | List cover |
| GET | `/admin/substitutions/summary?dateKey=` | Covered / uncovered / pending counts |
| POST | `/admin/substitutions/generate` | Recalculate cover for a date |
| PATCH | `/admin/substitutions/:id` | Reassign, cancel, mark self-study, allow overload |
| GET | `/admin/substitutions/export?dateKey=&format=csv` | Export |

Generate request:

```json
{ "dateKey": "2026-11-29", "teacherId": null, "force": false }
```

Response:

```json
{
  "success": true,
  "data": {
    "dateKey": "2026-11-29",
    "created": 6,
    "reassigned": 1,
    "uncovered": 0,
    "substitutions": [
      {
        "id": "...",
        "periodNo": 3,
        "section": "6-B",
        "subject": "Science",
        "substitute": { "id": "...", "name": "R. Verma" },
        "score": 0.83,
        "reason": "same_subject + highest_free_periods"
      }
    ]
  }
}
```

Reassign request:

```json
{
  "substituteTeacherId": "...",
  "allowOverload": true,
  "notes": "Only available Physics teacher."
}
```

### Teacher

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/teacher/substitutions?from=&to=&status=` | Own cover assignments |
| POST | `/teacher/substitutions/:id/accept` | Acknowledge |
| POST | `/teacher/substitutions/:id/decline` | Decline with reason |
| POST | `/teacher/substitutions/:id/complete` | Mark class completed |

Errors: `SUBSTITUTION_NOT_FOUND`, `NOT_ASSIGNED_TO_YOU`, `ALREADY_ACCEPTED`, `SUBSTITUTION_CANCELLED`, `TEACHER_UNAVAILABLE`.

---

## 12. Dashboards

### `GET /admin/dashboard?dateKey=`

```json
{
  "success": true,
  "data": {
    "dateKey": "2026-11-29",
    "attendance": {
      "totalTeachers": 60,
      "present": 52,
      "absent": 3,
      "onLeave": 2,
      "late": 2,
      "notMarked": 1
    },
    "coverage": {
      "classesToday": 384,
      "covered": 381,
      "uncovered": 3,
      "pendingAcceptance": 5
    },
    "pendingApprovals": 4,
    "pendingLeaves": 2,
    "shortDutyToday": 1,
    "weeklyFairness": {
      "averagePeriods": 36,
      "maxPeriods": 36,
      "minPeriods": 36,
      "overloadedTeachers": 0
    },
    "activity": []
  }
}
```

### `GET /teacher/dashboard`

```json
{
  "success": true,
  "data": {
    "dateKey": "2026-11-29",
    "attendance": {
      "status": "present",
      "checkInAt": "...",
      "campusMinutes": 95,
      "breakMinutes": 20,
      "dutyMinutes": 75,
      "requiredDutyMinutes": 360
    },
    "nextClass": { "periodNo": 3, "section": "6-B", "subject": "Science", "room": "204" },
    "todayPeriods": 6,
    "substitutionsToday": 1,
    "weeklyLoad": { "assignedPeriods": 36, "substitutionPeriods": 2, "freePeriods": 10 },
    "pendingSubstitutionAcceptance": 1,
    "notificationsUnread": 2
  }
}
```

---

## 13. Reports

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/reports/attendance?from=&to=&teacherId=` | Attendance trend + summary |
| GET | `/admin/reports/workload?weekStart=` | Per-teacher assigned/effective/free periods |
| GET | `/admin/reports/substitutions?from=&to=` | Cover counts, fairness distribution |
| GET | `/admin/reports/coverage?academicYear=` | Section-subject coverage |
| GET | `/admin/reports/duty?from=&to=` | 6-hour active-duty compliance |
| GET | `/admin/reports/fairness?weekStart=` | Fairness score + explanation |
| GET | `/teacher/workload?weekStart=` | Own weekly load |
| GET | `/teacher/reports/attendance?month=` | Own attendance summary |

CSV export: add `&format=csv`; response is `text/csv` with a download filename.

---

## 14. Notifications

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/notifications?unreadOnly=true&page=1` | Current user's notifications |
| GET | `/notifications/unread-count` | Badge count |
| PATCH | `/notifications/:id/read` | Mark one read |
| POST | `/notifications/read-all` | Mark all read |

---

## 15. Settings and holidays

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/settings` | School/period/fairness settings |
| PATCH | `/admin/settings` | Update settings (audited) |
| GET | `/holidays?year=2026` | Holiday list (auth) |
| POST | `/admin/holidays` | Create holiday |
| PATCH | `/admin/holidays/:id` | Update holiday |
| DELETE | `/admin/holidays/:id` | Remove holiday |

Settings updates that affect periods or working days require a new timetable draft; the API returns `TIMETABLE_REGEN_REQUIRED` if a published timetable is active.

---

## 16. Audit and health

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/audit-logs?action=&entityType=&from=&to=` | Audit trail |
| GET | `/health` | Liveness |
| GET | `/ready` | Readiness + DB ping |

---

## 17. Socket.IO events

Connection:

```ts
const socket = io("/", {
  auth: { token: accessToken },
  transports: ["websocket", "polling"]
});
```

Rooms:

- `user:{userId}` — personal notifications.
- `role:admin` — admin live feed.

| Event | Payload | Room |
| --- | --- | --- |
| `teacher:registered` | `{ teacherId, name, createdAt }` | `role:admin` |
| `attendance:marked` | `{ teacherId, dateKey, status, updatedBy }` | `role:admin` + `user:{teacherId}` |
| `substitution:assigned` | `{ substitutionId, dateKey, periodNo, section, subject }` | `user:{substituteId}` + `role:admin` |
| `substitution:accepted` | `{ substitutionId, teacherId }` | `role:admin` |
| `substitution:uncovered` | `{ dateKey, slotId, section, periodNo }` | `role:admin` |
| `timetable:generation-progress` | `{ jobId, progress, stage }` | `role:admin` |
| `timetable:generation-complete` | `{ jobId, timetableId, publishable }` | `role:admin` |
| `timetable:published` | `{ timetableId, version, effectiveFrom }` | all authenticated |
| `leave:decided` | `{ leaveId, status }` | `user:{teacherId}` |
| `notification:new` | `{ notificationId, type, title }` | `user:{userId}` |
| `server:error` | `{ code, message }` | sender only |

Realtime payloads are minimal. Clients invalidate TanStack Query keys and refetch authoritative data.

---

## 18. Rate limits

| Endpoint group | Shipped limit |
| --- | --- |
| Login | 10 requests / 15 min / IP |
| Registration | 10 requests / hour / IP |
| Refresh | 120 requests / 15 min / IP |
| General API | 600 requests / 15 min / IP |

Account lockout after repeated failures and the tighter timetable/cover/export limits remain on the Phase 4–8 roadmap.

Return `429` with `Retry-After`.

---

## 19. Stable error codes

```text
VALIDATION_ERROR
UNAUTHENTICATED
TOKEN_EXPIRED
FORBIDDEN
NOT_FOUND
EMAIL_TAKEN
PHONE_TAKEN
WEAK_PASSWORD
INVALID_CREDENTIALS
ACCOUNT_PENDING
ACCOUNT_REJECTED
ACCOUNT_SUSPENDED
ACCOUNT_LOCKED
RATE_LIMITED
ALREADY_CHECKED_IN
NOT_CHECKED_IN
OUTSIDE_SCHOOL_HOURS
ON_LEAVE
ATTENDANCE_ALREADY_MARKED
TEACHER_NOT_FOUND
ATTENDANCE_NOT_FOUND
HOLIDAY_EXISTS
HOLIDAY_NOT_FOUND
LEAVE_OVERLAP
INVALID_DATE_RANGE
LEAVE_ALREADY_REVIEWED
NO_TEACHING_ASSIGNMENTS
COVERAGE_GAP
TEACHER_OVER_CAP
TEACHER_DOUBLE_BOOKED
TIMETABLE_NOT_PUBLISHABLE
ALREADY_PUBLISHED
PUBLISH_CONFLICT
SUBSTITUTION_NOT_FOUND
NOT_ASSIGNED_TO_YOU
ALREADY_ACCEPTED
SUBSTITUTION_CANCELLED
TEACHER_UNAVAILABLE
TIMETABLE_REGEN_REQUIRED
INTERNAL_ERROR
```

---

## 20. Contract deliverables (implementation phase)

- `postman/classpulse.openapi.yaml` — OpenAPI 3.1 source of truth.
- `postman/ClassPulse.postman_collection.json` — runnable auth, admin, and teacher flows.
- `postman/ClassPulse.local.postman_environment.json` — local base URL + test accounts (no real secrets).
- `postman/ClassPulse.staging.postman_environment.json` — staging variables using Postman secrets.
- Contract tests for every endpoint in the collection.
- This API map updated whenever behavior changes.
