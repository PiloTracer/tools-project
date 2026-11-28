import type { ChangeEvent, ReactNode } from "react";

import { isWorkflowColor, WORKFLOW_COLORS, workflowTone } from "@/shared/workflow-colors";

import styles from "../templates.module.css";
import {
  draftField,
  type DraftIssues,
  type TemplateDraft,
} from "./template-draft";

export type WorkflowRows = "columns" | "types";

export function fieldError(id: string, issues: DraftIssues) {
  return issues[id] ? { "aria-invalid": true as const, "aria-describedby": `${id}-error` } : {};
}

function FieldIssue({ id, issue }: { id: string; issue: string | undefined }) {
  return issue ? <span id={`${id}-error`} className={styles.issue}>{issue}</span> : null;
}

function TextField({
  id, label, value, onChange, issue, multiline, quiet, list, required = true,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  issue?: string;
  multiline?: boolean;
  quiet?: boolean;
  list?: string;
  required?: boolean;
}) {
  const props = {
    id,
    className: "input",
    value,
    required,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value),
    "aria-invalid": issue ? true : undefined,
    "aria-describedby": issue ? `${id}-error` : undefined,
  };

  return (
    <div className="field">
      <label className={quiet ? styles.visuallyHidden : "label"} htmlFor={id}>{label}</label>
      {multiline ? <textarea {...props} rows={3} /> : (
        <input {...props} list={list} placeholder={quiet ? label : undefined} autoComplete="off" />
      )}
      <FieldIssue id={id} issue={issue} />
    </div>
  );
}

function SelectField({
  id, label, value, onChange, issue, children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  issue?: string;
  children: ReactNode;
}) {
  return (
    <div className="field">
      <label className="label" htmlFor={id}>{label}</label>
      <select
        id={id}
        className="input"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required
        aria-invalid={issue ? true : undefined}
        aria-describedby={issue ? `${id}-error` : undefined}
      >
        <option value="" disabled>Choose {label.toLowerCase()}</option>
        {children}
      </select>
      <FieldIssue id={id} issue={issue} />
    </div>
  );
}

function RowActions({
  name, index, count, onMove, onRemove,
}: {
  name: string;
  index: number;
  count: number;
  onMove: (step: -1 | 1) => void;
  onRemove: () => void;
}) {
  return (
    <div className={styles.rowActions}>
      <button
        type="button"
        className="btn btn-secondary"
        aria-label={`Move ${name} up`}
        title={`Move ${name} up`}
        disabled={index === 0}
        onClick={() => onMove(-1)}
      >↑</button>
      <button
        type="button"
        className="btn btn-secondary"
        aria-label={`Move ${name} down`}
        title={`Move ${name} down`}
        disabled={index === count - 1}
        onClick={() => onMove(1)}
      >↓</button>
      <button
        type="button"
        className="btn btn-ghost"
        aria-label={`Remove ${name}`}
        title={count === 1 ? "At least one is required" : `Remove ${name}`}
        disabled={count === 1}
        onClick={onRemove}
      >×</button>
    </div>
  );
}

export function TemplateFields({
  draft, teams, issues, onChange, onAddRow, onMove, onRemove, onAddItem, onOpenBulk,
}: {
  draft: TemplateDraft;
  teams: string[];
  issues: DraftIssues;
  onChange: (next: TemplateDraft) => void;
  onAddRow: (kind: WorkflowRows) => void;
  onMove: (kind: WorkflowRows, index: number, step: -1 | 1) => void;
  onRemove: (kind: WorkflowRows, id: string) => void;
  onAddItem: () => void;
  onOpenBulk: () => void;
}) {
  return (
    <div className={styles.fields}>
      <section className={styles.editorSection} aria-labelledby="template-details-heading">
        <h2 id="template-details-heading">Template details</h2>
        <div className={styles.detailFields}>
          <TextField id="template-name" label="Name" value={draft.name} issue={issues["template-name"]}
            onChange={(name) => onChange({ ...draft, name })} />
          <TextField id="template-team" label="Team" value={draft.team} issue={issues["template-team"]}
            list="template-teams" onChange={(team) => onChange({ ...draft, team })} />
          <datalist id="template-teams">{teams.map((team) => <option value={team} key={team} />)}</datalist>
        </div>
        <TextField id="template-description" label="Description (optional)" value={draft.description}
          issue={issues["template-description"]} multiline required={false} onChange={(description) => onChange({ ...draft, description })} />
      </section>

      <section className={styles.editorSection} aria-labelledby="template-columns-heading">
        <header className={styles.sectionHeader}>
          <div>
            <h2 id="template-columns-heading">Columns</h2>
            <p className="muted text-sm">Moving a task into a finished column closes it.</p>
          </div>
          <button id="template-columns" type="button" className="btn btn-secondary"
            {...fieldError("template-columns", issues)} onClick={() => onAddRow("columns")}>Add column</button>
        </header>
        <FieldIssue id="template-columns" issue={issues["template-columns"]} />
        <ol className={styles.editorRows}>
          {draft.columns.map((column, index) => {
            const labelId = draftField(column, "column", "label");
            const colorId = draftField(column, "column", "color");
            const update = (changes: Partial<typeof column>) => {
              onChange({ ...draft, columns: draft.columns.map((row) => row.id === column.id ? { ...row, ...changes } : row) });
            };
            return (
              <li key={column.id} className={styles.workflowRow}>
                <div className={styles.columnRow}>
                  <TextField id={labelId} label="Column name" value={column.label} quiet issue={issues[labelId]}
                    onChange={(label) => update({ label })} />
                  <label className={styles.check}>
                    <input type="checkbox" checked={column.finished}
                      aria-label={`Finished: ${column.label || "New column"}`}
                      onChange={(event) => update({ finished: event.target.checked })} />
                    Finished
                  </label>
                  <RowActions name={`${column.label || "New"} column`} index={index} count={draft.columns.length}
                    onMove={(step) => onMove("columns", index, step)} onRemove={() => onRemove("columns", column.id)} />
                </div>
                <div className={styles.colorField}>
                  <label className="label" htmlFor={colorId}>Color</label>
                  <select
                    id={colorId}
                    className="input workflow-status-input"
                    aria-label={`Color for ${column.label || "new column"}`}
                    {...fieldError(colorId, issues)}
                    data-workflow-color={workflowTone({ label: column.label, color: column.color, is_finished: column.finished, sort_order: index })}
                    value={column.color ?? ""}
                    onChange={(event) => {
                      const color = event.target.value;
                      update({ color: isWorkflowColor(color) ? color : null });
                    }}
                  >
                    <option value="">Automatic</option>
                    {WORKFLOW_COLORS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                  </select>
                  <FieldIssue id={colorId} issue={issues[colorId]} />
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <fieldset className={styles.editorSection} aria-labelledby="template-types-heading">
        <header className={styles.sectionHeader}>
          <div>
            <h2 id="template-types-heading">Item types</h2>
            <p className="muted text-sm">Choose the default for new tasks.</p>
          </div>
          <button id="template-types" type="button" className="btn btn-secondary"
            {...fieldError("template-types", issues)} onClick={() => onAddRow("types")}>Add item type</button>
        </header>
        <FieldIssue id="template-types" issue={issues["template-types"]} />
        <ol className={styles.editorRows}>
          {draft.types.map((type, index) => {
            const nameId = draftField(type, "type", "name");
            const descriptionId = draftField(type, "type", "description");
            const update = (changes: Partial<typeof type>) => {
              onChange({ ...draft, types: draft.types.map((row) => row.id === type.id ? { ...row, ...changes } : row) });
            };
            return (
              <li key={type.id} className={styles.typeRow}>
                <div className={styles.columnRow}>
                  <TextField id={nameId} label="Item type name" value={type.name} quiet issue={issues[nameId]}
                    onChange={(name) => update({ name })} />
                  <label className={styles.check}>
                    <input type="radio" name="template-default-type" checked={draft.defaultTypeId === type.id}
                      aria-label={`Set ${type.name || "new item type"} as default`}
                      onChange={() => onChange({ ...draft, defaultTypeId: type.id })} />
                    Default
                  </label>
                  <RowActions name={`${type.name || "New"} item type`} index={index} count={draft.types.length}
                    onMove={(step) => onMove("types", index, step)} onRemove={() => onRemove("types", type.id)} />
                </div>
                <TextField id={descriptionId} label="Item type description (optional)" value={type.description}
                  quiet required={false} issue={issues[descriptionId]} onChange={(description) => update({ description })} />
              </li>
            );
          })}
        </ol>
      </fieldset>

      <section className={styles.editorSection} aria-labelledby="template-items-heading">
        <header className={styles.sectionHeader}>
          <h2 id="template-items-heading">Starter tasks</h2>
          <div className={styles.inlineActions}>
            <button type="button" className="btn btn-ghost" disabled={!draft.columns.length || !draft.types.length}
              onClick={onOpenBulk}>Paste task titles</button>
            <button id="template-add-task" type="button" className="btn btn-secondary"
              disabled={!draft.columns.length || !draft.types.length} onClick={onAddItem}>Add task</button>
          </div>
        </header>
        {draft.items.length === 0 ? <p className="muted text-sm">Add tasks that every project should start with.</p> : null}
        <ul className={styles.editorRows}>
          {draft.items.map((item, index) => {
            const titleId = draftField(item, "item", "title");
            const columnId = draftField(item, "item", "column");
            const typeId = draftField(item, "item", "type");
            const update = (changes: Partial<typeof item>) => {
              onChange({ ...draft, items: draft.items.map((row) => row.id === item.id ? { ...row, ...changes } : row) });
            };
            return (
              <li key={item.id} className={styles.itemRow}>
                <div className={styles.itemTitle}>
                  <TextField id={titleId} label="Task title" value={item.title} quiet issue={issues[titleId]}
                    onChange={(title) => update({ title })} />
                  <button type="button" className="btn btn-ghost" aria-label={`Remove task ${item.title || "without a title"}`}
                    onClick={() => {
                      const adjacent = draft.items[index + 1] ?? draft.items[index - 1];
                      onChange({ ...draft, items: draft.items.filter(({ id }) => id !== item.id) });
                      requestAnimationFrame(() => {
                        document.getElementById(adjacent ? draftField(adjacent, "item", "title") : "template-add-task")?.focus();
                      });
                    }}>×</button>
                </div>
                <div className={styles.detailFields}>
                  <SelectField id={columnId} label="Column" value={draft.columns.some(({ id }) => id === item.columnId) ? item.columnId : ""}
                    onChange={(columnId) => update({ columnId })} issue={issues[columnId]}>
                    {draft.columns.map(({ id, label }) => <option key={id} value={id}>{label || "Untitled column"}</option>)}
                  </SelectField>
                  <SelectField id={typeId} label="Item type" value={draft.types.some(({ id }) => id === item.typeId) ? item.typeId : ""}
                    onChange={(typeId) => update({ typeId })} issue={issues[typeId]}>
                    {draft.types.map(({ id, name }) => <option key={id} value={id}>{name || "Untitled type"}</option>)}
                  </SelectField>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
