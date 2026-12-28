# Feature: Launches

The tests are running inside launches, to distinct tests runs they are combined into launches.

The launches has the next characteristics:
1. Name
2. Started timestamp
3. Finished timestamp
4. Attributes — custom `key=value` labels (key optional; see [`05-attributes.md`](./05-attributes.md))
5. Creation time, creator, last update time, and last updater — see [Users](./13-users.md#creation-and-update-metadata). Changing only attributes also records an update.
