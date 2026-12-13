# Habits

Personal app to mark habits and keep weekly streaks. Several users share one
installation, each with their own habits. Stack decisions are in
[`docs/adr/0001-stack.md`](docs/adr/0001-stack.md).

## Language

**User**:
A person with a name and an optional email, which exists only to fetch the
profile picture from Gravatar and is visible only when editing the user. A user
owns habits and is selected in the app before using it.
_Avoid_: Account, profile, member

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

**Local copy**:
The habits and checks of one user stored on the device, together with the
changes the server has not confirmed yet. It is what the app reads and writes
without a connection.
_Avoid_: Cache, offline database

**Pending change**:
A local modification the server has not confirmed. Only the final desired state
is kept —the last value of a day, the last fields of a habit— not each
intermediate step.
_Avoid_: Queue, outbox, dirty record

**Sync**:
Sending pending changes to the server and bringing back the server's state. The
server remains the source of truth.
_Avoid_: Push, pull, upload

**Offline**:
The state in which the server cannot be reached. The app works from the local
copy and sends pending changes when the connection returns.
_Avoid_: Disconnected, local mode, standalone

**Day**:
The calendar date in the user's timezone, in `YYYY-MM-DD` format. It is the
unit that groups checks. The server stores the date as a string; a device
without a connection uses its own clock.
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
statistics. It can be unarchived from its detail page.
_Avoid_: Deleted, inactive

**Deleted habit**:
Irreversible removal of a habit and all its checks.
_Avoid_: Archived, inactive

**Backup**:
A JSON file with every habit of one user —archived included— and the days each
was checked. It restores or moves the data to another installation. The user is
not part of the file. Importing always adds the habits as new to the selected
user; it never merges with or replaces existing ones.
_Avoid_: Dump, export file

**User deletion**:
Removal of a user together with all their habits and checks. It is irreversible
and clears the selected user on the device.
_Avoid_: Account deletion, wipe, reset
