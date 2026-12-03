# 01 — Workflows

> How the system is used, end to end. These flows drive API, UI, and test design.

---

## 1. System context

```mermaid
flowchart LR
    Admin[Admin] -->|HTTPS| AdminUI[React Admin Panel]
    Teacher[Teacher] -->|HTTPS| TeacherUI[React Teacher Panel]

    AdminUI -->|REST + cookie auth| API[Express API]
    TeacherUI -->|REST + cookie auth| API

    API --> DB[(MongoDB)]
    API --> Scheduler[Timetable + Fairness Engine]
    API <--> Realtime[Socket.IO Server]

    Realtime -->|live events| AdminUI
    Realtime -->|live events| TeacherUI
```

**One common server** exposes `/api/v1` and Socket.IO. Both React panels are separate route trees in the same client application (or two builds sharing a design system), connected to the same API and database.

---

## 2. Teacher onboarding and approval

```mermaid
sequenceDiagram
    autonumber
    actor T as Teacher
    participant UI as Teacher Portal
    participant API as API Server
    participant DB as MongoDB
    participant AD as Admin Panel
    participant RT as Socket.IO

    T->>UI: Open registration form
    T->>UI: Name, email, phone, main subject, qualification, password
    UI->>API: POST /api/v1/auth/register/teacher
    API->>API: Validate input, hash password
    API->>DB: Create User(status=pending) + TeacherProfile
    API->>RT: emit teacher:registered
    RT-->>AD: New approval request
    API-->>UI: 201 Created (pending approval)

    AD->>API: GET /api/v1/admin/teachers?status=pending
    AD->>API: PATCH /api/v1/admin/teachers/:id/status {status: active}
    API->>DB: Activate account, generate employeeId
    API->>RT: emit notification:new to teacher
    API-->>AD: Updated teacher

    T->>UI: Login
    UI->>API: POST /api/v1/auth/login
    API-->>UI: Session cookie + role
    UI->>UI: Redirect to /teacher
```

### Rules

- Duplicate email is rejected.
- Pending/rejected/suspended accounts cannot access dashboards.
- Rejection requires a note; the teacher sees the reason on the pending screen.
- Approval does not automatically assign a subject/sections; that is a separate admin step.

---

## 3. Admin subject assignment

```mermaid
flowchart TD
    A[Admin opens Assignments] --> B[Select teacher]
    B --> C[Select main subject: Math/Science/English/Hindi/Social Science]
    C --> D[Select sections manually or run Auto-allocate]
    D --> E[Optional: extra-subject eligibility]
    E --> F{Weekly load and daily caps OK?}
    F -- No --> G[Show warning and suggested sections]
    G --> D
    F -- Yes --> H[Save teaching assignments]
    H --> I[Run coverage check]
    I --> J{Every section has all 5 main subjects?}
    J -- No --> K[Coverage gap panel]
    K --> B
    J -- Yes --> L[Generate timetable draft]
    L --> M[Validate hard rules]
    M --> N{Conflicts?}
    N -- Yes --> O[Show conflict list / regenerate]
    O --> L
    N -- No --> P[Admin preview]
    P --> Q[Publish timetable version]
    Q --> R[Notify affected teachers]
```

### Coverage rule

A teaching assignment is the tuple `(section, subject, teacher, academicYear)`. For every section, all five main subjects must have exactly one teacher before publishing. Extra subjects need one eligible teacher per `(section, subject)` as well.

---

## 4. Daily attendance — admin path

```mermaid
flowchart TD
    A[Admin opens Attendance] --> B[Choose date; default today]
    B --> C[Load all active teachers + today's status]
    C --> D[Admin reviews present / absent / late / leave / not marked]
    D --> E{Change a status?}
    E -- No --> F[View summary and depart]
    E -- Yes --> G[Choose new status and optional note]
    G --> H{Status = absent or leave?}
    H -- No --> I[Save attendance; recalculate duty]
    H -- Yes --> J[Save attendance; teacher unavailable today]
    J --> K[Find published timetable slots for remaining periods]
    K --> L[Rank eligible free teachers by fairness score]
    L --> M{At least one candidate?}
    M -- Yes --> N[Create substitution for each affected period]
    N --> O[Notify substitute, absent teacher, admin]
    M -- No --> P[Mark slot UNCOVERED]
    P --> Q[Alert admin with options]
    Q --> R[Admin reassigns or approves self-study/combined class]
    O --> S[Update weekly stats]
    R --> S
    I --> S
```

### Important timing behavior

- If absence is marked **before** the affected period, that period is included.
- If marked **during or after** a period, only **future** periods are substituted.
- Admin can undo an absence; pending substitutions are cancelled and audited.
- If a substitute is also absent later, the system reassigns that slot.

---

## 5. Daily attendance — teacher path

```mermaid
flowchart TD
    A[Teacher opens dashboard] --> B{Logged in and active?}
    B -- No --> L[Login / pending screen]
    B -- Yes --> C[See today's duty card]
    C --> D{Checked in?}
    D -- No --> E[Check in]
    E --> F[Status present or late based on cutoff]
    F --> G[Timer and today's schedule]
    D -- Yes --> G
    G --> H[Teach / view substitutions]
    H --> I[Check out at end of campus day]
    I --> J{Active duty >= 6 hours?}
    J -- Yes --> K[Compliant]
    J -- No --> M[Short-duty flag for admin]
```

### Attendance source of truth

- Teacher self check-in/out creates an event for the **8-hour campus day**.
- Active duty = campus time minus official lunch/recess/prep breaks. Free periods count as active duty.
- Admin can override the final status and duty minutes.
- A teacher who does not check in by the cutoff appears as `not_marked`, not automatically absent, until the admin or end-of-day job resolves it.
- Approved leave creates `leave` records automatically.

---

## 6. Absence and fair substitution

```mermaid
sequenceDiagram
    autonumber
    actor AD as Admin
    participant API as API Server
    participant Fair as Fairness Engine
    participant DB as MongoDB
    participant RT as Socket.IO
    actor S as Substitute Teacher

    AD->>API: Mark Teacher A absent (today)
    API->>DB: Save attendance + load affected slots
    API->>Fair: Assign substitutes for remaining slots
    Fair->>DB: Load free teachers and weekly stats
    Fair->>Fair: Hard filters + weighted score
    Fair->>DB: Create substitutions (pending) + snapshots
    API->>DB: Update weekly stats
    API->>RT: emit substitution:assigned
    RT-->>S: "You are covering 6-B Science, P3"
    RT-->>AD: Coverage summary
    S->>API: Accept substitution
    API->>DB: status = accepted
    API->>RT: emit substitution:accepted
    S->>API: Mark completed after class
    API->>DB: status = completed
```

### Fairness intent

A teacher who has had **more free periods** and **fewer substitutions** this week is a stronger candidate. A teacher who was absent earlier in the week has a lower accumulated load and may be chosen later in the week when present, which helps equalize total weekly work. A teacher is never assigned on an absent day.

### Fallback order

1. Same main subject, free, under target.
2. Any eligible teacher, free, under target.
3. Teacher above target only if admin allows overload.
4. No candidate → `UNCOVERED`; admin decides.
5. Admin override always possible with a reason.

---

## 7. Leave request flow

```mermaid
flowchart TD
    A[Teacher submits leave request] --> B[Select dates, type, reason]
    B --> C[Status pending]
    C --> D[Admin reviews]
    D --> E{Decision}
    E -- Reject --> F[Teacher notified with note]
    E -- Approve --> G[Create/update attendance as leave for dates]
    G --> H[Find affected timetable slots]
    H --> I[Run substitution engine per date]
    I --> J[Notify teacher and substitutes]
    F --> K[End]
    J --> K
```

### Rules

- Overlapping approved/pending requests are blocked.
- Admin can approve partially (specific days) in a later version; v1 approves or rejects the whole range.
- Approved leave in the past cannot be deleted; it can be corrected with an audit note.

---

## 8. Weekly timetable generation and publishing

```mermaid
flowchart TD
    A[Admin opens Timetable] --> B[Select academic year + effective date]
    B --> C[Generate draft]
    C --> D[Load master data and quotas]
    D --> E[Place fixed slots: Saturday P1/P7/P8, lunch boundaries]
    E --> F[Place extra subjects twice per section]
    F --> G[Place main subjects with P1 rule]
    G --> H[Check teacher conflicts, caps, and rooms]
    H --> I{Hard conflicts?}
    I -- Yes --> J[Local repair / regenerate]
    J --> H
    I -- No --> K[Save draft version]
    K --> L[Admin reviews section and teacher views]
    L --> M{Approve?}
    M -- No --> N[Edit slots manually or regenerate]
    N --> H
    M -- Yes --> O[Publish]
    O --> P[Archive previous version]
    P --> Q[Notify teachers and update dashboards]
```

### Versioning

- Draft versions are editable and invisible to teachers.
- Publishing archives the previous published version.
- The published version is used for daily schedules and substitutions.
- A later change creates a new version effective from a selected date; historical substitutions keep snapshots of the original data.

---

## 9. Admin daily operating rhythm

```mermaid
timeline
    title A typical school day (illustrative; bell times from settings)
    07:45 : Review not-marked teachers
          : Check substitute coverage
    08:00 : Campus day begins / assembly
    08:20 : Period 1 starts
    10:30 : Lunch break
    13:00 : Last period
    14:00 : Review active-duty progress
          : Resolve uncovered slots
    16:00 : Campus day ends
          : Weekly fairness snapshot
```

---

## 10. Teacher daily operating rhythm

```mermaid
timeline
    title Teacher day (illustrative; bell times from settings)
    07:50 : Check in for 8-hour campus day
    08:00 : View today's schedule
    08:20 : Period 1
    10:30 : Lunch / official break
    13:00 : Last class
    15:50 : Check out
    16:00 : 6 active-duty hours complete
```

---

## 11. State machines

### User / teacher account

```mermaid
stateDiagram-v2
    [*] --> pending: self-register
    pending --> active: admin approves
    pending --> rejected: admin rejects
    active --> suspended: admin suspends
    suspended --> active: admin reactivates
    rejected --> pending: admin reopens
    active --> [*]: deactivated
```

### Teacher attendance (per date)

```mermaid
stateDiagram-v2
    [*] --> not_marked
    not_marked --> present: check-in / admin mark
    not_marked --> late: check-in after cutoff
    not_marked --> leave: approved leave
    not_marked --> absent: admin mark / auto close
    present --> half_day: admin override
    late --> half_day: admin override
    present --> present: check-out
    late --> present: check-out
    present --> short_duty: < 360 min
    late --> short_duty: < 360 min
```

### Timetable

```mermaid
stateDiagram-v2
    [*] --> draft: generate
    draft --> validating: validate
    validating --> draft: conflicts found
    validating --> published: publish
    published --> archived: new version published
    archived --> [*]
```

### Substitution

```mermaid
stateDiagram-v2
    [*] --> pending: auto-assigned
    pending --> accepted: teacher accepts
    pending --> reassigned: admin changes
    pending --> cancelled: absence undone
    accepted --> completed: class done
    accepted --> missed: teacher unavailable
    missed --> pending: reassign
    pending --> uncovered: no candidate
    uncovered --> pending: admin override
    uncovered --> self_study: admin fallback
    uncovered --> combined: admin fallback
    reassigned --> pending
    completed --> [*]
    self_study --> [*]
    combined --> [*]
    cancelled --> [*]
```

### Leave request

```mermaid
stateDiagram-v2
    [*] --> pending: submit
    pending --> approved: admin approves
    pending --> rejected: admin rejects
    pending --> cancelled: teacher cancels
    approved --> [*]
    rejected --> [*]
    cancelled --> [*]
```

---

## 12. Failure and recovery flows

| Failure                               | System behavior                                     | Recovery                                        |
| ------------------------------------- | --------------------------------------------------- | ----------------------------------------------- |
| API down                              | UI shows retry state; cached last data if available | Retry; no silent failure                        |
| Socket disconnected                   | Polling fallback every 30s + reconnect banner       | Auto-reconnect with backoff                     |
| No substitute                         | Slot marked `UNCOVERED`; admin alerted              | Admin override, combine class, or self-study    |
| Timetable generation timeout          | Draft job returns partial status                    | Retry with fewer sections or adjust constraints |
| Duplicate check-in                    | Idempotent; returns existing attendance             | No duplicate record                             |
| Attendance edited after substitutions | Only future periods recalculated                    | Admin sees audit trail                          |
| Teacher deleted with history          | Soft-delete/suspend; history retained               | Reassign active duties                          |
| MongoDB transaction unavailable       | Use atomic updates + compensation job               | Reconciliation report                           |

---

## 13. Cross-panel realtime events

| Event                    | Emitted when      | Admin panel           | Teacher panel          |
| ------------------------ | ----------------- | --------------------- | ---------------------- |
| `teacher:registered`     | New registration  | Pending badge + toast | —                      |
| `attendance:marked`      | Status changed    | Refresh board         | Own status updated     |
| `substitution:assigned`  | Auto/manual cover | Coverage feed         | New substitution alert |
| `substitution:accepted`  | Teacher accepts   | Status updated        | Confirmation           |
| `substitution:uncovered` | No candidate      | Critical alert        | —                      |
| `timetable:published`    | Version published | Version info          | New schedule           |
| `leave:decided`          | Admin decision    | —                     | Decision alert         |
| `notification:new`       | Any notification  | Badge                 | Badge                  |
