# 06 — UI Map & Design System

> A calm, premium control room for a busy school — not a generic admin template.
> Attractive does not mean noisy: strong hierarchy, soft surfaces, meaningful motion.

---

## 1. Design direction

**Concept:** _“Calm control.”_ The admin sees the whole school at a glance; the teacher sees only what matters next.

- Warm off-white canvas with deep navy ink.
- Indigo primary, teal secondary, amber accent for attention.
- Rounded, tactile cards with soft shadows and subtle gradients.
- Data-dense but breathable; tables are scannable, not cramped.
- Motion explains state changes: cards enter in sequence, numbers count up, live badges pulse, pages glide.
- Dark mode uses a deep navy canvas, not pure black.
- No stock-photo clutter. The timetable and people are the visual content.

### Brand voice

| Do                        | Avoid                               |
| ------------------------- | ----------------------------------- |
| Clear, warm, professional | Corporate jargon                    |
| Short action labels       | Vague “Submit”                      |
| Explain automation        | Black-box “smart” claims            |
| Show status + next step   | Decorative charts without decisions |

---

## 2. Design tokens

### 2.1 Color

| Token            | Light     | Dark      | Usage                       |
| ---------------- | --------- | --------- | --------------------------- |
| `--bg`           | `#F6F7FB` | `#080B16` | App canvas                  |
| `--surface`      | `#FFFFFF` | `#101528` | Cards, panels               |
| `--surface-2`    | `#F0F2F9` | `#171E35` | Subtle fills, table headers |
| `--ink`          | `#111827` | `#F8FAFC` | Primary text                |
| `--muted`        | `#64748B` | `#94A3B8` | Secondary text              |
| `--line`         | `#E2E8F0` | `#243049` | Borders, dividers           |
| `--primary`      | `#4F46E5` | `#818CF8` | Primary actions, focus      |
| `--primary-soft` | `#EEF2FF` | `#1E1B4B` | Selected states             |
| `--secondary`    | `#0D9488` | `#2DD4BF` | Success/coverage accents    |
| `--accent`       | `#F59E0B` | `#FBBF24` | Warnings, attention         |
| `--danger`       | `#E11D48` | `#FB7185` | Absent, errors              |
| `--success`      | `#059669` | `#34D399` | Present, completed          |
| `--info`         | `#0284C7` | `#38BDF8` | Informational               |

Subject colors (configurable, accessible with labels/icons):

| Subject        | Token   |
| -------------- | ------- |
| Math           | Indigo  |
| Science        | Teal    |
| English        | Violet  |
| Hindi          | Amber   |
| Social Science | Rose    |
| Game           | Emerald |
| Moral Classes  | Sky     |
| Computer       | Cyan    |
| Library        | Orange  |
| Yoga/PT        | Lime    |
| Activity       | Fuchsia |

Never use color alone: pair with text, icon, or pattern.

### 2.2 Typography

| Role     | Font             | Size / weight                 |
| -------- | ---------------- | ----------------------------- |
| Display  | **Sora**         | 32–44px, 600–700              |
| Headings | **Sora**         | 20–28px, 600                  |
| Body     | **Manrope**      | 14–16px, 400–600              |
| Labels   | **Manrope**      | 11–13px, 600, tracking 0.02em |
| Numbers  | **Sora** tabular | 24–36px, 600                  |

Load with `font-display: swap`; system fallback: `ui-sans-serif, system-ui`.

### 2.3 Spacing, radius, elevation

```text
Spacing scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64
Radius: sm 10px, md 14px, lg 20px, xl 28px, pill 999px
Shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.06)
Shadow-md: 0 12px 30px -12px rgba(15, 23, 42, 0.18)
Shadow-lg: 0 30px 60px -24px rgba(15, 23, 42, 0.28)
Focus ring: 3px solid color-mix(in srgb, var(--primary) 35%, transparent)
```

### 2.4 Motion

| Interaction  |             Duration | Easing                           |
| ------------ | -------------------: | -------------------------------- |
| Page enter   |                220ms | `cubic-bezier(0.22, 1, 0.36, 1)` |
| Card stagger | 40ms per item, max 6 | same                             |
| Modal/drawer |                180ms | ease-out                         |
| Toast        |                240ms | spring-ish                       |
| Count-up     |                600ms | ease-out                         |
| Chart draw   |                500ms | ease-out                         |
| Live pulse   |              2s loop | ease-in-out                      |

Rules:

- Animate only `transform`, `opacity`, and small color changes.
- Respect `prefers-reduced-motion: reduce` — disable page slides, counts, pulses.
- No animation blocks interaction.
- No infinite motion except a subtle live indicator.

### 2.5 Background

- Light: warm canvas + a very soft indigo/teal radial mesh behind the top-left hero area.
- Dark: deep navy + faint grid or noise at 2–3% opacity.
- Cards use `surface` with 1px `line` border and soft shadow; avoid glassmorphism on data tables.

---

## 3. Information architecture

```text
Public
├── /                      Landing
├── /login                 Login
├── /register              Teacher registration
├── /pending               Approval pending / rejected
└── /unauthorized          403

Admin (AdminShell)
├── /admin                 Dashboard
├── /admin/approvals       Pending teacher approvals
├── /admin/teachers        Teachers list
├── /admin/teachers/:id    Teacher detail
├── /admin/attendance      Daily attendance
├── /admin/assignments     Subject assignment + coverage
├── /admin/timetable       Timetable studio (versions, generate, checks)
├── /admin/substitutions   Daily cover board
├── /admin/leaves          Leave requests
├── /admin/classes         Class levels & sections
├── /admin/subjects        Subject catalogue
├── /admin/reports         Attendance / workload / fairness / duty
├── /admin/audit           Audit log
├── /admin/settings        School & engine settings
├── /admin/profile         Own account & profile photo
└── /admin/notifications   Notification center

Teacher (TeacherShell)
├── /teacher               Dashboard
├── /teacher/attendance    Check-in/out + history
├── /teacher/timetable     Weekly timetable
├── /teacher/substitutions Cover assignments
├── /teacher/leaves        Leave requests
├── /teacher/workload      Weekly load + fairness
├── /teacher/profile       Profile, sign-in details & password
└── /teacher/notifications Notification center
```

### Route guards

| Guard          | Behavior                                    |
| -------------- | ------------------------------------------- |
| `PublicOnly`   | Logged-in users redirect to their dashboard |
| `RequireAuth`  | No session → `/login?next=...`              |
| `RequireRole`  | Wrong role → `/unauthorized`                |
| `PendingGuard` | Pending/rejected teachers → `/pending` only |
| `NotFound`     | Friendly 404 with a way home                |

Lazy-load admin and teacher route trees. Prefetch the dashboard on login.

---

## 4. Shells and navigation

### 4.1 Admin shell

- 260px sidebar, collapsible to 76px icon rail; mobile drawer.
- Brand mark + academic year chip.
- Grouped navigation:
  - **Overview:** Dashboard, Attendance
  - **People:** Approvals, Teachers
  - **Academics:** Assignments, Timetable, Substitutions
  - **Operations:** Leaves, Reports
  - **Setup:** Classes, Subjects, Settings
- Badge counts on Approvals, Substitutions, Leaves.
- Topbar: page title, global search, live status dot, theme toggle, notification bell, avatar menu.
- Sticky topbar with blur only when scrolled.
- Footer: academic year + app version.

### 4.2 Teacher shell

- Compact topbar with brand, today's date, live status, notifications, avatar.
- Desktop: left rail with 6 items.
- Mobile: bottom tab bar — Home, Timetable, Cover, Leave, Profile; more in a sheet.
- Duty status pill always visible: “On duty 02:14” or “Not checked in”.

---

## 5. Page specifications

### 5.1 Landing `/`

**Goal:** explain the product in 5 seconds and drive login/registration.

Sections:

1. Navbar: logo, “How it works”, “For teachers”, Login, “Create account”.
2. Hero: headline “Every class covered. Every teacher in balance.” Subcopy, CTAs, trust stats (60 teachers, 48 sections, 8 periods).
3. Animated product preview: mini timetable card with a substitution sliding in and a fairness ring.
4. Feature cards: attendance, timetable, fair substitution, live updates.
5. “A day with ClassPulse” horizontal timeline.
6. CTA band + footer.

Motion: hero text stagger, preview card floats subtly (reduced-motion safe), feature cards reveal on scroll.

### 5.2 Login `/login`

- Split layout: left brand/mesh + testimonial/stat; right form card.
- Email, password, show/hide, remember device (refresh session), submit.
- Demo credentials collapsible in development only.
- Error states: invalid credentials, pending approval link, suspended message.
- Loading button with spinner; Enter submits.

### 5.3 Register `/register`

Two-step form in one card:

1. **Personal:** name, email, phone, password, confirm password.
2. **Professional:** main subject (5 options as selectable cards with icons), qualification, experience, preferred stages (optional).

- Progress indicator, per-field validation, password strength meter.
- Main subject cards show subject color/icon; selecting one is clear.
- Submit → success panel with “Pending admin approval” and a link to `/pending`.
- No auto-login into the dashboard.

### 5.4 Pending `/pending`

- Status timeline: Submitted → Under review → Approved.
- Rejection state shows admin note and “Contact school office”.
- Suspended state shows support message.
- Refresh status button (poll every 30s or socket event).
- Once approved, CTA “Go to dashboard”.

### 5.5 Admin dashboard `/admin`

Layout:

- Header: “Good morning, Admin” + date + live badge + quick actions.
- **Stat row:** Present, Absent, Uncovered classes, Pending approvals. Each card: icon, number, delta/context, mini sparkline.
- **Coverage hero card:** large progress ring “381 / 384 classes covered”; uncovered count; CTA “Open cover board”.
- **Weekly fairness card:** horizontal bar chart of top/bottom teachers; “View report”.
- **Today’s timetable pulse:** next 3 periods with coverage status.
- **Approvals queue:** 3 pending teacher cards with Approve/Review.
- **Live activity feed:** substitution assigned, teacher checked in, leave approved; timestamps.
- **Attendance snapshot:** compact table of absent/not-marked teachers with quick actions.

Mobile: stat cards 2×2, coverage card full width, activity feed below.

### 5.6 Approvals `/admin/approvals`

- Header with count and filter by main subject.
- Cards: avatar initials, name, subject badge, qualification, experience, applied date, “Review” button.
- Review drawer: full profile, email/phone, subject, actions Approve / Reject with note.
- Optimistic update with rollback; success toast; next card auto-focus.
- Empty state: “No pending approvals — you’re all caught up.”

### 5.7 Teachers `/admin/teachers`

- Tabs: All, Active, Pending, Suspended.
- Filter bar: search, main subject, status, sort by load.
- Table columns: Teacher (avatar/name/email), Main subject, Employee ID, Weekly load, Status, Actions.
- Bulk actions: suspend, export (phase 2).
- Row menu: View, Edit, Reset password, Suspend.
- Pagination + result count.
- Mobile: cards with the same info and a bottom-sheet action menu.

### 5.8 Teacher detail `/admin/teachers/:id`

- Header: avatar, name, subject badge, status, employee ID, actions.
- Tabs: Overview, Assignments, Attendance, Workload.
- Overview: contact, qualification, experience, joined date.
- Assignments: sections/subjects table with weekly periods; “Edit assignments”.
- Attendance: 30-day calendar heatmap + recent records.
- Workload: bar chart per week, free vs teaching periods, substitution count.
- Danger zone: suspend / deactivate with confirmation.

### 5.9 Attendance `/admin/attendance`

- Date picker (default today) + “Today” shortcut.
- Summary chips: Present 52, Absent 3, Leave 2, Late 2, Not marked 1.
- Search + status filter + “Mark all present” bulk action (with confirmation).
- Table: Teacher, Subject, Status (inline select), Campus in/out, Active duty (6h target), Note, Actions.
- Mark absent flow:
  1. Confirm status.
  2. Show affected periods count.
  3. Toggle “Auto-cover remaining classes”.
  4. Save → toast + link to cover board.
- If no published timetable: warn that cover cannot be generated.
- History tab: range picker, trend chart, export.
- Mobile: cards with status chips and a sticky “Save” bar.

### 5.10 Assignments `/admin/assignments`

- Header: academic year, “Auto-allocate” primary, “Coverage report” secondary.
- Coverage matrix: rows = sections grouped by stage; columns = 5 main + 4 extras. Cell shows teacher initials or a gap.
- Cell click → teacher picker with load preview.
- Right panel: teacher load leaderboard (assigned periods, free periods, status).
- Gaps banner: “4 section-subject pairs need a teacher”.
- Auto-allocate dialog: dry-run preview, changes summary, “Apply”.
- Publish gating: “All main subjects covered” checklist.

### 5.11 Timetable `/admin/timetable`

- Version selector (draft/published/archived) with effective date, slot count, and validation badge.
- Toolbar: Generate draft, Publish, Delete draft, Refresh.
- Tabs: Section grid / Teacher grid / Checks.
- Section picker (e.g., Class 6-B) or teacher picker.
- Grid: days × periods, colored subject cards with teacher and room.
- Checks tab: hard conflicts, soft warnings, coverage summary, and the 60-teacher load report.
- Publish dialog: version summary, effective date, hard-conflict blocking, soft-warning confirmation.
- Generate progress: effective date, optional seed, replace-current-draft note, and pending state.
- Slot editor: Swap periods / Change details tabs; subject, teacher, room; live revalidation; draft only.
- Empty state: “No timetable yet — generate your first draft.”
- Print/export: landscape print sheet with school header, version, section/teacher identity, effective date, and the selected grid.

### 5.12 Substitutions `/admin/substitutions`

- Tabs: **Cover board** and **Fairness**.
- Date picker + summary cards: Absent teachers, Covered, Uncovered, Self study, Combined.
- “Generate cover” and “Generate for this date” buttons; reruns are idempotent and show a toast.
- Table: Period, Section, Subject, Absent teacher, Substitute, Score, Candidates, Status, Actions.
- Search and status filter; CSV export for the selected date.
- Uncovered rows highlighted; “Find cover” opens the candidate drawer.
- Candidate drawer: ranked eligible teachers first, score breakdown, assigned/effective load, free periods, day cap, hard-block reasons, and an “allow overload” toggle with a warning.
- Reassign or choose a fallback: cancel, self-study, or combined class, with notes.
- Live updates via socket; toast for new or updated cover.
- Mobile: period-grouped cards.

### 5.13 Leaves `/admin/leaves`

- Tabs: Pending, Approved, Rejected, Cancelled; summary counts for each.
- Request cards: teacher, main subject, dates, type, reason, requested at, working days.
- Review dialog: approve/reject + note; shows affected periods and coverable/uncovered impact.
- Approve → confirmation with “Create leave records & generate cover”.
- Empty state per tab.

### 5.14 Classes & subjects `/admin/classes`, `/admin/subjects`

- Classes: stage groups, class-level cards with section chips, section counts, room, class teacher.
- Section drawer: name, code, room, capacity, class teacher (optional).
- Subjects: cards grouped by type (main/extra/special), color, icon, weekly quota summary.
- Editing subject color updates UI preview.
- Curriculum quota editor per class level with a total check (must equal 48).

### 5.15 Reports `/admin/reports`

Tabs:

1. **Attendance:** date range, trend area chart, status donut, teacher table, export.
2. **Workload:** week picker, horizontal bar chart sorted by load, target band, over/under list.
3. **Fairness:** substitution distribution, free-period distribution, explanation panel.
4. **Duty:** 6-hour active-duty compliance, short-duty list, average active duty minutes.
5. **Coverage:** section-subject matrix, gaps.

All charts have accessible table alternatives and empty states.

### 5.16 Settings `/admin/settings`

Sections:

- School profile: name, academic year, timezone.
- Day & periods: 8-hour campus window, period durations, lunch, official breaks; visual timeline preview; validation that durations sum correctly.
- Attendance: cutoff, 6-hour active-duty target, 2-hour break allowance, late rules.
- Workload: max periods/day, max/week, fairness weights (sliders sum to 100%).
- Saturday: Yoga P1, activity P7–P8.
- Notifications: in-app toggles.
- Save bar with dirty-state detection; confirmation if a new timetable is required.
- Audit note: “Changes are recorded.”

### 5.17 Teacher dashboard `/teacher`

- Hero duty card:
  - status (present/late/not checked in/leave),
  - big check-in/check-out button,
  - 6-hour **active-duty** progress ring (official breaks excluded),
  - campus-day window (8 hours), check-in time, and active-duty elapsed.
- Next class card: period, time, section, subject, room, “View timetable”.
- Today timeline: 8 periods with free/teaching/substitution states.
- Weekly load card: assigned, substitutions, free; mini bar chart.
- Pending cover alert with Accept.
- Notifications preview.
- Mobile: duty card first, next class second, timeline collapsible.

### 5.18 Teacher attendance `/teacher/attendance`

- Today card with check-in/out, campus-day progress, and 6-hour active-duty progress.
- Month calendar heatmap: present, late, leave, absent, short duty.
- History table: date, status, campus in/out, active duty, breaks, note.
- Clear explanation: “Campus day is 8 hours. Free periods count as active duty; lunch/recess breaks do not. Target: 6 active-duty hours.”

### 5.19 Teacher timetable `/teacher/timetable`

- Weekly grid from the published timetable only, with subject colors, room, and section.
- Today’s schedule card and published-version badge.
- Load summary: teaching periods, free periods, sections, and subjects.
- Mobile: horizontally scrollable grid with a sticky period column.
- Cover badges distinguish pending, accepted, completed, and uncovered periods.
- Print/export: landscape print sheet with school header, teacher name, teaching load, section count, and the published grid.

### 5.20 Teacher substitutions `/teacher/substitutions`

- Summary cards: needs acceptance, accepted, completed, and total.
- Tabs/filters: Pending, Accepted, Completed, All.
- Card: date, period, section, subject, absent teacher, status badge, and a plain-language fairness explanation (“You had 10 free periods; this is your second cover this week”).
- Actions: Accept, Decline (reason required), Mark complete; terminal states are read-only.
- Pending-acceptance badge in the teacher navigation and dashboard alert.
- Empty state: “No cover assignments. You’re all set.”
- Live updates refresh the list and summary when cover is assigned or changed.

### 5.21 Teacher leaves `/teacher/leaves`

- “Request leave” button opens a form: date range, type, reason, with a live working-day count.
- Client-side and server-side overlap warning; past starts and ranges over 30 days are rejected inline.
- History list with status tabs, dates, type, working days, reviewer note, and decision timestamp.
- Pending requests can be cancelled with confirmation.
- Approved leave shows the cover impact and links to the teacher’s cover assignments.

### 5.22 Teacher workload `/teacher/workload`

- Week picker.
- Big numbers: assigned periods, substitution periods, free periods, effective load.
- Horizontal target band chart.
- “How fairness works” explainer.
- Duty compliance card.

### 5.23 Profile pages `/admin/profile` and `/teacher/profile`

- Shared header with avatar/initials, name, role/status, email, phone, and join date.
- Avatar uploader: choose JPEG/PNG/WebP, drag and zoom a square crop, preview, save, or remove.
- Sign-in details: login email, linked mobile number, current password, and save/reset. Identifiers are unique and a successful change signs out other devices.
- Change password with current, new, and confirm fields (8+ characters, uppercase, lowercase, number); other devices are signed out.
- Admin page: administrator badge and account summary only.
- Teacher page: personal details (name, qualification, experience, address, emergency contact, preferred stages, bio), activity eligibility, employee ID, main subject, and status. Subject and employee ID remain admin-controlled.

### 5.24 Notifications

- Filter: All / Unread.
- Grouped by Today / Earlier.
- Icon by type, title, body, timestamp, deep link.
- Mark one/all read.
- Empty state with a bell illustration.

---

## 6. Component inventory

### Layout

- `AdminShell`, `TeacherShell`, `Sidebar`, `MobileNav`, `Topbar`, `PageHeader`, `ContentContainer`, `SkipLink`.

### Data display

- `StatCard` (icon, value, trend, sparkline), `ProgressRing`, `StatusBadge`, `SubjectBadge`, `TeacherAvatar`, `DataTable` (sortable, sticky header, responsive cards), `Timeline`, `CalendarHeatmap`, `EmptyState`, `Skeleton`, `KpiRow`, `LoadBar`.

### Forms

- `FormField`, `Input`, `PasswordInput`, `Select`, `Combobox`, `DatePicker`, `DateRangePicker`, `Textarea`, `Switch`, `Checkbox`, `RadioCardGroup`, `Slider`, `FileUpload` (future), `FormActions`.

### Feedback

- `Toast` (Sonner), `Alert`, `ConfirmDialog`, `ErrorState`, `OfflineBanner`, `LiveBadge`, `ProgressSteps`.

### Overlays

- `Dialog`, `Drawer`, `Sheet`, `Popover`, `Tooltip`, `CommandMenu` (optional).

### Domain

- `AttendanceTable`, `AttendanceStatusSelect`, `DutyCard`, `PeriodCard`, `TimetableGrid`, `SlotEditor`, `ConflictList`, `CoverageMatrix`, `TeacherLoadPanel`, `SubstitutionCard`, `CandidateList`, `LeaveRequestCard`, `FairnessChart`, `ApprovalCard`.

---

## 7. Data states

Every data page must define:

| State             | UI                                                        |
| ----------------- | --------------------------------------------------------- |
| Initial load      | Skeleton matching the final layout; no spinner-only pages |
| Refreshing        | Subtle top progress bar; keep old data visible            |
| Empty             | Illustration/icon + explanation + primary action          |
| Error             | Friendly message + retry + request ID                     |
| Offline           | Banner “You’re offline. Showing last saved data.”         |
| Permission denied | Clear explanation + back to dashboard                     |
| Optimistic update | Instant UI + rollback toast on failure                    |
| Stale             | “Last updated 2 min ago” + refresh                        |

No page should show a raw JSON error or a blank white screen.

---

## 8. Responsive behavior

| Breakpoint    | Behavior                                                                                 |
| ------------- | ---------------------------------------------------------------------------------------- |
| `< 640px`     | Single column; bottom nav for teacher; tables become cards; dialogs become bottom sheets |
| `640–1024px`  | Sidebar collapses to rail; two-column stat rows; timetable scrolls horizontally          |
| `1024–1440px` | Full sidebar; 3–4 column dashboards; side panels                                         |
| `> 1440px`    | Max content width 1440px; more breathing room, not more density                          |

Timetable grid: sticky time column + sticky day header, horizontal scroll on mobile, minimum 44px tap targets.

---

## 9. Accessibility

- WCAG 2.1 AA contrast for text and UI.
- Visible focus ring on every interactive element.
- Semantic tables (`th`, `scope`, caption) and form labels.
- Dialog focus trap + return focus.
- `aria-live="polite"` for toasts and live coverage updates.
- Status communicated with text + icon, not color alone.
- Keyboard: all actions reachable; Esc closes overlays; arrow keys in menus.
- `prefers-reduced-motion` respected.
- Charts have text/table alternatives.
- Print styles for timetables.

---

## 10. Micro-interaction examples

| Moment                   | Interaction                                                                      |
| ------------------------ | -------------------------------------------------------------------------------- |
| Admin approves a teacher | Card collapses, success toast, pending count decrements, next card slides up     |
| Teacher checks in        | Button morphs into a running timer; ring begins filling; status pill turns green |
| Substitution assigned    | New row slides in with a soft highlight; live feed item appears                  |
| Uncovered class          | Amber/red pulse on the stat card; admin gets a toast with “Assign now”           |
| Timetable publish        | Progress steps complete; grid fades in; confetti is **not** used                 |
| Mark absent              | Dialog summarizes affected periods; after save, a coverage result panel appears  |
| Form error               | Field shakes 120ms only if reduced motion is off; inline message persists        |
| Page change              | 220ms fade/slide; scroll resets to top                                           |

---

## 11. Copy guidelines

- Prefer verbs: “Mark absent”, “Generate cover”, “Publish timetable”.
- Explain consequences: “This will reassign 6 periods for today.”
- Avoid blame: “No substitute available” not “You failed to find a teacher.”
- Show fairness: “Chosen because: same subject, 12 free periods, 0 covers this week.”
- Keep dates explicit: “Sun, 29 Nov 2026”.
- Use `Asia/Kolkata` school time everywhere.

---

## 12. UI build order

1. Tokens, fonts, base styles, dark mode.
2. UI primitives + shells.
3. Auth, landing, register, pending.
4. Admin dashboard + attendance.
5. Teachers/approvals + assignments/coverage.
6. Timetable grid + publish flow.
7. Substitutions + fairness explanation.
8. Teacher dashboard + attendance + timetable.
9. Leaves, reports, settings.
10. Motion polish, responsive QA, accessibility audit.

---

## 13. Visual QA checklist

- [ ] 360px, 768px, 1024px, 1440px screenshots reviewed.
- [ ] Light and dark mode both pass contrast.
- [ ] No horizontal overflow except the timetable grid.
- [ ] Tables have sticky headers and readable row density.
- [ ] Every page has loading, empty, error, and offline states.
- [ ] Every destructive action has a confirmation with consequences.
- [ ] Motion is disabled under reduced-motion.
- [ ] Keyboard-only flow works for login, attendance, approval, publish.
- [ ] All status colors also have text/icons.
- [ ] Print timetable fits A4 landscape.
