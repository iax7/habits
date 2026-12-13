# Offline support with a local copy and pending changes

The app used to be server-authoritative: every screen read and wrote the API, so a PWA opened without a connection had nothing to show. The server is a small box on the LAN that can be down or unreachable from a phone, and the dominant action —checking a habit— is idempotent per habit and day.

The client now keeps a local copy of one user's habits and every check, applies pending changes on top of it, and syncs by sending the pending changes first and then pulling `GET /api/users/:userId/state`. The server remains the source of truth; this is not a standalone mode.

- **Desired state, not an operation log.** One pending entry per habit, day or field; the last value wins. A habit created and deleted offline leaves nothing behind.
- **Client-created ids.** An offline create gets an integer id from the device and the server accepts it, so replaying the request is harmless. The schema did not change.
- **Client-side dates and streaks.** The client computes `today`, the current week and the streak from the local copy. `Day` is the device's calendar date, not the server timezone.
- **Online-only operations.** Users, sign-in and import/export still require a connection.
- **Order of sync.** Pending changes are sent, then the full state is pulled and the pending set is reduced to what the server still does not have. A failing 4xx is dropped; a network error or 5xx is kept for the next attempt.
- **Conflicts.** Two devices editing the same habit or day without a connection resolve by sync order: the last push wins.

## Considered options

- **openGym-style whole-document merge** (server revision, 409, per-field stamps, tombstones): rejected. It exists for a large JSON document with workouts, settings, units, undo and legacy writers; three tables and binary checks do not need it.
- **Text primary key for habits**: rejected. A client-generated numeric id in the existing integer key avoids rebuilding `checks` and its foreign key.
- **IndexedDB**: deferred. `localStorage` is enough for a personal history; the storage layer can change without touching the merge.
- **Standalone/no-server mode**: rejected. The server stays the source of truth.
