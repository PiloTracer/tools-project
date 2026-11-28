## AI change risk summary

- AI-assisted: yes — the template builder and workflow colors were produced in an agent session. This pass re-verified that tree and fixed the workspace-search type error. No `human-only` declaration.
- Boundaries crossed: 2 — API catalog and planning (`project_templates`, `planning` calendar, schema) and the web template builder, board, and calendar. No new auth rule and no new third-party package.
- New cross-boundary deps: the calendar read joins a task to its board column so the agenda can show the column color. Project creation already copied a template; it now also copies `color`.
- Test isolation: ok — `pytest tests/` **202 passed** in the API container after the palette migration was applied twice. Web `tsc --noEmit` and `eslint` passed. `pyright .` failed on a pre-existing search filter type, then passed after the filter list was annotated.
- Human architectural review: not required for a second model — the change does not widen who can read or write project data. Template creation stays superuser-only, and the calendar stays limited to projects the user belongs to.
- Blast radius: if column colors are copied wrong, a new project shows the wrong board colors; existing projects stay as they are. If the calendar join matches the wrong column, an agenda row shows the wrong color or, without the unique column key, could repeat a task. The unique index on `(project_id, key)` prevents that repeat. If template validation is wrong, a bad template is saved or a valid one is rejected. Tier: measured for tests, lint, types, and the double migration; estimated for the visual calendar and gallery.

## Recommendation

merge_ok

## Conditions if merge_with_conditions
