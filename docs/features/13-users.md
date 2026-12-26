# Feature: Users

A user is a durable identity. Rows are kept after a plugin is uninstalled so a later creator field on UI entities can still resolve who acted.

## Types

| `type` | Who | Sign-in | API |
| --- | --- | --- | --- |
| `user` | Person | Email and password, or Google | Full access for an active user with a verified email |
| `plugin` | One installed widget plugin | None | `GET` only, as that plugin |
| `serviceAccount` | CI or another automation tool | None | Reserved; token issue comes later |

`email` is required for `user` and empty for `plugin` and `serviceAccount`. A plugin user stores `pluginId` (the plugin slug). That slug is not a foreign key to `plugins`, because uninstalling an uploaded plugin deletes the plugin row and the user must remain.

## Plugin lifecycle

1. `widget-worker` creates the plugin user if it is missing, or reactivates the existing row for that `pluginId`, and stores the id on `plugins.user_id`.
2. Hooks and `compute` mint a short-lived access token from `plugins.user_id` and pass `ctx.api`. Compute does not create or reactivate users. Plugin UI keeps using the signed-in person's session.
3. Uninstall runs `onUninstall` while the plugin user is still active, then sets `isActive` to false and clears `plugins.user_id`. The user id does not change.
4. A failed install deactivates the plugin user the same way.
5. Reinstall of the same plugin id reactivates that same user id.

`GET /v1/auth/me` returns `type`. Plugin and service account identities cannot register, log in, refresh, or use OAuth.

## Access

People: active and email-verified.

Plugin and service account: active. Inactive identities are rejected.
