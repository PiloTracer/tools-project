import { useState, type FormEvent } from "react";

import { Dialog } from "@/components/Dialog";

import styles from "../templates.module.css";
import type { WorkflowRows } from "./TemplateFields";
import { titleIssue, type TemplateDraft } from "./template-draft";

type Removal = { kind: "remove"; group: WorkflowRows; id: string; dependentCount: number; replacesDefault: boolean };
export type EditorDialog = Removal | { kind: "bulk" } | { kind: "discard" };

const DIALOG_FORM_ID = "template-dialog-form";

export function TemplateDialog({
  dialog, draft, onClose, onRemove, onInsertTasks, onDiscard,
}: {
  dialog: EditorDialog | null;
  draft: TemplateDraft;
  onClose: () => void;
  onRemove: (kind: WorkflowRows, id: string, replacement: string) => void;
  onInsertTasks: (titles: string[], columnId: string, typeId: string) => void;
  onDiscard: () => void;
}) {
  const title = dialog?.kind === "bulk" ? "Paste task titles"
    : dialog?.kind === "discard" ? "Discard this draft?"
    : dialog?.group === "columns" ? "Remove column" : "Remove item type";

  return (
    <Dialog open={dialog !== null} onClose={onClose} title={title} actions={
      <>
        <button type="button" className="btn btn-secondary" onClick={onClose}
          data-dialog-autofocus={dialog?.kind === "discard" ? "" : undefined}>Cancel</button>
        {dialog?.kind === "discard" ? (
          <button type="button" className={`btn btn-secondary ${styles.discard}`} onClick={onDiscard}>Discard draft</button>
        ) : (
          <button type="submit" form={DIALOG_FORM_ID} className="btn btn-primary">
            {dialog?.kind === "bulk" ? "Add tasks" : "Replace and remove"}
          </button>
        )}
      </>
    }>
      {dialog?.kind === "bulk" ? <BulkTasks draft={draft} onInsert={onInsertTasks} /> : null}
      {dialog?.kind === "remove" ? <ReassignRows removal={dialog} draft={draft} onRemove={onRemove} /> : null}
      {dialog?.kind === "discard" ? <p className="muted">The template details and board you entered will be cleared.</p> : null}
    </Dialog>
  );
}

function ReassignRows({
  draft, removal, onRemove,
}: {
  draft: TemplateDraft;
  removal: Removal;
  onRemove: (kind: WorkflowRows, id: string, replacement: string) => void;
}) {
  const [replaceWith, setReplaceWith] = useState("");
  const { group, id, dependentCount, replacesDefault } = removal;
  const rows = group === "columns"
    ? draft.columns.map(({ id, label }) => ({ id, name: label || "Untitled column" }))
    : draft.types.map(({ id, name }) => ({ id, name: name || "Untitled item type" }));

  return (
    <form className="stack" id={DIALOG_FORM_ID} onSubmit={(event) => {
      event.preventDefault();
      if (replaceWith) onRemove(group, id, replaceWith);
    }}>
      <p className="muted">
        {dependentCount ? `${dependentCount} starter ${dependentCount === 1 ? "task uses" : "tasks use"} ${rows.find((row) => row.id === id)?.name}.` : null}
        {replacesDefault ? " Choose which item type becomes the default." : null}
      </p>
      <label className="field">
        <span className="label">Replace with</span>
        <select className="input" value={replaceWith} onChange={(event) => setReplaceWith(event.target.value)}
          required data-dialog-autofocus>
          <option value="" disabled>Choose a replacement</option>
          {rows.filter((row) => row.id !== id).map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
        </select>
      </label>
    </form>
  );
}

function BulkTasks({
  draft, onInsert,
}: {
  draft: TemplateDraft;
  onInsert: (titles: string[], columnId: string, typeId: string) => void;
}) {
  const [value, setValue] = useState("");
  const [columnId, setColumnId] = useState(draft.columns[0].id);
  const [typeId, setTypeId] = useState(
    draft.types.some(({ id }) => id === draft.defaultTypeId) ? draft.defaultTypeId : draft.types[0].id,
  );
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const lines = value.split(/\r\n|\n|\r/).map((title, index) => ({ title: title.trim(), line: index + 1 }))
      .filter(({ title }) => title);
    const invalid = lines.find(({ title }) => titleIssue(title));
    if (!lines.length || invalid) {
      setError(invalid ? `Line ${invalid.line}. ${titleIssue(invalid.title)}` : "Paste at least one task title.");
      document.getElementById("template-bulk-titles")?.focus();
      return;
    }
    onInsert(lines.map(({ title }) => title), columnId, typeId);
  }

  return (
    <form id={DIALOG_FORM_ID} className="stack" onSubmit={submit}>
      <div className="field">
        <label className="label" htmlFor="template-bulk-titles">One task title per line</label>
        <textarea id="template-bulk-titles" className="input" rows={6} value={value} onChange={(event) => {
          setValue(event.target.value);
          setError("");
        }} aria-invalid={error ? true : undefined} aria-describedby={error ? "template-bulk-error" : undefined}
          data-dialog-autofocus />
        {error ? <span id="template-bulk-error" className={styles.issue} role="alert">{error}</span> : null}
      </div>
      <div className={styles.detailFields}>
        <label className="field">
          <span className="label">Column</span>
          <select className="input" value={columnId} onChange={(event) => setColumnId(event.target.value)}>
            {draft.columns.map(({ id, label }) => <option key={id} value={id}>{label || "Untitled column"}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="label">Item type</span>
          <select className="input" value={typeId} onChange={(event) => setTypeId(event.target.value)}>
            {draft.types.map(({ id, name }) => <option key={id} value={id}>{name || "Untitled item type"}</option>)}
          </select>
        </label>
      </div>
    </form>
  );
}
