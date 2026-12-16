# Plugin model

> Product principle — informs MVP and long-term architecture.  
> Shipped domain model: [`../features/10-dashboards.md`](../features/10-dashboards.md).  
> Early spike notes (multi-dashboard, `${var}`, compute/`db`, recalc): [`dashboards-design-notes.md`](./dashboards-design-notes.md).

## Goal

Teams compose their own reporting workspace: each squad installs or authors **dashboard plugins** that pull the data they care about and render a tailored view. The core ships sensible defaults; customization does not require forking the app.

## Design principles

| Principle | Implication |
|-----------|-------------|
| **TypeScript end-to-end** | Plugins are authored in TS/TSX — same language as the UI host and API contracts. No JVM plugin classpath, no separate extension SDK in another language. |
| **Low ceremony** | Adding a plugin should feel closer to Obsidian community plugins than to enterprise “integration projects”: manifest, entry module, enable in config. |
| **Contract-stable data access** | Plugins call the host’s typed client (`@total-report/core-contract`) or host-provided hooks — not ad-hoc internal imports. |
| **Dashboard-first** | Primary extension surface is **dashboard widgets** that teams arrange per project, not one-off hooks buried in settings. |
| **Team-owned** | Plugins live in the team’s repo or a `plugins/` folder on the instance — curated by them, not only by Total Report releases. |

## What a plugin does

1. **Register** — id, name, version, compatible host range.
2. **Declare** — which dashboard slots it fills (e.g. `launch-overview`, `project-home`, `test-side-panel`).
3. **Fetch** — use host-injected API client + context (`projectId`, `launchId`, `correlationId`, date range).
4. **Render** — React component returned from the plugin entry; host supplies layout chrome and auth.

## Host responsibilities

- Load enabled plugins from config (folder path or package list).
- Pass authenticated, typed API access — plugins never handle secrets directly.
- Versioned **plugin SDK** package (`@total-report/plugin-sdk` or similar) with minimal surface.
- Example plugin in monorepo: `plugins/example-dashboard-widget/`.

## Host prep (core-ui, pre-SDK)

Before the SDK lands, the UI host already has shared list/detail chrome and one slot seam:

- Primitives: `apps/core-ui/src/containers/list-filters`, `containers/list`, `containers/detail`
- First slot: `launch-overview` via `apps/core-ui/src/components/host/dashboard-slot.tsx` (wraps launch statistics today)

## MVP v1 scope (bounded)

Ship the **smallest slice** that proves the model:

- [ ] SDK package with types + `registerDashboardPlugin()`
- [x] **One** dashboard slot on launch view (`launch-overview` host seam; plugins not loaded yet)
- [ ] One reference plugin (e.g. “warnings summary” using passed-with-warning substatus)
- [ ] Docs: “Author your first plugin in 15 minutes”

Defer: marketplace, remote install, sandboxed iframe plugins, hot-reload marketplace review.

## Anti-patterns

- Java/Kotlin adapter-style plugins for UI — keep JVM on ingestion side only if needed.
- Plugins importing `core-service` or DB layers — contract client only.
- Monolithic “customization” via env vars — if it needs UI, it should be a plugin.

## Success signal

A team at the workplace pilot authors **one internal plugin** without core-team help after reading the guide.
