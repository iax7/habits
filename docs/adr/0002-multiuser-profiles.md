# Multiuser profiles without authentication

The app was single-user; it now supports several users sharing one installation,
each owning their habits and checks. A user is selected, not logged in: there is
no authentication, so anyone who can reach the app can act as any user. A user
is a name and an optional email; the email is used only to fetch the Gravatar
picture, is visible only when editing the user, and is not unique. Deleting a
user deletes their habits and checks in cascade. Existing data migrates to a
default user named "Yo".

The owner travels in the API path (`/api/users/:userId/habits`,
`/api/users/:userId/export`) instead of a header, so the export stays a plain
download link and every request states whose data it touches. Passwordless
login is being researched separately and is not implemented here; until then,
user data is only as private as the network it is on.

## Considered options

- **`X-User-Id` header**: rejected because `<a download>` cannot send headers,
  which would force the export through fetch + blob, and because the owner would
  be implicit in every route.
- **Authentication now** (password or passwordless): deferred. The app runs on
  a trusted LAN and the immediate need is separate habit lists, not privacy.
- **Unique email**: rejected for now (KISS). If passwordless arrives, it will
  need to define its own login identity and handle duplicates.
