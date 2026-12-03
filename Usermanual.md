# ClassPulse User Manual

**For school administrators and teachers**

This manual explains every screen and workflow in ClassPulse: teacher approvals, classes and
subjects, subject assignments, timetable generation and publishing, staff attendance and duty,
leave, fair substitution cover, reports, notifications, audit history, school settings, and
self-service profiles. It also covers the teacher workspace, including registration, check-in and
check-out, cover requests, leave requests, workload, and profile management. Both administrators and
teachers can manage their own sign-in email, linked mobile number, password, and profile photo.

**Manual version:** 1.0  
**Last updated:** 3 December 2026  
**Applies to:** ClassPulse Phase 8

> **Scope.** ClassPulse is a staff operations system. It manages teacher accounts, teaching
> allocations, timetables, staff attendance and duty, leave, and substitution cover. It does not
> manage student admissions, student attendance, fees, exams, or parent accounts. "Attendance" in
> this manual always means **teacher attendance**, not student attendance.

---

## Manual map

| Part   | What it covers                                                                                                    | Audience       |
| ------ | ----------------------------------------------------------------------------------------------------------------- | -------------- |
| Part A | Administrator setup, daily operations, timetable, attendance, leave, cover, reports, settings, audit, and profile | Administrators |
| Part B | Teacher registration, dashboard, timetable, attendance, substitutions, leave, workload, and profile               | Teachers       |
| Part C | Rules, limits, checklists, troubleshooting, glossary, and security guidance                                       | Everyone       |

Use the sidebar to move between pages. Every page in this manual is named exactly as it appears in
the sidebar or page title.

---

# Part A — Administrator guide

## 1. Getting started

### 1.1 Signing in

The public home page at `/` introduces ClassPulse. Select **Sign in** or **Admin sign in** to open the
sign-in form, or **Get started** / **Create teacher account** to open teacher registration.

1. Open the ClassPulse web address provided by your school. In a local development setup the address
   is `http://localhost:5173`.
2. Enter your **Email or mobile number**. Use the account email or the 10-digit mobile number linked
   to the same account.
3. Enter your **Password**.
4. Select the eye icon if you need to reveal the password while typing.
5. Select **Sign in**.

Administrators land on **Dashboard** at `/admin`. Teachers land on their own **Dashboard** at
`/teacher`. A teacher whose registration is still waiting for approval cannot sign in yet; the
sign-in page explains that the account is awaiting administrator approval.

Sessions last up to seven days on the same device. The application refreshes the session
automatically while you are active. Signing out ends the session on that device.

### 1.2 If you cannot sign in

| Situation                         | What to do                                                                                                                                                                  |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Teacher registration is pending   | Wait for an administrator to review it. The status page shows **Registration submitted**, **Admin review**, and **Account activated**.                                      |
| Account was rejected or suspended | Contact the school office. A suspended account is blocked from signing in until an administrator reactivates it.                                                            |
| Password is forgotten             | Ask an administrator to reset it from **Teachers**. The administrator gives you a temporary password; change it from **My profile** → **Change password** after signing in. |
| Sign-in details were changed      | Use the new email address or linked mobile number. The old identifier stops working immediately. If you cannot sign in, contact the school office.                          |

ClassPulse does not have a public "forgot password" link. Password resets are handled by an
administrator.

### 1.3 Finding your way around

The left sidebar is grouped by task.

**Administrator sidebar**

- **Overview** → **Dashboard**
- **People** → **Approvals**, **Teachers**
- **Academics** → **Classes & sections**, **Subjects & curriculum**, **Assignments**,
  **Timetable**, **Substitutions**
- **Operations** → **Attendance**, **Leave requests**, **Reports**
- **System** → **Notifications**, **Audit log**, **My profile**, **Settings**

**Teacher sidebar**

- **Workspace** → **Dashboard**
- **My work** → **My assignments**, **My timetable**, **My attendance**, **Substitutions**,
  **My workload**
- **Personal** → **Leave requests**, **Notifications**, **My profile**

On a narrow screen, open the sidebar with the **Open navigation** button in the top bar. The top bar
also contains the theme toggle, the notification bell, and your account menu.

### 1.4 Notifications, theme, and account menu

- **Notification bell:** shows unread activity. Open it for recent notices, or open
  **Notifications** in the sidebar for the full history.
- **Theme toggle:** switches between light and dark appearance. The choice is remembered in the
  browser.
- **Account menu:** open your avatar or name at the top right. Both administrators and teachers see
  **My profile** and **Sign out**.
- **Sign out:** available in the account menu and as the sign-out icon at the bottom of the sidebar.

### 1.5 Demo accounts (development builds only)

Development builds show a **Demo admin access** card on the sign-in page. Select **Use demo** to fill
the seeded administrator credentials. Seeded accounts include:

- **Administrator:** `admin@classpulse.school` / `Admin@12345`
- **Teacher:** `ananya.sharma@classpulse.school` / `Teacher@12345`

All seeded teachers share the demo teacher password. Do not use demo credentials in a production
school deployment.

---

## 2. Administrator quick start

Use this sequence when setting up a new academic year or a new ClassPulse installation.

1. Sign in as an administrator.
2. Open **Settings** and confirm the school profile, working days, campus day, period lengths,
   assembly, lunch, and Saturday specials. Do this **before** publishing a timetable, because
   structural timing changes are locked once a timetable is live.
3. Open **Classes & sections** and verify rooms, capacities, class teachers, and planned section
   counts for every class.
4. Open **Subjects & curriculum** and review the weekly quota plan for every class level.
5. Open **Approvals** and activate teachers who have registered.
6. Open **Teachers** and complete any missing profile details, especially each teacher's main
   subject and activity-subject eligibility.
7. Open **Assignments** and assign every section-subject pair, or use **Auto-allocate**. Timetable
   generation is blocked while a required pair has no teacher.
8. Open **Timetable** and select **Generate draft**.
9. Review **Hard conflicts** and **Soft warnings** in the **Checks** tab, repair the draft if needed,
   then select **Publish vN**.
10. Open **Attendance** each working day and confirm staff attendance.
11. Review **Leave requests** and **Substitutions** when teachers are away.
12. Use **Reports** for attendance, cover, duty, workload, fairness, and coverage analysis.

> **Important:** A published timetable is read-only. Plan structural changes to periods, working
> days, or bell times before publishing. If a published timetable is active, ClassPulse blocks those
> structural settings changes with **Generate a new timetable draft first**.

---

## 3. Dashboard

**Navigation:** Overview → Dashboard  
**Page title:** Dashboard  
**Address:** `/admin`

The dashboard is the administrator's daily overview.

### 3.1 What the dashboard shows

- A greeting and quick summary cards for **Teachers**, **Sections**, **Subjects**, and
  **Present today**.
- **Today** attendance card with a breakdown of **Present**, **Absent**, **Late**, and **Leave**,
  plus a link to **Open today's attendance board**.
- **Teachers by main subject**, showing how the teaching workforce is distributed across the five
  main subjects.
- **Recent registrations**, with **View all** opening the teacher directory.
- **Build progress**, an informational rollout checklist showing which ClassPulse modules are
  complete and which module is next. It does not restrict access.
- **Jump to** shortcuts for the most common pages, including **Review approvals**,
  **Teacher directory**, **Classes & sections**, **Subjects & curriculum**, **Subject assignments**,
  **Timetable studio**, **Attendance board**, **Substitution board**, **Leave requests**, and
  **Audit log**.

### 3.2 Recommended daily routine

1. Open **Dashboard** and check **Present today** and the unmarked count.
2. Open **Attendance** and record or correct staff attendance.
3. Open **Substitutions** and generate or review cover for absent teachers.
4. Open **Leave requests** and clear pending requests.
5. Open **Approvals** if new registrations are waiting.
6. Check **Notifications** for short-duty, uncovered-cover, leave, and registration alerts.
7. Use **Reports** at the end of the week to review duty compliance, cover fairness, and workload.

---

## 4. Teacher approvals

**Navigation:** People → Approvals  
**Page title:** Teacher approvals  
**Address:** `/admin/approvals`

New teachers register themselves from the public registration page. Their accounts stay **Pending**
until an administrator approves them.

### 4.1 Review the queue

1. Open **Teacher approvals**.
2. Use the **Filter** dropdown to narrow the queue by **main subject**. Choose **All main subjects**
   to see every application.
3. The page shows **Showing X of Y applications**.
4. Select an application card to open the review panel.

The review panel shows the teacher's name, contact details, main subject, experience, qualification,
preferred stages, and application date.

### 4.2 Approve a teacher

1. Confirm that the teacher has a **Main subject**. A main subject is required before approval.
2. If the main subject is missing, the page shows an amber instruction to open the teacher directory,
   edit the profile, assign a subject, and return.
3. Select **Approve and activate**.

The account becomes **Active**, the teacher can sign in, and an account notification is sent. An
employee ID is assigned to the teacher profile.

### 4.3 Reject an application

1. Select **Reject application**.
2. In **Reason for rejection**, enter at least three characters explaining what the teacher needs to
   correct.
3. Select **Confirm rejection**.

The application is marked **Rejected** and the teacher is blocked from signing in. Keep the reason
factual and useful; the teacher may contact the school office about it. To back out without
rejecting, select **Cancel**.

### 4.4 After a decision

- Approved teachers appear under **Teachers** with the **Active** status.
- Rejected teachers remain visible under the **Rejected** tab.
- Pending applicants can be reviewed later; they are not deleted.
- Every approval and rejection is written to the **Audit log**.

---

## 5. Teacher directory and profiles

**Navigation:** People → Teachers  
**Page title:** Teacher directory  
**Address:** `/admin/teachers`

The directory contains every teacher, applicant, and suspended account.

### 5.1 Find a teacher

1. Use the status tabs: **All**, **Active**, **Pending**, **Suspended**, **Rejected**.
2. Enter a name, email address, or phone number in the search field.
3. Optionally filter by **main subject**.
4. Select **Clear filters** to reset the search, subject filter, and status tab. When no teacher
   matches, the empty state offers **Reset filters** for the same reset.

The table shows each teacher's employee ID, main subject, status, and available actions. On smaller
screens the same information appears as cards.

### 5.2 Row actions

| Action                 | What it does                                                                   |
| ---------------------- | ------------------------------------------------------------------------------ |
| **View profile**       | Opens the full teacher profile.                                                |
| **Review application** | Opens the approval page for a pending teacher.                                 |
| **Suspend**            | Blocks sign-in and signs the teacher out of all sessions. History is retained. |
| **Reactivate**         | Restores an active account for a suspended teacher.                            |
| **Reset password**     | Generates a temporary password and signs the teacher out of existing sessions. |

### 5.3 Suspend or reactivate an account

1. Select **Suspend** on an active teacher, or **Reactivate** on a suspended teacher.
2. Read the confirmation dialog.
3. Select **Suspend account** or **Reactivate**.

Suspension is reversible. It does not delete the teacher, their assignments, their attendance
history, or their timetable history.

### 5.4 Reset a password

1. Select **Reset password** for the teacher.
2. Select **Generate password**.
3. Copy the temporary password with **Copy**.
4. Send it to the teacher through a secure channel.
5. Ask the teacher to sign in and change it immediately from **My profile** → **Change password**.

The temporary password is shown in the dialog for the administrator to share. Existing sessions are
revoked when the password is reset.

### 5.5 Teacher profile

Select **View profile** to open the teacher detail page. The header shows the teacher's status,
employee ID, main subject, email, phone, joining date, experience, weekly load, and free periods. The
page has four tabs:

- **Overview**: contact details, qualification, preferred stages, activity-subject eligibility, and
  summary information.
- **Edit profile**: editable teacher details.
- **Assignments**: every section-subject pair assigned to the teacher and the weekly period total.
- **Workload**: the teacher's current workload view.

### 5.6 Edit a teacher profile

1. Open the teacher's profile.
2. Select the **Edit profile** tab.
3. Update any of the following:
   - **Full name**
   - **Phone**
   - **Main subject**
   - **Experience (years)**
   - **Qualification**
   - **Gender**
   - **Date of birth**
   - **Joining date**
   - **Emergency contact**
   - **Address**
   - **Activity subject eligibility**
   - **Preferred stages**
4. Select **Save changes**.

The teacher's email address and role cannot be changed from this form. Teachers can change their own
sign-in email and linked mobile number from **My profile** → **Sign-in details**. Every administrative
edit is audited.

### 5.7 Approve from a profile

If the teacher is still pending, the profile header offers **Approve**. This is equivalent to the
approval action on the **Teacher approvals** page. A main subject must be set first.

### 5.8 Review assignments and workload

- **Assignments** shows the teacher's section-subject pairs and weekly periods. Use **Open
  workspace** to jump to **Subject assignments**.
- **Workload** shows the current load view and the same fairness and cover information the teacher
  sees.

---

## 6. Classes & sections

**Navigation:** Academics → Classes & sections  
**Page title:** Classes & sections  
**Address:** `/admin/classes`

ClassPulse ships with the full Pre-Nursery to Class 10 structure: 13 class levels and 48 sections.

The three summary cards show:

- **Class levels**: the number of class levels in the structure.
- **Active sections**: active sections out of the configured total.
- **Active teachers available**: active teachers who can be assigned to sections.

### 6.1 Browse the structure

1. Use the stage tabs: **All stages**, **Pre-primary**, **Primary**, **Middle**, **Secondary**.
2. Each class card lists its sections, room, capacity, and class teacher.
3. Select **Refresh** to reload the latest structure.

### 6.2 Edit a class level

1. Select **Edit** on a class card.
2. Change **Class name** or **Planned sections** if required.
3. Select **Save class**.

The class name is the display name used throughout timetables and reports. Changing the planned
section count is a planning value; use **Add section** to create an actual section.

### 6.3 Add a section

1. Select **Add section** on the class card.
2. Enter a **Section name** (for example `F`). The code is generated automatically.
3. Optionally enter a **Room**.
4. Set the **Capacity**.
5. Select **Add section**.

The new section immediately becomes available for subject assignments, but it will not appear in a
timetable until a new timetable draft is generated and published.

### 6.4 Edit a section

1. Select the edit control on a section.
2. Update **Room**, **Capacity**, or **Class teacher**.
3. Select **Save section**.

Capacity is a planning value. This release does not maintain an individual student roster.

---

## 7. Subjects & curriculum

**Navigation:** Academics → Subjects & curriculum  
**Page title:** Subjects & curriculum  
**Address:** `/admin/subjects`

The curriculum contains three subject groups:

- **Main subjects**: Mathematics, Science, English, Hindi, and Social Science.
- **Activity subjects**: Game, Moral Classes, Computer, and Library. Each runs two periods per week.
- **Saturday specials**: Yoga / PT and Extra Curriculum Activity. These occupy fixed Saturday slots.

The page summary shows the number of **Subjects in the catalogue**, the number of **Weekly quota
rules**, and the target of **48 Periods per section / week**.

### 7.1 Review the catalogue

The catalogue is grouped as **Main subjects**, **Activity subjects**, and **Saturday specials**. Each
card shows the subject's short label, colour, applicable stages, and current availability. Select
**Refresh** to reload it.

### 7.2 Edit a subject

1. Select **Edit** on a subject card.
2. Update:
   - **Subject name**
   - **Short label**
   - **Colour**
   - **Subject is active**
   - **Applicable stages**
3. Select **Save subject**.

The subject code is stable and cannot be changed. Deactivating a subject removes it from new
curriculum planning but does not erase historical timetable or report data. At least one applicable
stage is required.

### 7.3 Review the weekly quota matrix

The **Weekly quota matrix** shows every class level and its planned periods for each subject. The
**Total** column must equal 48 periods per week:

- **Main** subjects: 37 periods
- **Activity** subjects: 8 periods (four subjects × 2 periods)
- **Specials**: 3 periods (Yoga / PT in P1 and Extra Curriculum Activity in P7–P8)

### 7.4 Edit quotas for a class level

1. Select **Quotas** on the class level's row.
2. Adjust the weekly periods for each subject. The dialog shows running totals for **Main**,
   **Activity**, **Specials**, and **Total**.
3. Keep **Main** at 37, **Activity** at 8, **Specials** at 3, and **Total** at 48.
4. Select **Save quotas**.

Quota changes affect the next timetable draft. If a timetable is already published, generate a new
draft and publish it to apply the new curriculum plan.

---

## 8. Subject assignments

**Navigation:** Academics → Assignments  
**Page title:** Subject assignments  
**Address:** `/admin/assignments`

Every section needs the five main subjects and four activity subjects. The assignment workspace is
the coverage matrix that connects sections, subjects, and teachers.

### 8.1 Understand the page

- The header shows a **coverage** badge. A green badge means every required pair is covered; a red
  badge means gaps remain.
- **Refresh** reloads the matrix and teacher loads.
- **Auto-allocate** opens the guided allocation wizard.
- Stage tabs filter the matrix: **All stages**, **Pre-primary**, **Primary**, **Middle**,
  **Secondary**.
- The search field finds a class, section, or room.
- **Gaps only** hides sections that are already complete.
- The **Teacher load** panel shows each teacher's assigned periods and the 36-period cap. It flags
  teachers who are **at cap** or **over cap**.

### 8.2 Assign a teacher manually

1. Find the section row and the subject column.
2. Select the cell. Empty cells show an add control; assigned cells show the current teacher.
3. In the **Assign teacher** or **Change teacher** dialog, review the section, subject, and weekly
   periods.
4. Search for an eligible teacher by name, email, employee code, or main subject.
5. Select a teacher. The dialog shows the teacher's projected load after the assignment.
6. If the teacher would exceed the 36-period cap, the dialog warns you and **Save assignment** stays
   disabled. Choose a teacher with more headroom.
7. Select **Save assignment**.

Only eligible teachers are listed: a main subject requires a teacher whose main subject matches,
while an activity subject requires a teacher marked eligible for that activity.

### 8.3 Clear an assignment

1. Open an assigned cell.
2. Select **Clear assignment**.
3. Confirm the change if prompted.

Clearing an assignment creates a coverage gap. Timetable generation is rejected until every required
pair has a teacher.

### 8.4 Auto-allocate assignments

1. Select **Auto-allocate**.
2. Choose a **Scope**:
   - **Main**: only main subjects.
   - **Activity**: only activity subjects.
   - **All**: main and activity subjects.
3. Choose a **Strategy**:
   - **Rebalance all**: replaces manual overrides inside the selected scope.
   - **Fill gaps only**: keeps existing assignments and fills only uncovered pairs.
4. Review **Current coverage**, including pairs covered and gaps.
5. Select **Build preview**. Nothing is saved yet.
6. Review the dry-run summary: **Proposed**, **Create**, **Update**, and **Unchanged** counts, plus
   warnings and the list of changed section-subject pairs.
7. If needed, select **Rebuild preview** after changing the scope or strategy.
8. Select **Apply N changes** to save the plan.

The allocator respects subject eligibility, section conflicts, and the weekly teacher cap. It does
not silently exceed a teacher's cap. If the preview has no changes, the apply button reads **No
changes to apply**.

### 8.5 Coverage targets

- A complete section has all nine required subjects assigned.
- The 36-period cap is a hard limit for teaching assignments.
- Free periods are intentional: they support preparation, duty, and substitution cover.
- Use **Gaps only** and the coverage badge to clear gaps before generating a timetable.

---

## 9. Timetable studio

**Navigation:** Academics → Timetable  
**Page title:** Timetable studio  
**Address:** `/admin/timetable`

The timetable studio generates, repairs, validates, versions, publishes, and prints the weekly grid
for all 48 sections.

### 9.1 Understand versions

The **Versions** panel lists every timetable version with its status:

- **Draft**: editable and not visible to teachers.
- **Published**: the live grid teachers see. Read-only.
- **Archived**: a previous published version retained for history. Read-only.

Selecting a version loads its grid, summary, and validation checks. The selected-version card shows
**Selected version**, its effective date, **Hard conflicts**, **Soft warnings**, and **Grid
coverage**.

### 9.2 Generate a draft

1. Select **Generate draft**. If no timetable exists yet, select **Generate first draft**.
2. In the **Generate a timetable draft** dialog, set:
   - **Effective from**: the date the grid becomes effective.
   - **Seed (optional)**: a reproducible seed. Reusing the same seed and the same source data
     produces the same layout.
   - **Version name (optional)**: a friendly name such as `Term 2 draft`.
3. Select **Generate draft**.
4. Wait for the scheduler. It runs up to six attempts and reports the elapsed time, seed, and number
   of attempts.
5. Review the new draft. A generated draft replaces any earlier unpublished draft; published versions
   stay untouched.

Generation requires a complete assignment workspace. If required section-subject pairs are missing,
the request fails with **ASSIGNMENTS_INCOMPLETE** and lists the missing pairs; no draft is created.

### 9.3 Review the grid

Use the three tabs:

- **Section grid**: choose a section and see its Monday-to-Saturday periods, subjects, teachers, and
  rooms.
- **Teacher grid**: choose a teacher and see their weekly periods across sections.
- **Checks**: the validation report. It lists hard conflicts and soft warnings with their locations
  and the affected section, teacher, subject, day, and period.

**Hard conflicts** block publishing. Examples include missing slots, duplicate slots, a
double-booked teacher, weekly or daily cap breaches, subject quota mismatches, missing teachers,
fixed-slot changes, and assignment mismatches. Fix these before publishing.

**Soft warnings** are advisory. A **Heavy teaching day** warning, for example, does not block
publishing but should be reviewed. The publish dialog asks you to confirm that you reviewed any soft
warnings.

A green **Publishable** badge means no hard conflicts remain. A red **Blocked** badge means at least
one hard conflict must be fixed.

### 9.4 Edit a draft

1. Select a draft version.
2. In the **Section grid**, select a period.
3. Choose one of the two editing modes:
   - **Swap periods**: choose **Swap with** another editable period in the same section. Swapping
     preserves the weekly subject quotas. The server blocks the swap if either teacher is already
     booked at the target period.
   - **Change details**: change **Subject**, **Teacher**, or **Room** for the selected period.
4. Select **Swap periods** or **Save changes**.

Only drafts are editable. Published and archived versions are read-only. If a draft is no longer
needed, select the trash icon beside it and confirm with **Delete draft**. Deleting a draft does not
affect the published version.

### 9.5 Publish a version

1. Open the draft and review **Checks**.
2. Select **Publish vN**. This button is disabled while hard conflicts remain.
3. In the **Publish timetable vN** dialog, confirm the **Effective from** date.
4. Review the hard-conflict and soft-warning summary.
5. If there are soft warnings, tick the confirmation that you reviewed them.
6. Select **Publish vN**.

Publishing makes the grid visible to every teacher, archives the previous published version, and
records who published it and when. Published versions are immutable. To make a later change, generate
a new draft, validate it, and publish the new version.

### 9.6 Print a timetable

1. Select the version you want to print.
2. Select **Print**.
3. Use the browser print dialog to choose a printer or save as PDF.

The printed sheet is a clean timetable-only layout with the timetable title, academic year, version,
effective date, and print details. It prints whichever section or teacher grid is currently selected,
and it does not include the application navigation.

### 9.7 Timetable and settings guardrail

A published timetable keeps the bell schedule and working days it was generated with. If you try to
change periods, working days, first period start, day start, day end, lunch, or similar structural
values while a version is published, ClassPulse blocks the save with **Generate a new timetable draft
first** and the error code `TIMETABLE_REGEN_REQUIRED`.

Plan structural changes as part of a new timetable cycle. Non-structural settings, such as fairness
weights or notification categories, can still be saved.

---

## 10. Attendance board

**Navigation:** Operations → Attendance  
**Page title:** Attendance board  
**Address:** `/admin/attendance`

The attendance board records staff attendance and calculates active duty for the selected date. It is
not a student attendance register.

### 10.1 Choose the date

1. Use the date field to choose a working date.
2. Select **Today** to return to the current date.
3. Select **Refresh** to reload the board.

The board loads every active teacher and shows their status, check-in and check-out times, duty meter,
attendance source, note, and row actions.

### 10.2 Read the summary

The summary strip counts:

- **Present**
- **Absent**
- **Late**
- **On leave**
- **Half day**
- **Not marked**

Select a summary item to filter the list by that status. Select the active item again, or use **Clear
filters**, to see everyone again.

### 10.3 Record attendance inline

1. Find the teacher in the table or card list. You can search by name, email, or employee ID and
   filter by status.
2. Change the **Status** dropdown on the row.
3. Rows with unsaved changes are highlighted and marked **Unsaved**.
4. Select **Save changes**.
5. If the batch includes absent or on-leave records, a **Save N attendance changes?** dialog summarizes
   them. Select **Save attendance** to continue, or **Review again** to go back.

Available statuses are **Present**, **Absent**, **Late**, **Half day**, **On leave**, and **Not
marked**.

### 10.4 Edit a full attendance record

1. Select the edit (pencil) action on a teacher's row.
2. In **Edit attendance**, update:
   - **Status**
   - **Duty override (minutes)**
   - **Check-in**
   - **Check-out**
   - **Note**
3. Select **Save attendance**.

Notes:

- Leave **Duty override** blank to calculate duty from campus time minus official breaks.
- A duty override can be between 0 and 720 minutes.
- If check-in or check-out is blank, the server fills a default so duty can still be calculated:
  **Present** uses the campus start and end, **Late** uses a late check-in time and the campus end,
  and **Half day** uses the campus start and 12:00.
- Changing the status to **Absent** or **On leave** clears check-in and check-out times.
- When a teacher is marked **Absent** or **On leave**, ClassPulse automatically creates cover for
  eligible remaining periods. Cover is never assigned to the absent teacher or to another teacher who
  is absent or on leave.
- Every correction is audited. Add a note whenever you override calculated duty.

### 10.5 Recalculate duty

If both check-in and check-out times are present, a recalculate icon appears beside the edit action.
Select it to recalculate duty from the timestamps. Use this after correcting a missing or incorrect
check-out.

### 10.6 Mark every teacher present

1. Select **Mark all present**.
2. Read the confirmation. It explains that all active teachers will be set to present for the
   selected date and that existing absent, leave, late, and half-day records will be overwritten.
3. Confirm only after verifying that the day was a normal full-attendance day.

This is a bulk convenience action, not an undo. Correct individual records afterward if needed.

### 10.7 Export attendance

Select **Export** to download a CSV for the selected date. The export contains the attendance rows
for that date, including status, times, duty, source, and notes. Attendance exports contain personal
data; store and share them securely.

### 10.8 The remaining-period rule

Attendance changes affect only periods that have not started:

- For **today**, only periods starting after the current time are eligible for cover.
- For a **future date**, all periods are eligible.
- For a **past date**, attendance history can still be corrected, but cover is not generated
  automatically for periods that have already passed.

This rule prevents the system from rewriting a class that has already happened.

---

## 11. Substitutions

**Navigation:** Academics → Substitutions  
**Page title:** Substitution board  
**Address:** `/admin/substitutions`

The substitution board shows uncovered periods for a date, ranks eligible cover teachers fairly, and
lets you assign, decline, complete, or close cover.

### 11.1 The cover board

1. Choose the **cover date** with the date field, or select **Today**.
2. Select **Generate cover** to run the fairness engine for the selected date.
3. Select **Export** to download the cover CSV for that date.

The summary shows:

- **Absent teachers** recorded for the date.
- **Covered** periods.
- **Uncovered** periods.
- **Self study** periods.
- **Combined** classes.

Use the search field and the **Cover status** filter to narrow the list. Statuses include **Awaiting
acceptance**, **Accepted**, **Completed**, **Missed**, **Uncovered**, **Self study**, **Combined
class**, and **Cancelled**.

### 11.2 Open a cover period

Select **Find cover** on an uncovered period, or **Manage** on any other period. The cover drawer
shows:

- The absent teacher, section, subject, period, and date.
- The current cover status.
- **Ranked candidates** with each teacher's score, current load, free periods, substitutions taken,
  daily load, and a score breakdown.
- **Caps enforced** / **Caps overridden** control.
- **Override note**.
- Actions for **Assign**, **Self study**, **Combined**, and **Cancel cover**.

### 11.3 Assign a substitute

1. Open the period.
2. Review the ranked candidates. The highest score is the fairest choice, not simply the first
   available teacher.
3. Expand the score breakdown to see why each teacher ranks where they do.
4. Select **Assign FirstName** for an eligible teacher.

With **Caps enforced**, candidates who are absent, on leave, already teaching, at their weekly
substitution cap, or at their daily cap are excluded. Absent and on-leave teachers are never
eligible, even when caps are overridden. If no eligible teacher exists, the drawer suggests **Self
study** or **Combined**.

### 11.4 Override caps

The candidate panel starts with **Caps enforced**. Select it to switch to **Caps overridden** only
when the office deliberately needs to exceed a cap. Every override is recorded with the note you
enter in **Override note**. Use this sparingly and explain the reason.

### 11.5 Fallback cover

When no teacher can take the period, choose one of these:

- **Self study**: the class remains with self-study supervision and the cover is recorded as self
  study.
- **Combined**: the class is combined with another group according to the office's arrangement.
- **Cancel cover**: closes the cover record without assigning a teacher.

Each fallback is visible in reports so the school can see how often it was used.

### 11.6 Fairness tab

Select **Fairness** to review cover distribution for a week.

1. Choose a week with the date field beside **Week of**, then select **Rebuild** if you need to
   refresh the snapshot.
2. Review the summary cards: **Teachers**, **Average load**, **Average fairness**, and **Cover this
   week**.
3. Use the **Fairness distribution** chart and the weekly fairness table to compare teachers.
4. The table shows assigned periods, cover periods, effective load, free periods, absence, leave, and
   fairness score.

The fairness score is headroom: fewer covers and less load generally rank higher. The lowest scores
appear first so you can spot teachers who have carried more than their share.

### 11.7 Fair-cover rules

- A teacher is never assigned to cover their own absence.
- A teacher who is absent or on leave is never selected.
- The substitute must be free in that period.
- Subject match is a strong preference, not an absolute requirement when general cover is allowed.
- The default limit is six substitutions per teacher per week.
- Daily caps are seven periods on weekdays and five on Saturday.
- The ranking uses a 14-day recency window so the same teachers are not repeatedly chosen.
- New cover is intended for periods that have not started; cover for a past period requires a
  deliberate admin action on the board.
- Completed cover is read-only and remains in the fairness record.

### 11.8 Status meanings

| Status                  | Meaning                                                     |
| ----------------------- | ----------------------------------------------------------- |
| **Awaiting acceptance** | Assigned to a teacher who has not yet responded.            |
| **Accepted**            | The teacher accepted; the cover is expected to run.         |
| **Completed**           | The teacher marked the cover complete. Read-only.           |
| **Missed**              | The cover was not completed.                                |
| **Uncovered**           | No teacher is assigned.                                     |
| **Self study**          | The class is covered by self-study instead of a substitute. |
| **Combined class**      | The class is combined with another group.                   |
| **Cancelled**           | The cover record was cancelled.                             |

---

## 12. Leave requests

**Navigation:** Operations → Leave requests  
**Page title:** Leave requests  
**Address:** `/admin/leaves`

Teachers submit leave requests from their own **Leave requests** page. Administrators review,
approve, or reject them here.

### 12.1 Review the queue

The summary cards show **Pending**, **Approved**, **Rejected**, and **Cancelled** counts. The status
filter defaults to **Pending**.

1. Choose a status from the **Leave status** filter, or choose **All statuses**.
2. Review each row's teacher, dates, leave type, reason, status, review note, and decision details.
3. Use **Approve** or **Reject** on a pending request.

### 12.2 Approve leave

1. Select **Approve** on the request.
2. Review the dates, leave type, and reason.
3. Optionally enter a **Review note**.
4. Select **Approve & generate cover**.

Approval does three things:

- Writes **On leave** attendance for each working day in the range.
- Generates substitution cover for each eligible period.
- Notifies the teacher of the decision.

Sundays and school holidays are skipped. Cover follows the remaining-period rule: if approval happens
after some periods have already started, those periods are not reassigned.

### 12.3 Reject leave

1. Select **Reject** on the request.
2. Optionally enter a **Review note** explaining the decision.
3. Select **Reject request**.

Rejection keeps the teacher available and leaves the attendance register unchanged. The teacher sees
the decision and note on their leave page.

### 12.4 Leave rules

- A request can cover up to 30 calendar days.
- A request cannot start in the past.
- Requests can be submitted up to 90 days ahead.
- Pending or approved requests cannot overlap.
- Sundays and school holidays need no cover and are skipped.
- Approved leave writes **On leave** attendance and creates cover.
- Teachers can cancel their own pending request. Once approved, the teacher cannot cancel it from
  the UI; contact the school office if an approved leave must be changed.

### 12.5 After approval

Check **Substitutions** for the affected dates. Cover may be **Awaiting acceptance**, **Uncovered**,
or handled by **Self study** / **Combined** if no teacher is free. Review the cover board daily so
uncovered periods are resolved before they start.

---

## 13. Reports & insights

**Navigation:** Operations → Reports  
**Page title:** Reports & insights  
**Address:** `/admin/reports`

Reports turn attendance, cover, duty, workload, fairness, and curriculum coverage into charts and
tables. All reports use live ClassPulse records.

### 13.1 Filters and exports

- The six tabs are **Attendance**, **Substitutions**, **Duty**, **Workload**, **Fairness**, and
  **Coverage**.
- **Filters apply to the active tab only.** Changing the Attendance range does not change the
  Coverage tab.
- Date-based tabs offer **From** and **To** dates and quick presets: **7 days**, **30 days**, and
  **90 days**.
- Weekly tabs use **Week starting** and a **This week** shortcut.
- The **Coverage** tab uses an **Academic year** field.
- Each panel has **Export CSV**. The export includes every row in the selected range, not just the
  rows visible on the current page.
- CSV files contain staff data. Handle them according to school policy.

### 13.2 Attendance tab

Shows:

- **Attendance rate**, **Present**, **Absent**, and **Avg duty** summary cards.
- **Daily attendance rate** chart.
- **Status mix** chart.
- **Teacher breakdown** table with present, absent, late, leave, short-duty counts, and average duty.
- A search field to find a teacher in the breakdown.

Use this report to spot repeated lateness, absence patterns, and short-duty days.

### 13.3 Substitutions tab

Shows:

- **Cover rate**, **Pending acceptance**, **Uncovered**, and **Teachers used**.
- **Daily cover volume** chart.
- **Status breakdown** chart.
- **Most cover taken** and **Fallback cover** summaries.
- A **Substitution log** with date, period, section, subject, absent teacher, substitute, status, and
  reason.

Use it to check whether cover is being accepted promptly and how often self study or combined classes
are used.

### 13.4 Duty tab

Shows:

- **Compliance**, **Average duty**, **Short-duty days**, and **Teachers**.
- **Lowest compliance first** chart.
- **How duty is counted** explanation.
- **Teacher duty detail** table with days, total duty, average duty, short days, and compliance.

Use it to follow up with teachers who are consistently short of the configured active-duty target.

### 13.5 Workload tab

Shows:

- **Average load**, **Fairness score**, **Over cap**, and **Cover periods**.
- **Highest effective load** chart.
- **Load bands** distribution.
- A full workload table with assigned periods, cover, effective load, free periods, absence, leave,
  and fairness score.

Effective load combines timetable teaching with cover periods, and excludes assigned periods missed
because of your own absence or leave.

### 13.6 Fairness tab

Shows:

- **Fairness score**, **Average load**, **Over target**, and **Substitutions**.
- **Scoring weights** used by the fairness engine.
- **Most balanced teachers** list.
- A weekly fairness table.

Use this alongside the **Substitutions** → **Fairness** tab when reviewing whether cover is shared
fairly across the term.

### 13.7 Coverage tab

Shows:

- **Coverage**, **Gaps**, **Weekly periods**, and **At cap**.
- **Main vs extra subjects** split.
- **Coverage by stage** chart.
- **Unassigned section-subjects** table with section, class, subject, type, and weekly periods.

Use it before generating a timetable to confirm that the assignment workspace is complete.

---

## 14. Notifications

**Navigation:** System → Notifications  
**Page title:** Notifications  
**Address:** `/admin/notifications`

Notifications collect operational events in one place.

### 14.1 Read notifications

1. Open **Notifications**.
2. Use **All** or **Unread only**.
3. Filter by **type** with the type dropdown.
4. Select a notification to open its linked page when a link is available.
5. Select **Mark all read** to clear the unread count.

Notification types across the app include new registrations, approved or rejected accounts,
suspended accounts, attendance updates, short duty, cover assigned, cover accepted, cover declined,
cover needed, timetable published, leave submitted, and leave decided.

Administrators receive the operational notices: **New registration**, **Short duty**, **Cover
needed**, and **Leave request**. Account notices are always sent to the affected teacher even when a
notification category is turned off. Notifications are retained for 90 days.

### 14.2 Notification settings

Administrators can turn categories on or off in **Settings** → **Notifications**:

- **Substitutions**
- **Leave requests**
- **Attendance**
- **Timetables**

Turning a category off stops new in-app notices of that type for everyone. The setting does not
delete existing notifications. The same tab also has an **Auto-close attendance** switch, which is an
attendance job setting rather than a notification category.

---

## 15. Audit log

**Navigation:** System → Audit log  
**Page title:** Audit log  
**Address:** `/admin/audit`

The audit log records administrative activity with who did it and when. It is append-only and should
be treated as the school's operational record.

### 15.1 Search and filter

1. Enter a search term in **Search the full history**.
2. Choose an **action** from **All actions**.
3. Choose an **entity type** from **All entities**.
4. Set **Filter from date** and **Filter to date**.
5. The list updates automatically after you change a filter. Select **Clear** to reset all filters.

The action and entity dropdowns list values found in the loaded entries, making the available filters
easy to discover.

### 15.2 Read an entry

Each entry shows:

- The action badge.
- The entity type.
- A short summary.
- The administrator who performed it.
- The timestamp and the IP address recorded with the action.

If an entry has metadata, select **Show details** to expand the JSON. Select **Hide details** to
collapse it. This is useful for finding the old and new values of a settings or profile change.

### 15.3 What is audited

The audit log covers administrative actions such as:

- Teacher approvals, rejections, suspensions, and reactivations.
- Teacher profile edits and password resets.
- Class, section, subject, and quota changes.
- Settings changes.
- Attendance corrections and duty overrides.
- Timetable generation and publishing.
- Leave decisions.
- Manual substitution assignments and overrides.

Audit entries are retained. Do not use the audit log as a place to store secrets; it records
operational metadata, not passwords.

---

## 16. School settings

**Navigation:** System → Settings  
**Page title:** School settings  
**Address:** `/admin/settings`

Settings are the single audited source of truth for the school profile, campus day, bell schedule,
duty target, substitution fairness, and in-app notifications.

The header shows whether a timetable is active. A badge reads **Timetable vN active** or **No
published timetable**, and the last update details are shown beside it.

### 16.1 General tab

**School profile**

- **School name**: the school's profile name, stored with the audited settings.
- **Academic year**: for example `2026-27`.
- **Timezone**: the IANA timezone used for attendance and notices.
- **Working days**: Monday to Saturday. Saturday must stay selected for the Yoga and activity
  schedule.

**Operational targets**

- **Required duty (minutes)**: read-only; campus day minus official breaks.
- **Max periods / week**: the teacher weekly cap, normally 36.
- **Extra-subject periods / week**: normally 2 periods per activity subject.
- **Main subjects start the day**: an on/off planning preference for placing main subjects in earlier
  periods.

**Saturday specials**

- **Yoga period**: the fixed Yoga / PT period, default P1.
- **Activity periods**: fixed Extra Curriculum Activity periods, default P7 and P8.
- Yoga and activity periods cannot overlap.

### 16.2 Day & periods tab

**Campus day**

- **Day starts**
- **Day ends**
- **First period starts**
- **Attendance cutoff**
- **Official break (minutes)**
- **Assembly (minutes)**
- **Lunch after period**
- **Lunch duration (minutes)**

**Day totals**

ClassPulse calculates and displays the campus window, instruction time against the 250-minute
target, and the last period end. The period timetable must end by the configured day end. The official
break deduction and required duty are shown under **Operational targets** on the **General** tab.

**Period timeline**

Each period has an editable duration in minutes. Period durations must total **250 minutes** before
the settings can be saved. The defaults are:

| Period | Duration | Default time |
| ------ | -------- | ------------ |
| P1     | 40 min   | 08:20–09:00  |
| P2     | 30 min   | 09:00–09:30  |
| P3     | 30 min   | 09:30–10:00  |
| P4     | 30 min   | 10:00–10:30  |
| Lunch  | 30 min   | 10:30–11:00  |
| P5     | 30 min   | 11:00–11:30  |
| P6     | 30 min   | 11:30–12:00  |
| P7     | 30 min   | 12:00–12:30  |
| P8     | 30 min   | 12:30–13:00  |

The default campus day is 08:00–16:00, with 120 official break minutes and a 360-minute active-duty
target. The defaults can be changed before a timetable is published.

**Substitution policy**

- **Allow overload when ranking candidates**: off by default. Admins can still override an
  individual period manually.
- **Allow any free teacher as general cover**: subject match stays a preference, never a hard filter.
- **Max periods / day**: the teacher's daily scheduling limit.
- **Auto-close attendance**: read-only here; toggle it in **Notifications**.

### 16.3 Fairness tab

**Fairness weights** control how candidate scores are built. The weights must total 100%.

Defaults:

- **Subject match**: 40%
- **Free periods**: 25%
- **Substitutions taken**: 20%
- **Load headroom**: 10%
- **Recency balance**: 5%

Use the sliders to adjust a weight. The badge shows the running total. Select **Balance to 100** to
have ClassPulse adjust the weights to a valid total. Candidate ranking always applies hard eligibility
checks first: absent, on leave, already teaching, or at the weekly cap teachers are excluded unless an
admin explicitly allows overload.

### 16.4 Notifications tab

Turn new in-app notices on or off for:

- **Substitutions**: cover assigned, accepted, declined, and needed.
- **Leave requests**: new requests and admin decisions.
- **Attendance**: short-duty warnings and attendance updates.
- **Timetables**: new published timetable versions.

**Auto-close attendance** marks unmarked teachers absent after the campus day when enabled. Account
notices always send.

### 16.5 Save, reset, and validation

- **Save settings** applies the changes and writes an audit entry.
- **Reset** discards unsaved edits and restores the last saved settings. It does not restore factory
  defaults.
- The footer shows **Everything checks out** when the period total, last period end, and fairness
  weights are valid. Otherwise it asks you to fix the highlighted values before saving.
- Period durations must total 250 minutes, the last period must end by the day end, and fairness
  weights must total 100%.
- If a published timetable is active, structural changes to periods, working days, or bell times are
  blocked. Generate a new timetable draft as part of the new cycle before applying them.

---

## 17. My profile (administrator)

**Navigation:** System → My profile  
**Page title:** My profile  
**Address:** `/admin/profile`

Use this page to manage the account you use to run ClassPulse. You can change your profile photo,
sign-in email, linked mobile number, and password without asking another administrator.

### 17.1 Change your profile photo

1. Select **Add photo** (or **Change photo** when a photo already exists).
2. Choose a JPEG, PNG, or WebP image smaller than 8 MB.
3. In **Crop your profile photo**, drag the image to reposition it and use the **Zoom** slider until
   your face fits the circle.
4. Select **Save photo**. The square crop is saved at 512 × 512.
5. To remove the photo, select **Remove**, then **Remove photo** in the confirmation dialog. Your
   initials are shown again.

Profile photos are stored with the ClassPulse database, so they survive server restarts and are
included in database backups.

### 17.2 Change your sign-in details

1. In **Sign-in details**, update **Login email**, **Linked mobile number**, or both.
2. Enter your **Current password**. This confirms the change.
3. Select **Save sign-in details**.

You can sign in with either the email address or the 10-digit mobile number linked to your account.
Email addresses and mobile numbers must be unique across all ClassPulse accounts; if another account
already uses one, the save is rejected with a clear message. A successful change signs out every
other device, while the device you are using stays signed in. Use **Reset** to discard unsaved edits.

### 17.3 Change your password

1. In **Change password**, enter **Current password**.
2. Enter **New password** and **Confirm new password**.
3. Use at least eight characters with one uppercase letter, one lowercase letter, and one number.
4. Select **Update password**.

The button changes to **Password updated** after a successful change. Updating your password signs
out every other device.

### 17.4 Administrator profile rules

- Your role, account status, and audit history are controlled by the system, not from this page.
- Use a school-managed email address and a mobile number you can always reach.
- Do not share your password. No one at the school needs your current password.
- Sign-in detail changes and profile photo changes are recorded in the audit log.
- If your account is suspended, all sessions end and you cannot sign in until another administrator
  reactivates the account.

---

# Part B — Teacher guide

## 18. Registering and activation

### 18.1 Create an account

1. Open the ClassPulse web address.
2. On the sign-in page, select the registration link or open `/register`.
3. On **Create your teacher account**, complete:
   - **Full name**
   - **Email address**
   - **Mobile number**
   - **Main subject (optional)**: choose your primary subject.
   - **Teaching experience (years)**
   - **Qualification (optional)**
   - **Preferred stages (optional)**: Pre-primary, Primary, Middle, Secondary.
   - **Password**
   - **Confirm password**
4. Use at least eight characters with one uppercase letter, one lowercase letter, and one number.
5. Select **Submit registration**.

Your main subject and stage preferences help the administrator review your account. The administrator
can change these in the teacher directory.

### 18.2 Wait for approval

After submission, the status page explains the process:

1. **Registration submitted**
2. **Admin review**
3. **Account activated**

The account cannot sign in until an administrator approves it. If the application is rejected, the
school office can explain what needs to be corrected.

### 18.3 Sign in after activation

1. Open the sign-in page.
2. Enter the same email address or the linked mobile number, then your password.
3. Select **Sign in**.

You land on **Dashboard**. Your employee ID and main subject appear in your profile card after
activation.

### 18.4 Seeded teacher account

In a development build, the seeded teacher account is:

- `ananya.sharma@classpulse.school` / `Teacher@12345`

All seeded teachers share the demo teacher password. Do not use seeded credentials in production.

---

## 19. Teacher dashboard

**Navigation:** Workspace → Dashboard  
**Page title:** Dashboard  
**Address:** `/teacher`

The dashboard is your daily starting point.

### 19.1 What it shows

- A greeting with today's date and an **Account active** badge.
- **Today's duty** card with your attendance status, campus window, check-in and check-out times,
  active duty, breaks, target, and progress ring.
- **My profile** card with your name, email, main subject, employee ID, phone, member-since date, and
  campus. Select **View profile** to open **My profile**.
- **Cover assigned to you** for the next two weeks, with pending and accepted cover, section, subject,
  date, and the teacher you are covering.
- **How duty works**, a three-step reminder: check in on campus, teach and stay available, reach six
  active hours.
- Quick links to **My assignments**, **My timetable**, **My attendance**, **My substitutions**, and
  **Leave requests**.

### 19.2 Daily routine

1. When you reach campus, open the dashboard or **My attendance** and select **Check in now**.
2. Review **My timetable** for the day's periods and rooms.
3. Check **Cover assigned to you** and respond to any **Awaiting acceptance** request.
4. Before leaving campus, select **Check out**.
5. Check **Notifications** for leave decisions, timetable publications, and short-duty notices.

---

## 20. My assignments

**Navigation:** My work → My assignments  
**Page title:** My subject assignments  
**Address:** `/teacher/assignments`

This page shows your sections, subjects, and exact weekly teaching load for the academic year. It is
read-only; the administrator manages assignments from **Subject assignments**.

The summary cards show:

- **Weekly teaching**: assigned periods out of your weekly capacity, plus free periods.
- **Main subjects**: weekly periods in main subjects.
- **Activity subjects**: weekly periods in activity subjects.
- **Sections**: the number of sections you teach.

The page also shows your teaching cap and a progress ring. Use it to confirm your workload before the
term starts and to prepare for each section.

The assignments are grouped by section and subject, with a full **All assignments** table showing
class & section, subject, type, room, periods per week, and source.

If no assignments exist yet, you see **No subject assignments yet**. The administrator has not
allocated your subjects for the academic year; check back after the timetable plan is published.

---

## 21. My timetable

**Navigation:** My work → My timetable  
**Page title:** My timetable  
**Address:** `/teacher/timetable`

This page shows your personal **published** weekly grid. Drafts are never visible to teachers.

### 21.1 What it shows

- **Weekly teaching** periods, with free periods for preparation and cover.
- **Sections** you teach during the week.
- **Subjects** across the week.
- **Today** periods.
- A Monday-to-Saturday grid with periods P1–P8, sections, subjects, and rooms.
- **Week at a glance**, showing teaching periods per day.
- A **Today's schedule** card highlighting the current day's periods.

Free periods are intentionally left open for preparation, duty, and fair substitution cover. Fixed
Saturday specials, such as Yoga / PT and Extra Curriculum Activity, appear in their fixed slots.

### 21.2 Print your timetable

1. Select **Print**.
2. Choose a printer or **Save as PDF** in the browser dialog.

The printed sheet shows your name, academic year, version, effective date, weekly grid, teaching
periods, section count, and a note that free periods are available for preparation, duty, and cover.

### 21.3 If no timetable appears

A blank or empty page means one of three things:

- No timetable has been published yet.
- You have no assigned periods in the published version.
- The administrator is preparing a new draft that has not been published.

Contact the school office if you believe your timetable is missing.

---

## 22. My attendance

**Navigation:** My work → My attendance  
**Page title:** My attendance  
**Address:** `/teacher/attendance`

Use this page to check in, check out, and review your duty history.

### 22.1 Check in

1. Reach campus during the check-in window. Self check-in opens at 07:00.
2. Open **My attendance** or the dashboard.
3. Select **Check in now**.

Your status becomes **Present** or **Late** depending on the cutoff time. The default cutoff is
08:15. If you check in after the cutoff, the record is **Late**.

### 22.2 Check out

1. Before leaving campus, select **Check out**.
2. Confirm that the card shows **Day complete**.

If you forget to check out, the administrator can correct the missing time with a note and
recalculate duty. Every correction is audited.

### 22.3 Understand active duty

- The campus day is 08:00–16:00 by default.
- The active-duty target is six hours (360 minutes).
- Official lunch and preparation breaks are deducted automatically; the default **Break deduction**
  is 120 minutes.
- Free periods still count as active duty because you remain available for cover.
- Short duty is shown when your calculated duty is below the target.

### 22.4 Attendance summary and history

The summary cards show:

- **Days present**
- **Active duty**
- **Compliance**
- **Leave taken**

**Recent records** lists your attendance history with date, status, check-in, check-out, duty, and
short-duty indicators. Use the pagination controls to move through older records.

### 22.5 Rules

- Check-in is disabled on Sundays and school holidays.
- You cannot check in twice for the same day.
- Check-out requires a check-in.
- You cannot edit your own attendance record. Ask an administrator to correct it.
- The administrator's correction appears in the audit log.
- **How your duty is calculated** on the page explains the campus window, late cutoff, check-in
  opening time, and break deduction currently in use.

---

## 23. My substitutions

**Navigation:** My work → Substitutions  
**Page title:** My substitutions  
**Address:** `/teacher/substitutions`

This page lists cover requests assigned to you, explains why you were selected, and lets you accept,
decline, or complete cover.

### 23.1 Read the summary

The cards show:

- **Awaiting you**: requests that need a response.
- **Accepted**: cover you have accepted.
- **Completed**: cover you have marked complete.
- **Total requests**: all requests in the loaded range.

### 23.2 Filter the list

1. Set **From** and **To** dates.
2. Select **Reset range** to clear the date filter.
3. Use the filters:
   - **All**
   - **Awaiting you**
   - **Accepted**
   - **Completed**
   - **Closed / other**

Requests are grouped by date. Today's group carries a **Today** badge.

### 23.3 Read a cover request

Each request shows:

- Period, status, and reason (such as **Teacher absent** or **Approved leave**).
- Class, section, and subject.
- The teacher you are covering for, including employee code when available.
- Subject badge, fairness points, and acceptance time.
- A **Why was I selected?** expandable score breakdown.
- Any office note.

### 23.4 Accept cover

1. Find an **Awaiting acceptance** request.
2. Select **Accept**.

The status becomes **Accepted**, the administrator sees the response, and the period is reserved for
you. Accepting cover uses one of your free periods and counts toward your weekly substitution total.

### 23.5 Decline cover

1. Select **Decline** on an awaiting request.
2. In **Reason**, explain briefly why you cannot take the period (for example an exam duty or a
   medical appointment). At least three characters are required.
3. Select **Decline cover**, or **Keep request** to leave it pending.

A declined period returns to the administrator as **Uncovered** so the office can reassign it fairly.

### 23.6 Mark cover complete

After teaching an accepted cover period, select **Mark complete**. Completed cover is read-only, is
kept for fairness reporting, and no longer appears as active cover.

### 23.7 Fairness and eligibility

- You are never asked to cover your own absence.
- You are not selected while absent, on leave, already teaching, or at your weekly cap.
- Subject match is a strong preference.
- The default weekly limit is six cover periods.
- Daily limits are seven periods on weekdays and five on Saturday.
- The ranking considers subject match, free periods, how many substitutions you have taken, load
  headroom, and recency over the last 14 days.

If you believe a cover request is wrong, decline it with a clear reason rather than ignoring it. The
office sees the uncovered period immediately.

---

## 24. Leave requests

**Navigation:** Personal → Leave requests  
**Page title:** Leave requests  
**Address:** `/teacher/leaves`

Use this page to plan time off and track approvals.

### 24.1 Review your leave

The summary cards show **Pending**, **Approved**, **Rejected**, and **Cancelled**. Use the status
filters to narrow the list. Each request shows its date range, leave type, reason, status, and review
note.

The status line under each request shows the current state:

- **Approved**, followed by the reviewer's name when available.
- **Rejected**, followed by the reviewer's name when available.
- **Withdrawn by you** for a cancelled request.
- **Waiting for the admin** while the request is pending.

### 24.2 Request leave

1. Select **Request leave**.
2. Set **From** and **To** dates.
3. Choose a **Leave type**:
   - **Casual leave**
   - **Sick leave**
   - **Comp off**
   - **Other**
4. Enter a **Reason** of at least three characters.
5. Review the working-day preview. It tells you how many working days are in the range and that
   Sundays and school holidays are skipped.
6. Select **Send request**.

The request is immediately visible to the administrator as **Pending**.

### 24.3 Request rules

- A request can cover up to 30 calendar days.
- The start date cannot be in the past.
- Requests can be made up to 90 days ahead.
- The range cannot overlap an existing pending or approved request. Cancel or change the existing
  request first.
- The reason must be at least three characters.
- A range with zero working days cannot be submitted.

### 24.4 Cancel a pending request

1. Find the pending request.
2. Select **Cancel**.
3. Confirm with **Cancel request**.

Cancelling a pending request withdraws it; it does not affect attendance. Approved leave cannot be
cancelled from this page. Contact the school office if an approved leave needs to change.

### 24.5 What happens after approval

- Each working day in the range is recorded as **On leave** in the attendance register.
- ClassPulse generates cover for eligible periods as part of approval.
- You may see new requests on **My substitutions** if you are covering someone else; your own leave
  never asks you to cover your own class.
- Check the decision and any review note on **Leave requests**.

---

## 25. My workload

**Navigation:** My work → My workload  
**Page title:** My workload  
**Address:** `/teacher/workload`

This page shows your weekly teaching load, substitution cover, free periods, and fairness score.

### 25.1 Choose the week

1. Set **Week starting**. The default is the current week's Monday.
2. Select **This week** to return to the current week.

### 25.2 Read the summary

- **Assigned periods**: timetable teaching periods.
- **Cover periods**: cover assigned to you this week, including pending, accepted, and completed.
- **Free periods**: open periods available for preparation and cover.
- **Fairness score**: a 0–100 measure of how much headroom you have compared with other teachers.

The header badge shows your effective load against the configured weekly target, and a second badge
shows your fairness score out of 100.

### 25.3 Understand effective load

Effective load combines your timetable with the cover assigned to you, and excludes your own
periods that were missed because of absence or leave. The **Load breakdown** shows:

- **Timetable teaching**
- **Substitution cover**
- **Free periods**
- **Absent / leave days**

The progress ring explains whether you are below, at, or above the weekly target. A fairness score
of 100 represents the most headroom; lower scores mean you have carried more cover or load.

### 25.4 Attendance context

**This month's attendance** shows a daily attendance-rate trend and counts for **Present**, **Late**,
**Leave**, and **Absent**, plus your attendance rate. Use it together with **My attendance** for the
full record.

### 25.5 Use the page to plan

- Check free periods before accepting extra cover.
- Compare assigned and cover periods to understand your effective load.
- Raise persistent fairness concerns with the school office; the administrator can see the same
  fairness data in **Substitutions** and **Reports**.

---

## 26. Notifications

**Navigation:** Personal → Notifications  
**Page title:** Notifications  
**Address:** `/teacher/notifications`

Notifications tell you about cover assignments, leave decisions, timetable publications, attendance
updates, and account changes.

1. Use **All** or **Unread only**.
2. Filter by notification type.
3. Select a notification to open its linked page when available.
4. Select **Mark all read** to clear the unread count.

Account notices always send even when an administrator turns off a notification category. If a
category such as **Timetables** or **Substitutions** is off, new notices of that type stop for
everyone, but existing notifications remain. Notifications are retained for 90 days.

---

## 27. My profile

**Navigation:** Personal → My profile  
**Page title:** My profile  
**Address:** `/teacher/profile`

Use this page to manage your profile photo, personal details, sign-in email, linked mobile number,
and password.

### 27.1 Change your profile photo

1. Select **Add photo** (or **Change photo** when a photo already exists).
2. Choose a JPEG, PNG, or WebP image smaller than 8 MB.
3. In **Crop your profile photo**, drag the image to reposition it and use the **Zoom** slider until
   your face fits the circle.
4. Select **Save photo**. The square crop is saved at 512 × 512.
5. To remove the photo, select **Remove**, then **Remove photo** in the confirmation dialog. Your
   initials are shown again.

Your photo appears beside your name in the profile header and account menu.

### 27.2 Edit your personal details

1. Update any of these fields:
   - **Full name**
   - **Qualification**
   - **Experience (years)**
   - **Address**
   - **Emergency contact**
   - **Preferred stages**
   - **About you** (a short bio)
2. Select **Save details**.

Your role, employee ID, main subject, and activity eligibility are managed by the administrator.
Contact the school office if one of those needs to change.

### 27.3 Change your sign-in details

1. In **Sign-in details**, update **Login email**, **Linked mobile number**, or both.
2. Enter your **Current password**. This confirms the change.
3. Select **Save sign-in details**.

You can sign in with either the email address or the 10-digit mobile number linked to your account.
Email addresses and mobile numbers must be unique across all ClassPulse accounts; if another account
already uses one, the save is rejected with a clear message. A successful change signs out every
other device, while the device you are using stays signed in. Use **Reset** to discard unsaved edits.

### 27.4 Review activity eligibility

The **Activity eligibility** card lists the activity subjects you are approved to teach. The
administrator controls this list.

### 27.5 Change your password

1. In **Change password**, enter **Current password**.
2. Enter **New password**.
3. Enter **Confirm new password**.
4. Use at least eight characters with one uppercase letter, one lowercase letter, and one number.
5. Select **Update password**.

The button changes to **Password updated** after a successful change. Updating your password signs
out every other device. If you were given a temporary password by an administrator, change it
immediately.

### 27.6 Profile rules

- Keep your sign-in email, linked mobile number, and emergency contact current.
- Do not share your password with anyone.
- If your account is suspended, you are signed out of all sessions and cannot sign in until an
  administrator reactivates it.
- Sign-in detail changes and profile photo changes are recorded in the audit log.

---

# Part C — Reference

## 28. Daily and weekly checklists

### 28.1 Administrator daily checklist

1. Open **Dashboard** and check **Present today** and unmarked staff.
2. Open **Attendance** and complete or correct the register.
3. Open **Substitutions** and resolve **Uncovered** periods for today.
4. Review **Leave requests** and clear pending items.
5. Review **Approvals** for new registrations.
6. Check **Notifications** for short-duty and cover alerts.
7. Before leaving, confirm that tomorrow's cover and leave decisions are up to date.

### 28.2 Administrator weekly checklist

1. Open **Reports** → **Duty** and review short-duty days.
2. Open **Reports** → **Substitutions** and check cover rate, pending acceptance, and fallback use.
3. Open **Reports** → **Workload** and **Fairness** and review distribution.
4. Open **Substitutions** → **Fairness** for the current week.
5. Review the **Audit log** for unexpected changes.
6. Check next week's leave and cover.

### 28.3 Administrator term checklist

1. Confirm the school profile, working days, and bell schedule in **Settings** before publishing a
   new timetable.
2. Verify **Classes & sections**, **Subjects & curriculum**, and **Assignments**.
3. Generate, validate, and publish the timetable.
4. Confirm teacher accounts and main subjects are correct.
5. Print or share timetable sheets as needed.
6. Review attendance, duty, and fairness trends before the next timetable cycle.

### 28.4 Teacher daily checklist

1. Check in on campus.
2. Open **My timetable** and review today's periods and rooms.
3. Open **My substitutions** and accept or decline anything **Awaiting you**.
4. Teach your periods and keep free periods available for cover.
5. Check out before leaving campus.
6. Check **Notifications**.

### 28.5 Teacher weekly checklist

1. Review **My workload** and free periods.
2. Plan leave in advance through **Leave requests**.
3. Confirm your **My assignments** and timetable are correct.
4. Check **My attendance** for missing check-outs or short-duty warnings.
5. Update **My profile** if your photo, contact details, sign-in email, or linked mobile number
   changes.

---

## 29. Rules and limits

### 29.1 School structure

| Rule                     | Value                                                   |
| ------------------------ | ------------------------------------------------------- |
| Class levels             | 13, from Pre-Nursery to Class 10                        |
| Sections                 | 48 total                                                |
| Working days             | Monday to Saturday                                      |
| Periods per day          | 8                                                       |
| Weekly section slots     | 48                                                      |
| Main subjects            | 5: Mathematics, Science, English, Hindi, Social Science |
| Activity subjects        | 4: Game, Moral Classes, Computer, Library               |
| Activity periods         | 2 per subject per week                                  |
| Saturday specials        | 3: Yoga / PT in P1, Extra Curriculum Activity in P7–P8  |
| Weekly quota             | 37 main + 8 activity + 3 special = 48                   |
| Teacher assigned load    | 36 periods per week                                     |
| Free periods per teacher | 12 weekly slots before cover                            |

### 29.2 Attendance and duty

| Rule                      | Default                                               |
| ------------------------- | ----------------------------------------------------- |
| Campus day                | 08:00–16:00                                           |
| Active-duty target        | 360 minutes (6 hours)                                 |
| Official breaks deducted  | 120 minutes                                           |
| Late after                | 08:15                                                 |
| Self check-in opens       | 07:00                                                 |
| Attendance statuses       | Present, Absent, Late, Half day, On leave, Not marked |
| Attendance sources        | Self check-in, Admin, System, Leave                   |
| Admin duty override range | 0–720 minutes                                         |

### 29.3 Leave

| Rule                   | Value                                              |
| ---------------------- | -------------------------------------------------- |
| Maximum request length | 30 calendar days                                   |
| Advance booking window | 90 days                                            |
| Past start date        | Not allowed                                        |
| Overlapping requests   | Not allowed while pending or approved              |
| Non-working days       | Sundays and school holidays are skipped            |
| Approval effect        | Writes **On leave** attendance and generates cover |
| Teacher cancellation   | Pending requests only                              |

### 29.4 Substitutions

| Rule                         | Value                                                             |
| ---------------------------- | ----------------------------------------------------------------- |
| Weekly substitution cap      | 6 per teacher                                                     |
| Weekday daily cap            | 7 periods                                                         |
| Saturday daily cap           | 5 periods                                                         |
| Recency window               | 14 days                                                           |
| Default weights              | Subject 40, free periods 25, substitutions 20, load 10, recency 5 |
| Ineligible candidates        | Absent, on leave, already teaching, at cap                        |
| Absent teacher as substitute | Never                                                             |
| Started periods              | Not eligible for new cover                                        |

### 29.5 Timetable

- Hard conflicts block publishing.
- Soft warnings require review and confirmation.
- A published version is read-only.
- A new draft is required for changes after publication.
- Published versions archive the previous live version.
- The scheduler uses up to six attempts.
- Assignment gaps block generation with **ASSIGNMENTS_INCOMPLETE**. Teacher over-cap conditions must
  be fixed before the draft can be published.
- Structural settings changes are blocked while a timetable is published.

### 29.6 Fairness scoring

Candidate ranking applies eligibility checks before scoring. The score combines:

- **Subject match**: whether the teacher teaches the subject.
- **Free periods**: whether the teacher is free in the period and has capacity.
- **Substitutions taken**: how many covers the teacher has already accepted.
- **Load headroom**: the teacher's effective load compared with the target.
- **Recency**: how recently the teacher took cover.

The weights are configurable in **Settings** → **Fairness**, but must total 100%.

---

## 30. Troubleshooting

| Symptom                                                          | Likely cause                                                                                                               | What to do                                                                                                           |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **Approve and activate** is disabled                             | The teacher has no **Main subject**.                                                                                       | Open **Teachers**, edit the profile, set **Main subject**, save, then return to **Approvals**.                       |
| **Publish vN** is disabled                                       | Hard conflicts remain.                                                                                                     | Open **Checks**, fix every hard conflict, then publish again.                                                        |
| A teacher cannot sign in                                         | The account is pending, rejected, suspended, or the password is wrong.                                                     | Check the status in **Teachers**. Reactivate if suspended, approve if pending, or reset the password.                |
| The temporary password does not work                             | It was copied incorrectly, or the account was suspended after the reset.                                                   | Generate a new password and confirm the account status.                                                              |
| **Save settings** shows **Generate a new timetable draft first** | A published timetable is using the current periods, working days, or bell schedule.                                        | Plan the structural change in a new timetable cycle. Non-structural settings can still be saved.                     |
| No cover candidates appear                                       | Every teacher is absent, on leave, teaching, at cap, or not free.                                                          | Use **Self study** or **Combined**, or deliberately override caps with a note if policy allows.                      |
| A cover request is missing from the teacher's page               | The date range filter excludes it, or the request was declined, cancelled, or completed.                                   | Set a wider **From**/**To** range and check **Closed / other**.                                                      |
| A leave request cannot be submitted                              | The reason is under three characters, the range has no working days, it overlaps, or dates are outside the allowed window. | Fix the highlighted field, remove the overlap, and choose dates within 90 days.                                      |
| A teacher cannot check in                                        | It is Sunday or a holiday, the check-in window is closed, or a record already exists.                                      | Check the school calendar and the teacher's existing attendance; the administrator can add a correction with a note. |
| Duty looks wrong after a missing check-out                       | Duty is calculated from the recorded times.                                                                                | The administrator should edit **Check-out**, add a note, and use recalculate duty.                                   |
| An attendance correction did not generate cover                  | The period has already started or the date is in the past.                                                                 | Only remaining periods are eligible. Resolve the period on the cover board if the office needs a manual arrangement. |
| A report CSV is empty                                            | There are no rows in the selected range, or the active tab has no data.                                                    | Widen the date range, switch to the correct tab, and export again.                                                   |
| A notification did not arrive                                    | The category is turned off in **Settings** → **Notifications**, or the event did not occur.                                | Check the category toggle. Account notices always send.                                                              |
| The timetable is blank for a teacher                             | No published timetable exists, the teacher has no assigned periods, or a new draft is unpublished.                         | Check the published version in **Timetable studio** and the teacher's assignments.                                   |
| **Save assignment** is disabled                                  | The selected teacher would exceed the 36-period cap.                                                                       | Choose a teacher with more headroom or rebalance assignments first.                                                  |
| A subject quota cannot be saved                                  | The total is not 48, or the main/activity/special split is wrong.                                                          | Keep **Main** at 37, **Activity** at 8, **Specials** at 3, and **Total** at 48.                                      |

### 30.1 If the problem is not listed

Collect the following before contacting the school office or ClassPulse administrator:

- Your role and email address.
- The page and date.
- The teacher, section, subject, or period involved.
- The exact error message.
- A screenshot if possible.

Do not send your password. An administrator can reset it.

---

## 31. Glossary

| Term                    | Meaning                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------- |
| **Active duty**         | Campus time minus official breaks, measured against the six-hour target.                          |
| **Activity subject**    | Game, Moral Classes, Computer, or Library. Two periods per week.                                  |
| **Assignment**          | The link between a section, a subject, and a teacher, with a weekly period count.                 |
| **Auto-allocate**       | The guided dry-run wizard that fills or rebalances subject assignments.                           |
| **Cover**               | A substitution period taught by another teacher while the assigned teacher is absent or on leave. |
| **Combined class**      | A fallback where classes are combined instead of assigning a substitute.                          |
| **Draft timetable**     | An editable timetable version that teachers cannot see.                                           |
| **Effective load**      | Timetable periods plus cover taken, excluding own periods missed through absence or leave.        |
| **Fairness score**      | A 0–100 measure of load headroom and cover distribution. Higher usually means more headroom.      |
| **Hard conflict**       | A timetable rule violation that blocks publishing.                                                |
| **Main subject**        | Mathematics, Science, English, Hindi, or Social Science.                                          |
| **Not marked**          | No attendance decision has been recorded for the teacher yet.                                     |
| **Period (P1–P8)**      | One teaching slot in the school day.                                                              |
| **Published timetable** | The live timetable version visible to teachers. Read-only.                                        |
| **Section**             | A class group such as Class 5 A.                                                                  |
| **Self study**          | A fallback cover status where the class works without a substitute.                               |
| **Soft warning**        | An advisory timetable issue that does not block publishing but should be reviewed.                |
| **Substitution**        | A cover record for a specific date and timetable slot.                                            |
| **Uncovered**           | A period that needs cover but has no assigned substitute.                                         |

---

## 32. Security, privacy, and support

### 32.1 Account security

- Keep your password private. Administrators should never ask for your current password.
- Use the temporary password only once and change it immediately from **My profile** → **Change
  password**.
- Sign out of shared or laboratory devices.
- Report a lost device or suspicious sign-in activity to the school office.
- Suspending an account revokes its sessions and blocks sign-in.

### 32.2 Data handling

- Attendance, leave, workload, and substitution records are personal staff data.
- CSV exports include every row in the selected range. Store them in an approved location and delete
  local copies when they are no longer needed.
- Do not share exports through public links or personal email.
- The audit log records administrative actions; do not attempt to use it to store confidential
  explanations.

### 32.3 Access and roles

- Administrators manage master data, approvals, assignments, timetables, attendance, leave, cover,
  reports, notifications, audit, and settings.
- Teachers see their own assignments, timetable, attendance, substitutions, leave, workload,
  notifications, and profile.
- Teachers cannot edit master data, publish timetables, or change another teacher's records.
- Role access is enforced by the application and server, not just by hidden buttons.

### 32.4 Support

For account, timetable, or data issues, contact the school office or the ClassPulse administrator.
Include the page, date, teacher, section, subject or period, the exact error message, and a
screenshot. For password issues, request a reset rather than sharing your password.

---

**End of manual.**
