# NEXT_UI — UI planning backlog

## 2026-11-28 workspace redesign

1. Keep existing destinations and permissions. Group links by workflow, make the current section visible, and expose search and navigation on small screens.
2. Give the dashboard and project directory clearer priorities. Build shared styling for project tabs, forms, dialogs, tables, and sign-in. Retain the dark workspace and use local system fonts.
3. Smoke-check the existing local stack, cover keyboard and responsive behavior where verifiable, and run lint, type checking, and a production build. Record any gaps with the results.

Completed on 2026-11-28. See the [UI handoff](../context/HANDOFF_UI.md#latest-action) for verification results and scope.

> **Path:** `<repo-root>/.work.ui/plans/NEXT_UI.md` · **`@ui-component-build`** owns `## Current UI iteration`.

**Updated:** 2026-11-28

---

## Done (UI)

| Item | Artifact |
|------|----------|
| UI bootstrap | `.work.ui/` skeleton |
| UI design foundation | `.work.ui/plans/foundation/20260618-0{1,2,3,4}-*.md` (4 docs) |
| Design tokens in globals.css | Surface stack, spacing, shadows, radius variants, z-index layers |
| Shared UI primitives | Badge, Chip, DataTable, Dialog, DropdownMenu, Skeleton |
| Prospects list page | `/prospects` — data table, filter bar, create/edit/delete, stage transitions |
| Prospects detail page | `/prospects/[id]` — detail view, pipeline progress, stage transitions |
| Clients list page | `/clients` — data table, create |
| Clients detail page (with contacts) | `/clients/[id]` — details tab, contacts tab with add/remove |
| Project settings CRM sections | Client linking + access management |
| AppShell CRM nav | Prospects, Clients links in navigation |
| BFF proxy routes | All CRM API endpoints proxied through Next.js API routes |
| Work-type marks | `web/src/components/WorkTypeBadge.tsx` — hue + shape + name on tasks, tickets, and the catalog |

---

## Blocked on owner (UI)

| # | Item | Notes |
|---|------|-------|
| - | (none) | |

---

## Recommended next

| Priority | Item | Notes |
|----------|------|-------|
| **0** | `@ui-component-build plan` for project-templates | Screen SPEC Approved 2026-11-22. Start after `@code-implementation plan - project-templates`. |
| **1** | `@ui-design-system init` | Populate CATALOG.md with built primitives |
| **2** | `@ui-screen-spec review - prospects-list` | Approve the Draft spec (post-hoc) |
| **3** | `@ui-screen-spec review - prospects-detail` | Approve Draft → Approved |
| **4** | `@ui-screen-spec review - clients-list` | Approve Draft → Approved |
| **5** | `@ui-screen-spec review - clients-detail` | Approve Draft → Approved |

---

## Intake queue

> Free-text UI requests captured by `@ui-screen-spec intake - <sentence>`. Format: `- <YYYY-MM-DD> · <class> · "<sentence>" → <next command>`. Classes: local / cross-cutting / brownfield / underspecified.

- 2026-11-22 · local · "pick a template when creating a project, and let an administrator add one" → `.work.ui/screens/project-templates/20261122-SCREEN-SPEC.md` **Approved 2026-11-22**

---

## Current UI iteration

**Milestone:** Batch J — CRM Pipeline Front-End (Sprint 1: Implementation) — **CLOSED 2026-06-19**

## Done this UI iteration

| ID | Description | Completed |
|----|-------------|-----------|
| F0 | UI design foundation greenfield | 2026-06-18 |
| F1 | Design tokens in globals.css | 2026-06-18 |
| F4 | S0 primitives | 2026-06-18 |
| F5 | S1 screens | 2026-06-18 |
| F6 | S2 screens | 2026-06-18 |
| F7 | S3 screens | 2026-06-18 |
| F2 | Design system init (CATALOG.md) | Deferred |
| F3 | Review & approve prospects-list SPEC | Deferred |
| V0 | Visual verification | 2026-06-19 |
| A0 | Accessibility audit | 2026-06-19 |
| U8 | UIS-08 intuitive UX | 2026-06-19 |
| U9 | UIS-09 data viz quality | 2026-06-19 |
