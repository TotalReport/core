# Feature: Users

A user is a durable identity. Rows are kept after a plugin is uninstalled so records can still resolve who acted.

## Types

| `type` | Who | Sign-in | API |
| --- | --- | --- | --- |
| `user` | Person | Email and password, or Google | Full access for an active user with a verified email |
| `plugin` | One installed widget plugin | None | `GET`, and creating and deleting its own saved filters |
| `serviceAccount` | CI or another automation tool | None | Reserved; token issue comes later |

`email` is required for `user` and empty for `plugin` and `serviceAccount`. A plugin user stores `pluginId` (the plugin slug). That slug is not a foreign key to `plugins`, because uninstalling an uploaded plugin deletes the plugin row and the user must remain.

## Plugin lifecycle

1. `widget-worker` creates the plugin user if it is missing, or reactivates the existing row for that `pluginId`, and stores the id on `plugins.user_id`.
2. Hooks and `compute` mint a short-lived access token from `plugins.user_id` and pass `ctx.api`. Compute does not create or reactivate users. Plugin UI keeps using the signed-in person's session.
3. Uninstall runs `onUninstall` while the plugin user is still active, then sets `isActive` to false and clears `plugins.user_id`. The user id does not change.
4. A failed install deactivates the plugin user the same way.
5. Reinstall of the same plugin id reactivates that same user id.

`GET /v1/auth/me` returns `type`. Plugin and service account identities cannot register, log in, refresh, or use OAuth.

## Creation and update metadata

Records created through the API store `createdTimestamp`, `createdByUserId`, `updatedTimestamp`, and `updatedByUserId`. The server takes the user from the authenticated caller. The creation time is the server time, except for test errors, whose creation time is provided by the caller. On creation, the updater is the creator and the update time is the server time, except for reported issue snapshots, which use the reported snapshot time. Updates preserve the original creation time and creator. Empty patches leave these fields unchanged.

Default plugins, built-in code languages, and the default attachment storage have no creator. Automatic changes by the system have a null updater.

`GET /v1/users/{id}` returns a user. `GET /v1/users` lists users and accepts repeated `id` parameters, `limit` (up to 100), and `offset`. Both require authentication, include inactive users, and omit password hashes.

## Access

People: active and email-verified.

Plugin and service account: active. Inactive identities are rejected.
