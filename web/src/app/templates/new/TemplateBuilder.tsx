"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";

import type { ProjectTemplate } from "@/shared/project-templates";

import styles from "../templates.module.css";
import { TemplateBoardPreview } from "./TemplateBoardPreview";
import { TemplateDialog, type EditorDialog } from "./TemplateDialog";
import { TemplateFields, type WorkflowRows } from "./TemplateFields";
import {
  createDraft, draftField, moveRow, prepareTemplate, readDraft, validationIssues,
  type DraftIssues, type DraftItem, type TemplateDraft,
} from "./template-draft";

function subscribeToHydration(onChange: () => void) {
  // The server snapshot is "not ready". Notify once after subscribe so React
  // reads the client snapshot and mounts the editor. A silent subscribe leaves
  // the placeholder on screen.
  const timer = window.setTimeout(onChange, 0);
  return () => window.clearTimeout(timer);
}
function clientReady() { return true; }
function serverReady() { return false; }

function recoverDraft(key: string) {
  try {
    return readDraft(sessionStorage.getItem(key));
  } catch {
    return null;
  }
}

function writeDraft(key: string, draft: TemplateDraft | null): boolean {
  try {
    if (draft) sessionStorage.setItem(key, JSON.stringify(draft));
    else sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

function focusField(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

export function TemplateBuilder({
  userId, source, teams,
}: {
  userId: string;
  source?: ProjectTemplate;
  teams: string[];
}) {
  "use no memo";
  const hydrated = useSyncExternalStore(subscribeToHydration, clientReady, serverReady);
  const storageKey = `project-template-draft:v1:${userId}`;
  if (!hydrated) return <p className="muted" role="status">Opening the template editor…</p>;
  return <DraftRecovery key={storageKey} source={source} teams={teams} storageKey={storageKey} />;
}

function DraftRecovery({ source, teams, storageKey }: {
  source?: ProjectTemplate;
  teams: string[];
  storageKey: string;
}) {
  const [stored] = useState(() => recoverDraft(storageKey));
  const [choice, setChoice] = useState<{ restored?: TemplateDraft } | null>(null);
  if (stored && choice === null) {
    return (
      <section className={styles.recovery} aria-labelledby="template-recovery-title">
        <h2 id="template-recovery-title">Resume your draft?</h2>
        <p className="muted">{stored.name.trim() || "An untitled template"} is saved in this tab.</p>
        <div className={styles.inlineActions}>
          <button type="button" className="btn btn-primary" onClick={() => {
            setChoice({ restored: stored });
            focusField("template-name");
          }}>Restore draft</button>
          <button type="button" className="btn btn-secondary" onClick={() => {
            writeDraft(storageKey, null);
            setChoice({});
            focusField("template-name");
          }}>Discard and start over</button>
        </div>
      </section>
    );
  }

  return <TemplateEditor source={source} restored={choice?.restored} teams={teams} storageKey={storageKey} />;
}

function saveMessage(status: number, detail: unknown) {
  if (status === 401) return "Your session expired. Sign in again to keep working on this draft.";
  if (status === 403) return "An administrator account is required to save a template.";
  if (status === 409) return "Another save took the same template key. Try saving again.";
  if (detail === "invalid_template") return "Check that column and item type names are distinct and each starter task has a valid assignment.";
  return "The template could not be saved. Try again.";
}

function TemplateEditor({
  source, restored, teams, storageKey,
}: {
  source?: ProjectTemplate;
  restored?: TemplateDraft;
  teams: string[];
  storageKey: string;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => restored ?? createDraft(source));
  const [dirty, setDirty] = useState(Boolean(restored));
  const [draftStored, setDraftStored] = useState(Boolean(restored));
  const [attempted, setAttempted] = useState(false);
  const [serverIssues, setServerIssues] = useState<DraftIssues>({});
  const [saveError, setSaveError] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [announcement, setAnnouncement] = useState("");
  const [dialog, setDialog] = useState<EditorDialog | null>(null);

  const prepared = attempted ? prepareTemplate(draft) : null;
  const issues = { ...prepared?.issues, ...serverIssues };

  function changeDraft(next: TemplateDraft) {
    setDraft(next);
    setDirty(true);
    setDraftStored(writeDraft(storageKey, next));
    setServerIssues({});
  }

  function addRow(kind: WorkflowRows) {
    const id = crypto.randomUUID();
    if (kind === "columns") {
      const column = { id, label: "", finished: false };
      changeDraft({ ...draft, columns: [...draft.columns, column] });
      focusField(draftField(column, "column", "label"));
    } else {
      const type = { id, name: "", description: "" };
      changeDraft({ ...draft, types: [...draft.types, type], defaultTypeId: draft.defaultTypeId || id });
      focusField(draftField(type, "type", "name"));
    }
  }

  function reorder(kind: WorkflowRows, index: number, step: -1 | 1) {
    const destination = index + step;
    if (destination < 0 || destination >= draft[kind].length) return;
    if (kind === "columns") {
      changeDraft({ ...draft, columns: moveRow(draft.columns, index, step) });
      setAnnouncement(`${draft.columns[index].label || "Column"} moved to position ${destination + 1}.`);
    } else {
      changeDraft({ ...draft, types: moveRow(draft.types, index, step) });
      setAnnouncement(`${draft.types[index].name || "Item type"} moved to position ${destination + 1}.`);
    }
  }

  function removeRow(kind: WorkflowRows, id: string, replacement: string) {
    const index = draft[kind].findIndex((row) => row.id === id);
    const adjacent = draft[kind][index + 1] ?? draft[kind][index - 1];
    if (kind === "columns") {
      changeDraft({
        ...draft,
        columns: draft.columns.filter((column) => column.id !== id),
        items: draft.items.map((item) => item.columnId === id ? { ...item, columnId: replacement } : item),
      });
    } else {
      changeDraft({
        ...draft,
        types: draft.types.filter((type) => type.id !== id),
        defaultTypeId: draft.defaultTypeId === id ? replacement : draft.defaultTypeId,
        items: draft.items.map((item) => item.typeId === id ? { ...item, typeId: replacement } : item),
      });
    }
    setDialog(null);
    setAnnouncement(kind === "columns" ? "Column removed." : "Item type removed.");
    focusField(adjacent
      ? (kind === "columns" ? draftField(adjacent, "column", "label") : draftField(adjacent, "type", "name"))
      : `template-${kind}`);
  }

  function requestRemoval(kind: WorkflowRows, id: string) {
    if (draft[kind].length <= 1) return;
    const dependentCount = draft.items.filter((item) => (kind === "columns" ? item.columnId : item.typeId) === id).length;
    const replacesDefault = kind === "types" && id === draft.defaultTypeId;
    if (dependentCount || replacesDefault) {
      setDialog({ kind: "remove", group: kind, id, dependentCount, replacesDefault });
    } else {
      removeRow(kind, id, "");
    }
  }

  function insertTasks(titles: string[], columnId: string, typeId: string) {
    const items = titles.map((title): DraftItem => ({ id: crypto.randomUUID(), title, columnId, typeId }));
    changeDraft({ ...draft, items: [...draft.items, ...items] });
    setDialog(null);
    focusField(draftField(items[0], "item", "title"));
  }

  function addItem(columnId = draft.columns[0]?.id) {
    if (!columnId || !draft.types.length) return;
    const typeId = draft.types.some(({ id }) => id === draft.defaultTypeId)
      ? draft.defaultTypeId
      : draft.types[0].id;
    insertTasks([""], columnId, typeId);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) return;
    const { issues, payload } = prepareTemplate(draft);
    setAttempted(true);
    setServerIssues({});
    setSaveError("");
    setUncertain(false);
    if (!payload) {
      focusField(Object.keys(issues)[0]);
      return;
    }

    savingRef.current = true;
    setSaving(true);
    let saved = false;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 20_000);
    try {
      const response = await fetch("/api/project-templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const result = await response.json().catch(() => null);
      if (response.status === 201 && typeof result?.key === "string" && result.key) {
        writeDraft(storageKey, null);
        router.replace(`/templates?created=${encodeURIComponent(result.key)}`);
        saved = true;
      } else if (response.status >= 500 || response.ok) {
        setUncertain(true);
      } else {
        const fieldIssues = validationIssues(result?.detail, draft);
        setServerIssues(fieldIssues);
        setSaveError(Object.keys(fieldIssues).length ? "Review the highlighted fields." : saveMessage(response.status, result?.detail));
        if (Object.keys(fieldIssues).length) focusField(Object.keys(fieldIssues)[0]);
      }
    } catch {
      setUncertain(true);
    } finally {
      window.clearTimeout(timeout);
      if (!saved) {
        savingRef.current = false;
        setSaving(false);
      }
    }
  }

  return (
    <>
      <form className={styles.builder} onSubmit={save} noValidate aria-busy={saving}>
        <div className={styles.editorToolbar}>
          <div className={styles.toolbarDetails}>
            <Link href="#template-preview" className={styles.previewJump}>Board preview ↓</Link>
            {dirty ? (
              <span className="muted text-sm">{draftStored ? "Draft saved in this tab" : "Draft recovery is unavailable in this tab"}</span>
            ) : null}
          </div>
          <div className={styles.toolbarActions}>
            {dirty ? <button type="button" className="btn btn-ghost" disabled={saving}
              onClick={() => setDialog({ kind: "discard" })}>Discard draft</button> : null}
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving…" : "Save template"}
            </button>
          </div>
        </div>
        {saveError ? <p className={styles.saveError} role="alert">{saveError}</p> : null}
        {uncertain ? (
          <p className={styles.saveError} role="alert">
            We could not confirm the save. Check the gallery before trying again.{" "}
            <Link href="/templates">Open Templates</Link>
          </p>
        ) : null}
        {attempted && !saveError && !uncertain && prepared?.payload === null ? (
          <p className={styles.saveError} role="alert">Review the highlighted fields before saving.</p>
        ) : null}
        <fieldset className={styles.editorLayout} disabled={saving}>
          <TemplateFields
            draft={draft} teams={teams} issues={issues} onChange={changeDraft} onAddRow={addRow}
            onMove={reorder} onRemove={requestRemoval} onAddItem={() => addItem()}
            onOpenBulk={() => setDialog({ kind: "bulk" })}
          />
          <TemplateBoardPreview draft={draft} onAddItem={addItem} />
        </fieldset>
        <p className={styles.visuallyHidden} role="status">{announcement}</p>
      </form>
      <TemplateDialog
        dialog={dialog} draft={draft} onClose={() => setDialog(null)} onRemove={removeRow}
        onInsertTasks={insertTasks} onDiscard={() => {
          writeDraft(storageKey, null);
          setDialog(null);
          router.replace("/templates");
        }}
      />
    </>
  );
}
