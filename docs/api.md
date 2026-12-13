# API

Everything is under `/api`. JSON in, JSON out.

| Method | Route                                       | What it does                                 |
| ------ | ------------------------------------------- | -------------------------------------------- |
| GET    | `/api/health`                               | status                                       |
| GET    | `/api/users`                                | list users with `avatarUrl`                  |
| POST   | `/api/users`                                | create `{ name, email? }`                    |
| PATCH  | `/api/users/:userId`                        | edit `name/email`                            |
| DELETE | `/api/users/:userId`                        | delete the user with their habits and checks |
| GET    | `/api/users/:userId/habits`                 | `{ today, days, habits[] }`                  |
| GET    | `/api/users/:userId/state`                  | every habit with all its checks (for sync)   |
| GET    | `/api/users/:userId/habits/:id`             | detail with history, streak and record       |
| POST   | `/api/users/:userId/habits`                 | create `{ name, quota?, color? }`            |
| PATCH  | `/api/users/:userId/habits/:id`             | edit `name/quota/color/archived`             |
| DELETE | `/api/users/:userId/habits/:id`             | delete the habit with its checks             |
| PUT    | `/api/users/:userId/habits/:id/checks/:day` | mark `YYYY-MM-DD` (idempotent)               |
| DELETE | `/api/users/:userId/habits/:id/checks/:day` | unmark                                       |
| GET    | `/api/users/:userId/export`                 | download that user's backup                  |
| POST   | `/api/users/:userId/import`                 | import a backup into that user               |

Habits belong to one user. Import and export act on the user in the route; the
backup does not include the user. A user's email is optional and is used only
to fetch the Gravatar picture.

In development the client proxies `/api` to the server on port `3001`.
