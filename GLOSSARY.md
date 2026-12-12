# Habits

Personal app to mark habits and keep weekly streaks. Single user. Stack
decisions are in [`docs/adr/0001-stack.md`](docs/adr/0001-stack.md).

## Language

**Habit**:
Activity the user wants to do several times a week. It has a name, a quota and
a color.
_Avoid_: Goal, task, routine

**Quota**:
The number of days per week (1–7) a habit must be checked to meet that week's
goal.
_Avoid_: Target, frequency, goal

**Check**:
The mark that a habit was done on a specific day. It is binary —it either exists
or not— and there is at most one per habit and day.
_Avoid_: Entry, log, completion, tick

**Day**:
The calendar date in the server timezone (`America/Merida`), in `YYYY-MM-DD`
format. It is the unit that groups checks.
_Avoid_: Timestamp, instant

**Week**:
The calendar week from Monday to Sunday. It is the window against which the
quota is measured.
_Avoid_: Period, cycle

**Streak**:
The number of consecutive completed weeks, counted backwards from the current
week. The week in progress does not break the streak until it ends; if the quota
was not reached by Sunday, it breaks. A week counts when its checked days are
greater than or equal to the quota; extra days do not carry over.
_Avoid_: Chain, run, combo

**Record**:
The highest number of consecutive completed weeks in the habit's entire history.
It is computed with the current quota, and a week in progress that has already
met the quota can be the record.
_Avoid_: Best streak, max streak

**Archived habit**:
A habit removed from the active list that keeps its checks, streaks and
statistics. It replaces deletion.
_Avoid_: Deleted, inactive

**Backup**:
A JSON file with every habit —archived included— and the days each was checked.
It restores or moves the data to another installation. Importing always adds the
habits as new; it never merges with or replaces existing ones.
_Avoid_: Dump, export file
