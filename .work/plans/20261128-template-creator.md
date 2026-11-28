# Project template creator plan

**Status** Implemented and verified in development.

Give superusers a dedicated template builder that shows the task board as they define its workflow. They can start with a simple board or copy a process from the catalog, then shape the columns, item types, and starter items together.

## How templates work today

- The catalog is shared across tenants. Signed-in users can read it. Creating a template requires a superuser. The catalog response already includes the full definition, with ordered columns, item types, and starter items that reference them by key. The gallery uses only the display fields. [Catalog API](../../api/app/routers/project_templates.py#L31) · [Data model](../../api/app/models/project_template.py#L13) · [Gallery](../../web/src/app/templates/page.tsx#L8)
- Project creation defaults to Basic, which uses the standard task board and work-type seed. A process template copies its board and work types onto the new project and creates its starter tasks in the same transaction. A task placed in a finished column starts closed. Customer onboarding also uses the copy service when the sales pipeline creates a project. [Project creation](../../api/app/routers/projects.py#L190) · [Copy service](../../api/app/services/project_templates.py#L61) · [Pipeline](../../api/app/services/pipeline_service.py#L92)
- The creator sits below the gallery and encodes columns and item types with asterisks and starter items with pipes. It silently drops incomplete starter items, reports backend error codes directly, and leaves the save button busy when the request throws. It offers no preview, and editing a column or type name means revisiting every starter item that uses the name. [Current creator](../../web/src/app/templates/TemplatesClient.tsx#L32)
- The API derives keys of up to 32 characters from names and validates one default item type and valid item references. Column duplicate detection checks the generated key against a map indexed by normalized **labels**. Different labels that produce the same slug can reach the unique index and be reported as a template-key conflict. Required strings are length-checked before the router trims them, so whitespace-only names and titles can pass the input schema. [Create endpoint](../../api/app/routers/project_templates.py#L90) · [Slug rules](../../api/app/services/project_templates.py#L28) · [Request schema](../../api/app/schemas.py#L256) · [Unique indexes](../../sql/schema_indexes.sql#L160)

## Proposed experience

### Start with a board

- Add **Create template** at the top of `/templates` and **Use as starting point** on process-template cards, both for superusers. Open a dedicated `/templates/new` route. A fresh draft starts with To do, In progress, and Done, plus a default Task type. Copying a process brings over its columns, completion flags, item types, descriptions, and starter items as an independent draft with an editable name and team.
- Show suggested team names from the catalog while allowing a new team name. Give the builder a clear return path to the gallery and guard the route on the server using the same superuser check as the creation API.

### Build the workflow and see the result

- **Columns.** Edit labels in place, add and remove rows, change order with labeled move buttons, and mark any column **Finished**. Explain that entering a finished column closes a task. The preview follows every edit.
- **Item types.** Add and reorder named types with optional descriptions and use a radio group to set the single default. Show the existing work-type badges in the preview.
- **Starter items.** Add a task title and pick its column and type from the current draft. Offer **Paste task titles** for adding several items to the same column and type, with each nonblank line treated as a literal title and validated before insertion. Additions made from a preview column start with that column and the default type selected.
- **Live preview.** Show the ordered board and its real starter cards, with their types and finished state. Use the workspace's current visual language and board styling. Keep the editor and preview side by side on wide screens and offer a reachable, stacked preview on smaller screens. Keep editor actions usable with a keyboard and touch.

### Keep work recoverable

- Use stable draft IDs for columns and types so renaming or reordering preserves assignments. When removing a row with dependent items, show how many items use it and require a destination for reassignment. Require at least one column and one type, with a replacement default if the current default is removed.
- Keep one recovery draft per signed-in administrator in the current tab using session storage. Offer restore or discard when re-entering the builder, including when arriving from a different template. Clear the saved draft once the API confirms creation or the user discards it.
- Put validation messages beside the affected inputs and focus the first error when a save is blocked. Preserve the draft through validation, permission, and network errors. Prevent concurrent saves from the form and avoid automatic resubmission when the outcome is uncertain. On success, return to the gallery, identify the saved template by its returned key, and offer **Create project** with that template preselected.

## Implementation order

1. **Specify the authoring flow.** Cover fresh and copy flows, preview behavior, focus, mobile layout, recovery, and success in a screen amendment. Record the backend validation corrections alongside the feature rules. [Screen specification](../../.work.ui/screens/project-templates/20261122-SCREEN-SPEC.md) · [Feature rules](../features/project-templates/20261122-SPEC.md)
2. **Build the draft and validation.** Map the catalog response into draft rows by key and serialize by resolving draft IDs to current column labels and item type names. Use the current request shapes and maximum field lengths. Detect blank required values, duplicate generated keys, invalid references, and missing defaults. Validate required text after trimming and classify column-key collisions as invalid templates in the API. Map structured validation responses and known API errors to readable feedback. Use the existing database model and copy service.
3. **Connect the builder to the product.** Wire the gallery actions, the editor and preview, guarded recovery, and save feedback. Pass the returned key to the project creation form on the explicit **Create project** action. Resolve the key against the catalog before using it, and surface unavailable templates. Seed the standard project-creation entry with Basic.
4. **Verify through normal entry points.** Run the template and broader API tests, web lint and TypeScript checks, and desktop, mobile, and keyboard browser checks in the dev setup. Compare the preview against an actual new project's board, types, and starter tasks. Check the authorization boundary and that creating a copy leaves the source process and its existing projects intact.

## Acceptance checks

- A superuser can create a template from a fresh draft or a catalog process. A standard user can browse and use templates. The new route and POST reject direct unauthorized access.
- Renaming and reordering columns or types preserves assignments. Deleting a referenced row requires reassignment. Bulk paste preserves punctuation and identifies invalid input before adding rows.
- The editor flags duplicate slugs and missing fields, preserves the draft after a failed request or refresh, and prevents double submission. The API rejects blank required values and column-key collisions before writing rows.
- The saved template is visible in the gallery and selectable for project creation. A resulting project has the preview's column order, default type, task placements, and finished-task behavior. Basic and customer onboarding exercise their existing creation paths in regression coverage.

## Verification

- The API suite passed all 202 tests, including Basic, customer onboarding, trimmed input, duplicate generated keys, and workflow color validation and copying. Ruff passed for the changed Python files.
- Web lint, TypeScript, the production image build, and the UI style check passed. The build reported the existing Next.js middleware deprecation warning.
- Chromium verified fresh and copied templates, keyboard ordering and focus, bulk entry, reassignment, recovery and discard, mobile layout, permissions, and a single save under duplicate submit events. A project created through the gallery matched the preview's column order, task placements, work types, and finished behavior.
- The 12 workflow colors had minimum text contrast of 6.33:1 across light and dark in Chromium. The board matched the preview in both schemes, and the chosen color also appeared in task detail, the task table, and Calendar. Reapplying the palette migration twice preserved the development schema hash.
