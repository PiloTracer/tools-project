# Project template authoring

**Status** Implemented.

The Templates gallery gives superusers a **Create template** action and a **Use as starting point** action on process cards. Both open the dedicated `/templates/new` editor. The copy action seeds an independent draft from the chosen process. The gallery remains the reading surface for signed-in users, and the editor requires a superuser.

## Editor and preview

The left pane holds template details, ordered columns, item types, and starter tasks in that order. The right pane shows the working board, with starter tasks under their actual column and each item's existing work-type badge. Column completion has a visible **Finished** label. On narrow screens the preview stacks below the editor and is reachable from the editor header.

The screen uses the existing workspace typography and surface tokens. The board is the largest visual element beside the editor, with compact form rows, a shaded preview canvas, and the primary action reserved for **Save template**.

Native input, select, checkbox and radio controls use the workspace's field styles. Move buttons give keyboard and touch users the same ordering controls. The existing dialog contains bulk entry, reassignment, and discard confirmation. The editor announces changes to order and focuses the first field with an error on submit.

## States and actions

- A fresh draft begins with To do, In progress, Done, and a default Task type. A copied process brings along its column order, completion rules, item types, descriptions, and starter tasks. An unavailable source gives the administrator a path back to the gallery or to a fresh draft.
- Template details use a free-text team field with suggestions from the catalog. Starters use selectors tied to stable draft row IDs. Bulk entry treats each nonblank line as a title and validates the whole batch before insertion.
- Each column has a Color selector with Automatic and twelve named colors. The selection previews immediately. The builder, project board and task statuses share palette styles that choose shades from the active skin's color scheme. Finished steps show a text label regardless of their palette color.
- Removing a referenced column or item type requires reassignment. Removing the default type requires selecting its replacement. The editor keeps at least one column and one type.
- A tab-local draft can be restored or discarded. Save errors preserve the draft and show next actions. A confirmed save returns to the gallery with the saved process identified and a **Create project** link that preselects it.

## Verification

Check fresh and copied drafts, direct authorization, renamed references, accessible ordering, reassignment, bulk entry, reload recovery, network failure, and the preview against an actual project. Exercise the gallery and builder at desktop and mobile widths. [Feature rules](../../../.work/features/project-templates/20261122-SPEC.md)
