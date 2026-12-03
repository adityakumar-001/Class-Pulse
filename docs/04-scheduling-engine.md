# 04 — Scheduling & Fairness Engine

> The hardest part of ClassPulse: turn 60 teachers, 48 sections, 5 main subjects, 4 extras, and Saturday rules into a conflict-free weekly timetable — then cover daily absences fairly.

---

## 1. Inputs and outputs

### Inputs

- Active teachers and their main subject.
- Optional extra-subject eligibility.
- 13 class levels, 48 sections.
- Subject catalogue.
- Curriculum rules (weekly quota per class level + subject).
- Teaching assignments (who owns each section-subject).
- School settings (periods, working days, caps, fairness weights).
- Fixed Saturday specials.
- Current published timetable (for substitutions).
- Attendance and leave records for the date.
- Weekly workload stats.

### Outputs

- A **draft weekly timetable**: 2,304 slot documents (48 sections × 6 days × 8 periods).
- A validation report: hard conflicts, soft warnings, teacher-load warnings.
- A **published timetable** used by daily schedules.
- Date-specific **substitutions** with scores and explanations.
- Recalculated **weekly stats** for fairness and reports.

---

## 2. Hard constraints

A timetable cannot be published if any hard constraint fails.

| ID  | Constraint                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------- |
| H1  | Each section has exactly 8 periods on each of 6 working days.                                                                   |
| H2  | Each section slot has exactly one subject.                                                                                      |
| H3  | A teacher is never in two sections in the same day/period.                                                                      |
| H4  | Period 1 Monday–Friday is a main subject.                                                                                       |
| H5  | Saturday P1 is Yoga/PT for every section.                                                                                       |
| H6  | Saturday P7–P8 are Extra Curriculum Activity for every section.                                                                 |
| H7  | Each extra subject appears exactly 2 times/week per section.                                                                    |
| H8  | An extra subject never appears in Period 1 Monday–Friday and never twice in one day.                                            |
| H9  | Every section-subject quota is satisfied exactly: 45 teaching periods plus the 3 fixed Saturday specials fill the 48-slot grid. |
| H10 | Lunch is not a period and never appears in the slot grid.                                                                       |
| H11 | A teacher's daily load never exceeds 7 teaching periods Monday–Friday or 5 on Saturday.                                         |
| H12 | A teacher's weekly load never exceeds `maxPeriodsPerWeek` (36 teaching periods).                                                |
| H13 | Every slot's teacher owns that section-subject assignment.                                                                      |
| H14 | Inactive teachers, subjects, or sections are not scheduled.                                                                     |
| H15 | A published timetable is immutable; edits create a new version.                                                                 |

### Soft constraints (scored, not blocking)

| ID  | Preference                                                                                                                |
| --- | ------------------------------------------------------------------------------------------------------------------------- |
| S1  | Avoid the same subject in consecutive periods for a section.                                                              |
| S2  | Balance each teacher to their fair daily target: two 7-period weekdays, three 6-period weekdays, and a 4-period Saturday. |
| S3  | Keep core subjects in morning slots where possible.                                                                       |
| S4  | Avoid more than 2 periods of the same subject in a day.                                                                   |
| S5  | Keep a teacher's room/class-level changes reasonable.                                                                     |
| S6  | Avoid a teacher having no free period between heavy blocks.                                                               |
| S7  | Prefer the class teacher for the section's main subject where qualified.                                                  |
| S8  | Spread extra subjects across different days.                                                                              |

---

## 3. Weekly template

### 3.1 Slot grid

```text
                 Day 1 (Mon) ... Day 6 (Sat)
Period 1 (40m)   [main]          [Yoga/PT]
Period 2 (30m)   [main/extra]    [main/extra]
Period 3 (30m)   [main/extra]    [main/extra]
Period 4 (30m)   [main/extra]    [main/extra]
Lunch (30m)      — not a slot —
Period 5 (30m)   [main/extra]    [main/extra]
Period 6 (30m)   [main/extra]    [main/extra]
Period 7 (30m)   [main/extra]    [Activity]
Period 8 (30m)   [main/extra]    [Activity]
```

### 3.2 Quota plan

For every section:

| Subject                                       |             Weekly periods |
| --------------------------------------------- | -------------------------: |
| Math, Science, English, Hindi, Social Science | 8 + 8 + 7 + 7 + 7 = **37** |
| Game, Moral Classes, Computer, Library        |             2 each = **8** |
| Yoga/PT (Sat P1)                              |                      **1** |
| Extra Curriculum Activity (Sat P7–P8)         |                      **2** |
| **Total**                                     |                     **48** |

The subject that receives 8 periods rotates by class level so school-wide totals remain close to equal. All sections in the same class level inherit the same quota plan. Example rotation:

```text
Class 1:  Math 8, Science 8, English 7, Hindi 7, Social 7
Class 2:  Math 7, Science 8, English 8, Hindi 7, Social 7
Class 3:  Math 7, Science 7, English 8, Hindi 8, Social 7
...
```

The rotation is generated by `curriculum_rules`; it is not hardcoded in the scheduler. A per-section override can be added later without changing the engine.

### 3.3 Why 37 main periods?

The requirements create a 48-slot week:

- 4 extras × 2 = 8 extra slots;
- Saturday specials = 3 slots;
- remaining = 37 main slots.

If the school later changes the number of extras or Saturday specials, the quota engine recalculates. The scheduler reads quotas from configuration.

---

## 4. Teacher allocation (before timetable placement)

The admin assigns each teacher a **main subject**. The system then needs to cover every section-subject pair.

### 4.1 Coverage model

```text
For each section S and main subject M:
  exactly one active teacher T where T.mainSubject = M
  → teaching_assignment(S, M, T)
```

Extras:

```text
For each section S and extra subject E:
  one teacher T eligible for E (or any teacher if fallback is enabled)
  → teaching_assignment(S, E, T)
```

### 4.2 Auto-allocation algorithm

```text
1. Group sections by class level.
2. For each main subject:
   a. Get active teachers whose mainSubject is that subject.
   b. Compute each teacher's current assigned weekly periods.
   c. Sort sections by quota (8 before 7), then by class order.
   d. Assign each section to the eligible teacher with:
        - lowest current load,
        - preferred stage match,
        - not already teaching that section another subject,
        - deterministic tie-break by employeeId.
   e. Add the section's quota to the teacher's load.
3. For each extra subject:
   a. Get eligible teachers (extraSubjectIds includes subject).
   b. If fewer than needed, optionally allow any teacher with a soft warning.
   c. Assign 2 periods per section using the same load-balancing rule.
4. Validate:
   - every section-subject covered exactly once;
   - teacher load <= max weekly;
   - no teacher assigned to two subjects in the same section (soft warning);
   - main subject counts are feasible.
5. Save assignments; admin can override any row.
```

### 4.3 Load target and the daily-cap reality

With 60 teachers covering 2,160 main + extra periods:

```text
2,160 / 60 = 36 periods/week
```

The weekly contract is exact and stays at 36 periods. A flat **6 periods every day is mathematically impossible** once all 48 sections have eight weekday periods:

```text
weekday demand   48 sections × 8 periods = 384 teacher-periods/day
supply at 6/day  60 teachers × 6 periods  = 360 teacher-periods/day
shortfall                                  24 teacher-periods/day
```

The scheduler therefore uses the honest daily shape implemented by `teacherDayTargets` and `TIMETABLE_POLICY`:

| Day           |                    Teacher target |
| ------------- | --------------------------------: |
| Monday–Friday | 6 periods, with two weekdays at 7 |
| Saturday      |                         4 periods |

Each weekday needs 24 teachers at 7 periods and 36 at 6 periods (`24 × 7 + 36 × 6 = 384`). The seven-period weekdays rotate by teacher, so every weekday carries the same load and every teacher still totals exactly `3 × 6 + 2 × 7 + 4 = 36`. The hard per-day caps are **7 on weekdays and 5 on Saturday**.

Campus attendance remains an 8-hour operating window, but that is separate from teaching load. Saturday Yoga/PT and activity slots are supervision/duty and do not consume the 36-period subject budget.

### 4.4 Admin override

The admin can manually change any section-subject teacher. The system immediately:

- revalidates coverage and load;
- marks the timetable draft stale;
- shows conflicts before the next publish.

---

## 5. Timetable generation

### 5.1 Strategy

The implemented generator is deterministic for a given seed and runs in four stages:

1. **Build each section's subject/day grid.** Main-subject quotas are dealt across Monday–Saturday while respecting `maxPerDay`. Extras are placed on two distinct weekdays, never Period 1, never twice in a day. Saturday is reduced to its five regular periods; Yoga/PT and activities are locked separately.
2. **Match Period 1.** Weekday P1 lessons are paired across sections so a teacher cannot be booked for two P1 sections on the same day. The first-period teacher is then removed from that day's pool.
3. **Balance teacher days with local search.** Starting from the subject/day grid, bounded swaps move a lesson from an overloaded day to an underloaded day while protecting quotas and subject caps. The objective is the sum of absolute deviations from `teacherDayTargets` (two 7-period weekdays, three 6-period weekdays, a 4-period Saturday). Attempts continue until the objective is zero or the attempt budget is exhausted.
4. **Assign periods by per-day edge colouring.** For each day, sections are left nodes, teachers are right nodes, and a section's remaining subjects select the teachers it can use. A Dinic max-flow finds a complete matching; repeated matchings colour the day's teacher-period slots with no teacher in two sections at once.

The result is a complete 2,304-slot grid. Generation is retried with the next seed if any stage fails; the winning attempt is validated and stored with its seed, duration, and attempt count. The seeded Phase 5 run produced 2,304 slots in 941 ms.

### 5.2 Per-day matching

At each day:

- every section contributes one node per remaining subject lesson;
- the teacher who owns each section-subject is the only teacher that lesson can use;
- each section can place at most one lesson in a period, and each teacher can teach at most one section per period;
- a max-flow / edge-colouring step assigns lessons to the day's period columns.

```text
source → section-day lesson (cap 1)
section-day lesson → its assigned teacher (cap 1)
teacher → period availability (cap 1 per day/period)
period → sink
```

If a day cannot be coloured (a teacher is demanded in more periods than the day has), the generator rejects that attempt and retries with a new seed rather than emitting a partial grid.

### 5.3 Extra-subject placement

For each section and each extra subject:

- choose 2 distinct days;
- never Period 1 Monday–Friday;
- never Saturday P1/P7/P8;
- at most 1 occurrence per day;
- avoid the same day for all extras (spread them);
- ensure the assigned extra teacher is free (otherwise try another day/slot).

If placement fails, release and retry with a different day pair. The scheduler records failures for the repair phase.

### 5.4 Period-1 rule

- Monday–Friday: P1 must be a main subject. The scheduler chooses from the section's remaining main quotas and the assigned teacher's availability.
- Saturday: P1 is fixed Yoga/PT, which is an explicit exception to the main-subject rule.
- If a section has no available main teacher at P1, the scheduler swaps another main lesson into P1 and moves the blocked lesson.

### 5.5 Failure handling

| Failure                      | Behavior                                                                                                         |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Teacher double-booked        | Prevented by edge colouring; any manual edit that creates a clash is flagged by validation and blocks publishing |
| Quota short at end of week   | Attempt is rejected and regenerated with the next seed; the quota check runs before persistence                  |
| P1 blocked                   | P1 lessons are matched before colouring, so a teacher is never in two P1 sections on the same day                |
| Extra subject twice in a day | Prevented by the extra-subject day grid                                                                          |
| Daily cap exceeded           | Local search moves lessons from overloaded days; caps are rechecked by validation                                |
| No complete colouring        | Attempt is rejected; retry with the next seed                                                                    |
| Persistent failure           | Return a clear generation error with the failing constraint; nothing partial is saved                            |

The scheduler never silently publishes an invalid grid. Manual draft edits are validated on every change, and publishing is blocked while any hard conflict remains.

### 5.6 Determinism

- Every generation stores a random `seed`.
- Same inputs + same seed = same timetable.
- Tests use a fixed seed.
- Admin can click **Regenerate** to get a different valid arrangement.
- The best-scoring valid draft among attempts is kept.

### 5.7 Validation report

```ts
{
  publishable: boolean;
  hardConflicts: [
    { code: "TEACHER_DOUBLE_BOOKED", teacherId, dayOfWeek, periodNo },
    { code: "MISSING_SUBJECT_QUOTA", sectionId, subjectId, expected, actual },
    { code: "P1_NOT_MAIN", sectionId, dayOfWeek },
    { code: "SATURDAY_SPECIAL_MISSING", sectionId },
    { code: "TEACHER_OVER_DAY_CAP" | "TEACHER_OVER_WEEKLY_CAP", teacherId, expected, actual },
  ];
  softWarnings: [{ code: "TEACHER_DAY_OVER_TARGET", teacherId, dayOfWeek, expected, actual }];
  teacherLoads: [
    {
      teacherId,
      teacherName,
      employeeCode,
      periods,
      weeklyCap,
      mainPeriods,
      extraPeriods,
      freePeriods,
      maxDayLoad,
      days,
      targetDays,
      overTargetDays,
    },
  ];
  summary: {
    (hardConflicts,
      softWarnings,
      teacherLoadWarnings,
      totalSlots,
      placedSlots,
      coveredSections,
      totalSections,
      teacherCount);
  }
}
```

Only `publishable: true` enables the Publish button. Soft warnings require an explicit `confirmSoftWarnings: true` confirmation. The validation report is also the source of the Checks tab in the admin UI and the 60-row teacher load report.

---

## 6. Fairness and substitution

### 6.1 When substitution runs

- Admin marks a teacher absent or on leave.
- Approved leave creates absence records.
- A teacher fails to check in and the admin resolves them as absent.
- A substitute becomes unavailable and needs reassignment.
- Admin clicks **Recalculate cover** for a date.

It runs only for **remaining periods** of that date, not past periods.

### 6.2 Affected slots

```text
affected = published timetable slots
           where teacherId = absent teacher
           and date = selected date
           and period not already completed
```

If the teacher has a free period, there is no slot and no substitution.

### 6.3 Candidate hard filters

A teacher is eligible only if all are true:

- active, role = teacher;
- not absent/on leave/half-day-unavailable that date;
- free in that exact day/period (no timetable slot, no other substitution);
- not the absent teacher;
- not already covering another section in that period;
- daily teaching load < `maxPeriodsPerDay`;
- weekly teaching load < `maxPeriodsPerWeek`;
- subject is their main subject, or they are eligible for the extra subject, or general cover is allowed;
- not assigned to the same section in the same period (impossible by definition) and preferably not already teaching that section that day.

If no candidate passes, the slot becomes `uncovered` and the admin is alerted.

### 6.4 Weekly fairness score

For each candidate:

```text
subjectMatch =
  1.00  if candidate.mainSubject == slot.subject (main)
  0.80  if candidate is eligible for the extra subject
  0.40  if general cover is allowed
  0.00  otherwise

freeScore =
  candidate.remainingFreePeriods / max(1, maxFreePeriodsAmongCandidates)

subsScore =
  1 - min(candidate.substitutionsThisWeek / 5, 1)   // 5 is configurable

loadScore =
  clamp(1 - candidate.effectiveTeachingLoad / targetWeeklyPeriods, 0, 1)

recencyScore =
  min(daysSinceLastSubstitution / 5, 1)

score =
  0.30 * subjectMatch +
  0.25 * freeScore +
  0.20 * subsScore +
  0.20 * loadScore +
  0.05 * recencyScore
```

Higher score wins. Weights are stored in `school_settings` and must sum to 1.0.

`effectiveTeachingLoad` accounts for reality:

```text
effectiveTeachingLoad =
  assignedPeriods
  - missedPeriodsDueToAbsence
  + substitutionPeriods   // pending + accepted + completed
```

This means a teacher who was absent earlier in the week has a lower effective load and can help balance later in the week, while never being assigned on the absent day.

### 6.5 Candidate ordering example

| Candidate | Subject        | Free periods | Subs this week | Effective load / target | Days since last sub |    Score |
| --------- | -------------- | -----------: | -------------: | ----------------------: | ------------------: | -------: |
| A         | Same           |           12 |              0 |                 30 / 36 |                  10 | **0.83** |
| B         | Same           |            4 |              3 |                 38 / 36 |                   1 |     0.51 |
| C         | Eligible extra |            8 |              1 |                 34 / 36 |                   4 |     0.66 |

A wins: more free periods, fewer substitutions, and room under the weekly target. B is already above target and is not chosen unless the admin allows overload.

### 6.6 Assignment order

Process affected slots by **scarcity**, not just time:

1. Count eligible candidates per slot.
2. Assign the slot with the fewest candidates first.
3. Recompute candidate counts after each assignment.
4. Tie-break by earliest period, then section code.

This avoids a popular teacher being consumed by an easy slot while a hard-to-cover slot is left empty.

### 6.7 Idempotency

- Unique key: `(dateKey, timetableSlotId)`.
- Rerunning cover generation:
  - skips active `pending`/`accepted`/`completed` substitutions;
  - reassigns `uncovered` or `missed`;
  - cancels substitutions for slots no longer affected.
- Two concurrent requests cannot create duplicate cover because of the unique index.

### 6.8 Notifications

On assignment:

- substitute: "You are covering 6-B Science, Period 3, Room 204. Absent: Ms. Rao."
- absent teacher: "Your P3 and P5 classes are covered."
- admin: live coverage summary; critical alert if any slot is uncovered.

### 6.9 Admin override

The admin can:

- pick a specific substitute (system warns about load/cap);
- mark a slot as self-study or combined class;
- cancel a substitution;
- allow overload above the cap (reason required).

Every override is audited with before/after values.

---

## 7. Six-hour duty logic

Duty is **active duty**, not total campus presence and not the same as teaching periods.

```text
campusMinutes = checkOutAt - checkInAt
breakMinutes  = official breaks overlapping the campus window
dutyMinutes   = max(0, campusMinutes - breakMinutes)
shortDuty     = dutyMinutes < settings.requiredDutyMinutes (default 360)
```

The campus day is **8 hours (480 minutes)**. Official breaks are **2 hours (120 minutes)**, so a full day gives **6 hours (360 minutes) of active duty**.

Example:

```text
08:00 → 16:00 campus presence = 480 min
minus lunch + recess + prep breaks = 120 min
= 360 min active duty (compliant)
```

Rules:

- Free periods are active duty; the teacher remains available for substitution/supervision.
- Official lunch/recess/prep breaks are excluded from active duty.
- A teacher can have 5 teaching periods and still be compliant through free/supervision/prep duty.
- A missing check-out is resolved at `dayEnd` by the attendance-close job, then flagged.
- Admin override of duty minutes is allowed with a note and audit entry.
- Duty compliance is separate from substitution fairness; the fairness engine balances teaching load, not presence hours.

Weekly compliance view:

```text
expectedDutyMinutes = workingDays * 360
actualDutyMinutes = sum(daily active dutyMinutes)
complianceRate = actual / expected
```

---

## 8. Edge cases

| Case                                   | Behavior                                                                                      |
| -------------------------------------- | --------------------------------------------------------------------------------------------- |
| Absence marked mid-period              | Do not substitute the current period; start from the next period.                             |
| Two teachers absent in the same period | Match both; if shortage, mark the harder slot uncovered.                                      |
| Substitute becomes absent later        | Reassign the affected future periods; keep an audit trail.                                    |
| Teacher returns early from leave       | Admin can change leave to present; future substitutions are recalculated.                     |
| Holiday                                | No attendance or substitutions generated.                                                     |
| Exam day                               | Timetable can be overridden by a future exam module; v1 marks the day as a holiday/event.     |
| Half-day                               | Available for periods before the cutoff; after cutoff, substitute.                            |
| Extra subject teacher absent           | Prefer another teacher eligible for that extra; else general cover.                           |
| No eligible teacher                    | `UNCOVERED` + admin alert; no silent gap.                                                     |
| Published timetable edited             | New version; historical substitutions keep snapshots.                                         |
| Teacher transferred/suspended          | Future timetable slots need reassignment; current published version shows a coverage warning. |
| Timezone / DST                         | India has no DST; still use date keys and Asia/Kolkata explicitly.                            |
| Duplicate generation request           | Return the existing draft/job; do not create duplicates.                                      |

---

## 9. Performance plan

| Operation              | Target               | Approach                                                        |
| ---------------------- | -------------------- | --------------------------------------------------------------- |
| Generate timetable     | < 5s p50, < 15s p95  | In-memory day grid, local search, per-day max-flow, bulk insert |
| Publish timetable      | < 1s                 | Cached validation + atomic status update                        |
| Load section timetable | < 300ms              | Indexed query by timetable/section                              |
| Load teacher day       | < 300ms              | Indexed query by timetable/teacher/day                          |
| Mark absent + cover    | < 2s                 | Load affected slots, match candidates, bulk upsert              |
| Weekly stats rebuild   | < 5s for 60 teachers | Aggregation + upsert                                            |
| Dashboard              | < 500ms              | Cached stats + indexed counts                                   |

The in-process snapshot and validation caches keep the admin studio responsive when the same version is reopened. The Phase 5 seed generated and persisted the full grid in **941 ms**; validation is pure CPU and completes in tens of milliseconds for 2,304 slots. The dominant cost in development is Atlas round-trip latency, not the scheduler.

If generation exceeds the synchronous timeout:

- return `202 Accepted` with a generation job ID;
- process in a worker;
- emit `timetable:generation-progress` and `timetable:generation-complete`;
- keep the UI in a progress state.

For v1, start synchronous; add the job path if measurements require it.

---

## 10. Test matrix

### Timetable

- [x] 48 sections × 48 slots = 2,304 slots.
- [x] No teacher double-booked.
- [x] Every section has exactly 8 periods/day, with 5 teaching periods on Saturday plus 3 fixed specials.
- [x] P1 Mon–Fri is a main subject.
- [x] Saturday P1 is Yoga/PT.
- [x] Saturday P7–P8 are Activity.
- [x] Each extra subject appears exactly twice.
- [x] No extra subject in P1 Mon–Fri.
- [x] No extra subject twice in a day.
- [x] Teaching quotas sum to 45 per section; the 3 fixed specials fill the 48-slot grid.
- [x] Teacher daily caps (7 weekdays, 5 Saturday) and the 36-period weekly cap are respected.
- [x] Every teacher lands on their fair day targets with zero over-target warnings.
- [x] Same seed produces the same timetable.
- [x] Different seed produces a different valid timetable.
- [x] Validation catches an intentionally broken slot (clash, P1, missing teacher, missing slot).

### Substitution

- [ ] Absent teacher's future slots are covered.
- [ ] Past slots are not changed.
- [ ] Candidate must be free in that period.
- [ ] Same-subject candidate beats general cover.
- [ ] Underloaded teacher beats overloaded teacher.
- [ ] Teacher absent earlier in week can be chosen later.
- [ ] Absent teacher is never chosen on the absent day.
- [ ] No duplicate substitution on rerun.
- [ ] No candidate → `uncovered`.
- [ ] Admin override is audited.
- [ ] Substitute cap is enforced.
- [ ] Cover is recalculated when a substitute becomes absent.

### Duty

- [ ] 360 minutes = compliant.
- [ ] 359 minutes = short duty.
- [ ] Missing checkout uses day end.
- [ ] Admin override updates duty and audit.
- [ ] Absent/leave = 0 duty.

---

## 11. Implementation pseudo-code

```ts
async function generateTimetable(input: GenerateInput) {
  validateMasterData(input); // coverage, quotas, 36-period load
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const seed = nextSeed(input.seed, attempt);
    const subjectDays = buildSectionDays(input, seed); // quotas + extras per day
    if (!subjectDays) continue;
    matchPeriodOne(subjectDays, input); // one P1 teacher per weekday
    const balanced = balanceTeacherDays(subjectDays, input, seed);
    if (!balanced) continue;
    const grid = colourDaysWithMaxFlow(balanced, input); // no teacher clashes
    const report = validate(grid);
    if (report.summary.hardConflicts === 0) {
      return { status: "draft", grid, report, seed, attempts: attempt + 1 };
    }
  }
  throw new GenerationFailed("No valid layout for the current assignments");
}

async function coverAbsence(teacherId: string, dateKey: string) {
  const slots = await getAffectedFutureSlots(teacherId, dateKey);
  const stats = await getWeeklyStats(dateKey);
  const candidatesBySlot = await buildCandidates(slots, stats);
  const ordered = sortByScarcity(candidatesBySlot);

  for (const slot of ordered) {
    const candidate = pickBest(slot.candidates, stats);
    if (!candidate) {
      await markUncovered(slot);
      continue;
    }
    await upsertSubstitution(slot, candidate);
    stats.applyAssignment(candidate, slot);
  }

  await persistStats(stats);
  await notifyStakeholders(dateKey);
}
```

---

## 12. Future improvements

- Replace the heuristic core with OR-Tools CP-SAT behind the same interface.
- Add room capacity and lab constraints.
- Add teacher preferences and unavailable windows.
- Add exam timetable mode.
- Add a drag-and-drop editor with live conflict highlighting.
- Add a "what-if" simulator for absences before the day starts.
- Add SMS/WhatsApp notification adapters.
