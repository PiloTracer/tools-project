import { WorkTypeBadge } from "@/components/WorkTypeBadge";
import { WorkflowStepHeading } from "@/components/WorkflowStatus";

import styles from "../templates.module.css";
import { templateSlug, type DraftItem, type TemplateDraft } from "./template-draft";

export function TemplateBoardPreview({
  draft,
  onAddItem,
}: {
  draft: TemplateDraft;
  onAddItem: (columnId: string) => void;
}) {
  const itemsByColumn = new Map<string, DraftItem[]>(draft.columns.map(({ id }) => [id, []]));
  const types = new Map(draft.types.map((type) => [type.id, type]));
  for (const item of draft.items) itemsByColumn.get(item.columnId)?.push(item);

  return (
    <aside className={styles.preview} aria-labelledby="template-preview">
      <header className={styles.previewHeading}>
        <h2 id="template-preview" tabIndex={-1}>Board preview</h2>
        <p>{draft.name.trim() || "Untitled template"}</p>
      </header>
      {draft.columns.length ? (
        <div className={styles.board} role="region" aria-label="Preview columns" tabIndex={0}>
          {draft.columns.map((column, index) => {
            const items = itemsByColumn.get(column.id) ?? [];
            const columnName = column.label.trim() || "Untitled column";
            return (
              <section key={column.id} className={styles.lane} data-finished={column.finished}
                aria-labelledby={`preview-column-${column.id}`}>
                <WorkflowStepHeading
                  step={{ label: columnName, color: column.color, is_finished: column.finished, sort_order: index }}
                  count={items.length}
                  headingId={`preview-column-${column.id}`}
                />
                {items.length ? (
                  <ul className={styles.starterCards}>
                    {items.map((item) => {
                      const type = types.get(item.typeId);
                      return (
                        <li key={item.id} className={styles.starterCard}>
                          <span>{item.title.trim() || "Untitled task"}</span>
                          {type ? <WorkTypeBadge workType={{ id: type.id, key: templateSlug(type.name), name: type.name.trim() || "Untitled type" }} /> : null}
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
                <button type="button" className={`btn btn-ghost ${styles.laneAdd}`}
                  aria-label={`Add task to ${columnName}`} disabled={!draft.types.length}
                  onClick={() => onAddItem(column.id)}>+ Add task</button>
              </section>
            );
          })}
        </div>
      ) : <p className="muted text-sm">Add a column to preview the board.</p>}
    </aside>
  );
}
