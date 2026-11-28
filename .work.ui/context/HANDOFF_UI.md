# HANDOFF_UI — UI design session boundary

> **Path:** `<repo-root>/.work.ui/context/HANDOFF_UI.md` · Maintained by **`ui-*` skills**. Session bookends: **`@session-control`**.

## Latest action

**Date:** 2026-11-28

**Request:** Redesign the workspace, fix calendar saved views, and verify client onboarding and portal access.

- Reorganized workspace navigation, search, dashboard, project directory, and shared controls for desktop and mobile.
- Verified the calendar’s existing `test` view, filtering, saving, reset, and applying saved views.
- Verified local workspace and portal sign-in, client and contact setup in the admin UI, project linking, and applying and removing portal permissions. The local demo account remains linked to `Portal Demo Project f3ebf0` with all three portal permissions enabled.
- Passed browser smoke tests, 192 API tests, web lint and type checks, and the production web image build. Keyboard focus, mobile layout, and 13 workbench contrast pairs were checked. Production deployment and a full accessibility audit were outside this verification.

## Prior action (@ui-director via @x-director)
**Date:** 2026-11-24
**Request:** CRM Giro/Zona/Fuente + Customize fields preference UI
**Classified bucket:** ui-component (degraded into engineering pass — existing CRM screens)
**Executed:**
1. Labels Fuente / Giro de negocio / Zona on prospect & client forms and tables
2. **Customize fields** disclosure on create/edit dialogs; visibility driven by `useCrmFormPrefs` (localStorage + `PATCH /api/auth/me/preferences`)
**Blockers:** none
**Next recommended:** smoke New prospect form in the browser after API restart

## Prior action (@ui-director)
**Date:** 2026-11-22
**Request:** project templates gallery
**Classified bucket:** screen-request
**Executed:** Approved `.work.ui/screens/project-templates/20261122-SCREEN-SPEC.md`
**Next recommended:** `@ui-component-build plan` after templates API

## Session status

**Closed:** 2026-11-28 — Workspace layout committed with the engineering close (TPR-T-15). Navigation, dashboard, project directory, and shared controls shipped together. A full accessibility audit was not run.

**Updated:** 2026-11-28

**UI layer state:** Milestone **Batch J — CRM Pipeline Front-End** closed. All UIS concepts passed, all verifiers green.

**Lost or new?** Read `.ai.ui/START_HERE.md`

---

## UI readiness

| State | Value | Date |
|-------|-------|------|
| ui-foundation-complete | **yes** | 2026-06-18 |
| screen-spec-ready | **yes** | 2026-06-18 |
| ui-implementation-ready | **yes** | 2026-06-18 |

## Active UI milestone

- **Milestone:** Batch J — CRM Pipeline Front-End
- **NEXT_UI:** [.work.ui/plans/NEXT_UI.md](../plans/NEXT_UI.md)

---

## Fresh start — first actions (UI)

1. **`@session-control start`**.
2. Read **`.cursorrules`** (UI block or full UI template).
3. Read **this file** and `.work.ui/plans/NEXT_UI.md`.
4. If foundation missing: **`@ui-design-foundation greenfield`**.
5. Close with **`@session-control close`** (optional commit).

### Conditional reads

| If the task touches… | Read first |
|----------------------|------------|
| Tokens / theme | `.work.ui/plans/foundation/*-02-design-tokens.md` |
| Screen map | `.work.ui/plans/foundation/*-04-screen-map.md` |
| Building UI | Approved `.work.ui/screens/<slug>/*-SCREEN-SPEC.md` |
| API behaviour | `.work/features/<slug>/*-SPEC.md` (link only) |
| Stack / commands | `DOCS_UI_STACK.md` |

---

## Open owner actions (UI)

| # | Action | Blocks | Owner |
|---|--------|--------|-------|
| - | (none) | | |

---

## What this cycle produced (UI)

| Date | Session | Artifacts |
|------|---------|-----------|
| 2025-06-11 | bootstrap | `.work.ui/` skeleton, DOCS_UI_STACK.md, merged .cursorrules |
| 2026-06-18 | foundation | Foundation docs 01-04 under `.work.ui/plans/foundation/` |
| 2026-06-18 | implementation | Full CRM front-end suite (see below) |
| 2026-06-19 | close + polish | All verifiers PASS, UIS-08/09 ship, Batch J closed, CATALOG.md populated, SkipLink fix, prospects-list SPEC Approved |

### Implementation artifacts

| Artifact | Type | Location |
|----------|------|----------|
| Design tokens (surface stack, spacing, shadows, z-index) | Tokens | `web/src/app/globals.css` |
| Badge | Component | `web/src/components/Badge.tsx` |
| Chip | Component | `web/src/components/Chip.tsx` |
| DataTable | Component | `web/src/components/DataTable.tsx` |
| Dialog | Component | `web/src/components/Dialog.tsx` |
| DropdownMenu | Component | `web/src/components/DropdownMenu.tsx` |
| Skeleton | Component | `web/src/components/Skeleton.tsx` |
| Prospects list page | Screen | `web/src/app/prospects/page.tsx` |
| Prospects detail page | Screen | `web/src/app/prospects/[id]/page.tsx` |
| Clients list page | Screen | `web/src/app/clients/page.tsx` |
| Clients detail page (with contacts) | Screen | `web/src/app/clients/[id]/page.tsx` |
| Project settings: client linking | Section | `web/src/app/projects/[id]/settings/ClientSettingsForm.tsx` |
| AppShell CRM nav links | Navigation | `web/src/components/AppShell.tsx` |
| SkipLink (a11y skip-to-content) | Component | `web/src/components/SkipLink.tsx` |
| BFF API proxy routes (10 route files) | API | `web/src/app/api/prospects/`, `api/clients/`, `api/projects/[id]/clients/`, `api/projects/[id]/client-access/` |

---

## Repository UI state

- **Token file:** web/src/app/globals.css
- **Catalog:** `.work.ui/design-system/CATALOG.md` (populated 2026-06-19)
- **Last visual verify:** 2026-06-19 — PASS
- **Last a11y audit:** 2026-06-19 — PASS
- **ADR location:** `.work.ui/decisions/` (default)

## Recent audit

| Audit | Verdict | Report |
|-------|---------|--------|
| ui-visual-verify milestone | **PASS** | `.work.ui/audits/20260619-cleanup-audit.md` |
| ui-accessibility-audit milestone | **PASS with gaps → resolved** | `.work.ui/audits/20260619-a11y-audit.md` |
| UIS-01 visual hierarchy | ✓ Pass | `.work.ui/audits/20260618-full-ui-audit.md` |
| UIS-02 responsive layout | ✓ Pass | `.work.ui/audits/20260618-full-ui-audit.md` |
| UIS-04 color contrast | ✓ Pass | `.work.ui/audits/20260618-full-ui-audit.md` |
| UIS-05 interaction patterns | ✓ Pass | `.work.ui/audits/20260618-full-ui-audit.md` |
| UIS-06 AI visual quality | ✓ Pass | `.work.ui/audits/20260618-full-ui-audit.md` |
| UIS-07 surface/control craft | ✓ Pass | `.work.ui/audits/20260618-full-ui-audit.md` |
| UIS-08 intuitive UX | ✓ Pass | `.work.ui/audits/uis-08-intuitive-ux.md` |
| UIS-09 data viz quality | ✓ Pass | `.work.ui/audits/uis-09-data-viz-quality.md` |

---

## Cross-link (Agent OS)

Keep **### UI layer** in `.work/context/HANDOFF.md` in sync when milestones close.

### UI layer
- Active UI milestone: Batch J — CRM Pipeline Front-End
- Foundation complete: yes · Screen-spec-ready: yes
- Implementation complete: yes
- NEXT_UI: `.work.ui/plans/NEXT_UI.md`
