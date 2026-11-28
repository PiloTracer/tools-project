"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { CopyRefButton } from "@/components/CopyRefButton";
import { findWorkType, workTypeHue, WorkTypeBadge, type WorkTypeMark } from "@/components/WorkTypeBadge";
import { KanbanBoard } from "@/components/KanbanBoard";
import { AssigneePicker } from "@/components/AssigneePicker";
import { Dialog } from "@/components/Dialog";
import { toast } from "@/components/Toast";
import { WorkflowStatusBadge } from "@/components/WorkflowStatus";
import { apiRequest } from "@/shared/client/api";
import { taskLabel } from "@/shared/plan-text";
import { BASIC_TASK_COLUMNS, findWorkflowStep, type BoardColumn } from "@/shared/board-columns";
import { workflowTone } from "@/shared/workflow-colors";

import { MilestoneGroups, type MilestoneRow } from "./MilestoneGroups";

export type TaskRow = {
  id: string;
  ref: string | null;
  title: string;
  status: string;
  priority: string;
  assignee_id: string | null;
  due_at: string | null;
  is_todo: boolean;
  milestone_id?: string | null;
  plan_ref?: string | null;
  plan_state?: string;
  work_type_id?: string | null;
};

function StatusChoices({ columns }: { columns: BoardColumn[] }) {
  return columns.map((column) => (
    <option key={column.key} value={column.key}>
      {column.label}
    </option>
  ));
}

export function NewTaskForm({
  projectId,
  canEdit,
  components,
  workTypes,
  columns = BASIC_TASK_COLUMNS,
}: {
  projectId: string;
  canEdit: boolean;
  components: { id: string; name: string }[];
  workTypes: (WorkTypeMark & { is_default: boolean })[];
  columns?: BoardColumn[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState(columns[0]?.key ?? "todo");
  const [priority, setPriority] = useState("normal");
  const [componentId, setComponentId] = useState("");
  const [workTypeId, setWorkTypeId] = useState(
    () => workTypes.find((row) => row.is_default)?.id ?? "",
  );
  const [dueAt, setDueAt] = useState("");
  const [recurrence, setRecurrence] = useState("");
  const selectedType = findWorkType(workTypes, workTypeId);
  if (!canEdit) {
    return <p className="muted text-sm">Viewers cannot create tasks.</p>;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const body: Record<string, unknown> = {
      title: title.trim(),
      status,
      priority,
      is_todo: false,
    };
    if (componentId) {
      body.component_id = componentId;
    }
    if (workTypeId) {
      body.work_type_id = workTypeId;
    }
    if (dueAt) body.due_at = new Date(dueAt).toISOString();
    if (recurrence) body.recurrence = recurrence;
    const r = await fetch(`/api/projects/${projectId}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const text = await r.text();
    if (!r.ok) {
      try {
        const j = JSON.parse(text) as { detail?: string };
        toast(j.detail ?? text, "error");
      } catch {
        toast(text || `Error ${r.status}`, "error");
      }
      return;
    }
    toast("Task created");
    setTitle("");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="stack" style={{ gap: "0.65rem", maxWidth: "42rem" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "flex-end" }}>
        <label className="stack" style={{ flex: "2 1 200px", gap: "0.25rem" }}>
          <span className="text-sm muted">Title</span>
          <input
            className="input"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="stack" style={{ gap: "0.25rem" }}>
          <span className="text-sm muted">Status</span>
          <select className="input workflow-status-input" data-workflow-color={workflowTone(findWorkflowStep(columns, status))}
            value={status} onChange={(e) => setStatus(e.target.value)}>
            <StatusChoices columns={columns} />
          </select>
        </label>
        <label className="stack" style={{ gap: "0.25rem" }}>
          <span className="text-sm muted">Priority</span>
          <select className="input" value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="low">low</option>
            <option value="normal">normal</option>
            <option value="high">high</option>
            <option value="urgent">urgent</option>
          </select>
        </label>
        <label className="stack" style={{ gap: "0.25rem" }}>
          <span className="text-sm muted">Component</span>
          <select
            className="input"
            value={componentId}
            onChange={(e) => setComponentId(e.target.value)}
          >
            <option value="">—</option>
            {components.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="stack" style={{ gap: "0.25rem" }}>
          <span className="text-sm muted" style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
            Work type
            {selectedType ? <WorkTypeBadge workType={selectedType} /> : null}
          </span>
          <select
            className="input"
            value={workTypeId}
            onChange={(e) => setWorkTypeId(e.target.value)}
            style={
              selectedType
                ? { borderColor: `hsl(${workTypeHue(selectedType.key)} 72% 62% / 70%)` }
                : undefined
            }
          >
            {workTypes.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
        </label>
        <label className="stack" style={{ gap: "0.25rem" }}>
          <span className="text-sm muted">Repeats</span>
          <select className="input" value={recurrence} onChange={(e) => setRecurrence(e.target.value)}>
            <option value="">Does not repeat</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </label>
        <label className="stack" style={{ gap: "0.25rem" }}>
          <span className="text-sm muted">Due</span>
          <input className="input" type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
        </label>
        <button type="submit" className="btn btn-primary">
          Add task
        </button>
      </div>
    </form>
  );
}

export function TaskTable({
  projectId,
  tasks,
  canEdit,
  members,
  milestoneNames,
  taskHref,
  workTypes = [],
  columns = BASIC_TASK_COLUMNS,
}: {
  projectId: string;
  tasks: TaskRow[];
  canEdit: boolean;
  members: { user_id: string; email: string; role: string }[];
  milestoneNames?: Record<string, string>;
  /** Link builder that preserves the current view + filters. */
  taskHref?: (taskId: string) => string;
  workTypes?: WorkTypeMark[];
  columns?: BoardColumn[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<"ref" | "title" | "status" | "priority" | "due_at" | "assignee_id">("title");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [lastClickedId, setLastClickedId] = useState<string | null>(null);
  const [batchAction, setBatchAction] = useState<"status" | "priority" | "assignee" | null>(null);
  const [batchValue, setBatchValue] = useState("");
  const [showBatchDelete, setShowBatchDelete] = useState(false);
  const [batchBusy, setBatchBusy] = useState(false);

  const sorted = useMemo(() => {
    const out = [...tasks];
    const mul = sortDir === "asc" ? 1 : -1;
    out.sort((a, b) => {
      if (sortKey === "due_at") {
        const da = a.due_at ? new Date(a.due_at).getTime() : 0;
        const db = b.due_at ? new Date(b.due_at).getTime() : 0;
        return (da - db) * mul;
      }
      const va = (a[sortKey] ?? "").toString().toLowerCase();
      const vb = (b[sortKey] ?? "").toString().toLowerCase();
      return va.localeCompare(vb) * mul;
    });
    return out;
  }, [tasks, sortKey, sortDir]);

  function toggleSort(key: typeof sortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function thLabel(key: typeof sortKey, label: string) {
    const active = sortKey === key;
    const arrow = active ? (sortDir === "asc" ? " ▲" : " ▼") : "";
    return (
      <th style={{ padding: "0.5rem 0" }}>
        <button
          type="button"
          className="btn btn-ghost text-sm"
          style={{ padding: 0, fontWeight: 600, color: "var(--text)" }}
          onClick={() => toggleSort(key)}
        >
          {label}{arrow}
        </button>
      </th>
    );
  }

  async function removeTask(taskId: string) {
    setBusy(taskId);
    const r = await apiRequest(`/api/tasks/${taskId}`, { method: "DELETE" });
    setBusy(null);
    if (!r.ok) { toast(r.error, "error"); return; }
    setDeleteId(null);
    setSelectedIds((prev) => { const next = new Set(prev); next.delete(taskId); return next; });
    router.refresh();
  }

  async function setStatus(taskId: string, next: string) {
    setBusy(taskId);
    const r = await apiRequest(`/api/tasks/${taskId}/transition`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    setBusy(null);
    if (!r.ok) { toast(r.error, "error"); return; }
    router.refresh();
  }

  async function updateTask(taskId: string, patch: Record<string, unknown>) {
    setBusy(taskId);
    const r = await apiRequest(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    setBusy(null);
    if (!r.ok) { toast(r.error, "error"); return; }
    router.refresh();
  }

  function memberLabel(uid: string | null) {
    if (!uid) return "—";
    const m = members.find((m) => m.user_id === uid);
    return m ? m.email : `${uid.slice(0, 8)}…`;
  }

  function toggleSelect(id: string, shiftKey: boolean) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (shiftKey && lastClickedId) {
        const idx1 = sorted.findIndex((t) => t.id === lastClickedId);
        const idx2 = sorted.findIndex((t) => t.id === id);
        if (idx1 !== -1 && idx2 !== -1) {
          const [start, end] = idx1 < idx2 ? [idx1, idx2] : [idx2, idx1];
          for (let i = start; i <= end; i++) {
            next.add(sorted[i].id);
          }
        }
      } else if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
    setLastClickedId(id);
  }

  function selectAll() {
    if (selectedIds.size === sorted.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(sorted.map((t) => t.id)));
    }
  }

  function clearSelection() {
    setSelectedIds(new Set());
    setBatchAction(null);
    setBatchValue("");
  }

  async function executeBatchStatus() {
    if (selectedIds.size === 0 || !batchValue) return;
    setBatchBusy(true);
    const r = await apiRequest(`/api/tasks/batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: Array.from(selectedIds), status: batchValue }),
    });
    setBatchBusy(false);
    if (!r.ok) { toast(r.error, "error"); return; }
    toast(`Updated ${selectedIds.size} tasks`);
    clearSelection();
    router.refresh();
  }

  async function executeBatchPriority() {
    if (selectedIds.size === 0 || !batchValue) return;
    setBatchBusy(true);
    const r = await apiRequest(`/api/tasks/batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: Array.from(selectedIds), priority: batchValue }),
    });
    setBatchBusy(false);
    if (!r.ok) { toast(r.error, "error"); return; }
    toast(`Updated ${selectedIds.size} tasks`);
    clearSelection();
    router.refresh();
  }

  async function executeBatchAssignee() {
    if (selectedIds.size === 0) return;
    const uid = batchValue || null;
    setBatchBusy(true);
    const r = await apiRequest(`/api/tasks/batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: Array.from(selectedIds), assignee_id: uid }),
    });
    setBatchBusy(false);
    if (!r.ok) { toast(r.error, "error"); return; }
    toast(`Updated ${selectedIds.size} tasks`);
    clearSelection();
    router.refresh();
  }

  async function executeBatchDelete() {
    if (selectedIds.size === 0) return;
    setBatchBusy(true);
    let ok = true;
    for (const id of selectedIds) {
      const r = await apiRequest(`/api/tasks/${id}`, { method: "DELETE" });
      if (!r.ok) { toast(r.error, "error"); ok = false; break; }
    }
    setBatchBusy(false);
    if (ok) {
      toast(`Deleted ${selectedIds.size} tasks`);
      setShowBatchDelete(false);
      clearSelection();
      router.refresh();
    }
  }

  return (
    <div style={{ overflowX: "auto" }}>
      {selectedIds.size > 0 ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            padding: "0.5rem 0.75rem",
            marginBottom: "0.5rem",
            background: "var(--surface-elevated)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-sm)",
            flexWrap: "wrap",
          }}
        >
          <span className="text-sm" style={{ fontWeight: 600, marginRight: "0.5rem" }}>
            {selectedIds.size} selected
          </span>

          <select
            className="input text-sm workflow-status-input"
            style={{ padding: "0.25rem", minHeight: 0, maxWidth: 120 }}
            value={batchAction === "status" ? batchValue : ""}
            data-workflow-color={batchAction === "status" ? workflowTone(findWorkflowStep(columns, batchValue)) : undefined}
            onChange={(e) => { setBatchAction("status"); setBatchValue(e.target.value); }}
            disabled={batchBusy}
          >
            <option value="">Set status…</option>
            <StatusChoices columns={columns} />
          </select>

          <select
            className="input text-sm"
            style={{ padding: "0.25rem", minHeight: 0, maxWidth: 120 }}
            value={batchAction === "priority" ? batchValue : ""}
            onChange={(e) => { setBatchAction("priority"); setBatchValue(e.target.value); }}
            disabled={batchBusy}
          >
            <option value="">Set priority…</option>
            <option value="low">low</option>
            <option value="normal">normal</option>
            <option value="high">high</option>
            <option value="urgent">urgent</option>
          </select>

          <div style={{ position: "relative", display: "inline-block" }}>
            <select
              className="input text-sm"
              style={{ padding: "0.25rem", minHeight: 0, maxWidth: 140 }}
              value={batchAction === "assignee" ? batchValue : ""}
              onChange={(e) => { setBatchAction("assignee"); setBatchValue(e.target.value); }}
              disabled={batchBusy}
            >
              <option value="">Assign to…</option>
              <option value="">— Unassigned</option>
              {members.map((m) => (
                <option key={m.user_id} value={m.user_id}>{m.email}</option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="btn btn-sm btn-ghost"
            style={{ color: "var(--danger)" }}
            disabled={batchBusy}
            onClick={() => setShowBatchDelete(true)}
          >
            Delete {selectedIds.size}
          </button>

          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={clearSelection}
            disabled={batchBusy}
          >
            Clear
          </button>

          {batchAction === "status" && batchValue ? (
            <button type="button" className="btn btn-sm btn-primary" disabled={batchBusy} onClick={executeBatchStatus}>
              {batchBusy ? "…" : "Apply"}
            </button>
          ) : null}
          {batchAction === "priority" && batchValue ? (
            <button type="button" className="btn btn-sm btn-primary" disabled={batchBusy} onClick={executeBatchPriority}>
              {batchBusy ? "…" : "Apply"}
            </button>
          ) : null}
          {batchAction === "assignee" ? (
            <button type="button" className="btn btn-sm btn-primary" disabled={batchBusy} onClick={executeBatchAssignee}>
              {batchBusy ? "…" : "Apply"}
            </button>
          ) : null}
        </div>
      ) : null}

      <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "560px" }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid var(--border)" }}>
            {canEdit ? (
              <th style={{ padding: "0.5rem 0", width: "2rem" }}>
                <input
                  type="checkbox"
                  checked={selectedIds.size === sorted.length && sorted.length > 0}
                  onChange={selectAll}
                  style={{ cursor: "pointer" }}
                />
              </th>
            ) : null}
            {thLabel("ref", "Ref")}
            {thLabel("title", "Title")}
            <th style={{ padding: "0.5rem 0" }}>Type</th>
            <th style={{ padding: "0.5rem 0" }}>Milestone</th>
            {thLabel("status", "Status")}
            {thLabel("priority", "Priority")}
            {thLabel("due_at", "Due")}
            {thLabel("assignee_id", "Assignee")}
            {canEdit ? <th /> : null}
          </tr>
        </thead>
        <tbody>
          {sorted.map((t) => (
            <tr
              key={t.id}
              style={{
                borderBottom: "1px solid var(--border)",
                background: selectedIds.has(t.id) ? "var(--surface-elevated)" : undefined,
              }}
            >
              {canEdit ? (
                <td style={{ padding: "0.4rem 0" }}>
                  <input
                    type="checkbox"
                    checked={selectedIds.has(t.id)}
                    onChange={() => {}}
                    onClick={(e) => {
                      const shift = (e.nativeEvent as MouseEvent).shiftKey;
                      toggleSelect(t.id, shift);
                    }}
                    style={{ cursor: "pointer" }}
                  />
                </td>
              ) : null}
              <td className="muted text-sm" style={{ padding: "0.4rem 0", fontFamily: "var(--font-mono, monospace)", fontSize: "0.8rem", whiteSpace: "nowrap" }}>
                {t.ref || "—"}
                {t.ref ? <CopyRefButton code={t.ref} /> : null}
              </td>
              <td style={{ padding: "0.4rem 0" }}>
                <Link
                  href={taskHref ? taskHref(t.id) : `/projects/${projectId}/tasks/${t.id}`}
                  style={{ fontWeight: 600 }}
                  title={t.title}
                >
                  {taskLabel(t.title)}
                </Link>
                {t.plan_state === "obsolete" ? (
                  <span className="pill pill-muted" style={{ fontSize: "0.6rem", marginLeft: "0.35rem" }}>
                    obsolete
                  </span>
                ) : null}
                {t.plan_ref ? (
                  <span
                    className="muted text-sm"
                    style={{ marginLeft: "0.35rem", fontFamily: "var(--font-mono, monospace)", fontSize: "0.7rem" }}
                  >
                    {t.plan_ref}
                  </span>
                ) : null}
              </td>
              <td style={{ padding: "0.4rem 0.4rem 0.4rem 0" }}>
                {findWorkType(workTypes, t.work_type_id) ? (
                  <WorkTypeBadge workType={findWorkType(workTypes, t.work_type_id)!} />
                ) : (
                  <span className="muted">—</span>
                )}
              </td>
              <td className="muted text-sm" style={{ padding: "0.4rem 0", fontSize: "0.8rem" }}>
                {t.milestone_id ? milestoneNames?.[t.milestone_id] ?? "—" : "—"}
              </td>
              <td>
                {canEdit ? (
                  <select
                    className="input text-sm workflow-status-input"
                    style={{ padding: "0.25rem 0.35rem", minHeight: 0 }}
                    data-workflow-color={workflowTone(findWorkflowStep(columns, t.status))}
                    value={t.status}
                    disabled={busy === t.id}
                    onChange={(e) => setStatus(t.id, e.target.value)}
                  >
                    <StatusChoices columns={columns} />
                  </select>
                ) : (
                  <WorkflowStatusBadge status={t.status} step={findWorkflowStep(columns, t.status)} />
                )}
              </td>
              <td>
                {canEdit ? (
                  <select
                    className="input text-sm"
                    style={{ padding: "0.15rem 0.25rem", minHeight: 0, fontSize: "0.8rem" }}
                    value={t.priority}
                    disabled={busy === t.id}
                    onChange={(e) => updateTask(t.id, { priority: e.target.value })}
                  >
                    <option value="low">low</option>
                    <option value="normal">normal</option>
                    <option value="high">high</option>
                    <option value="urgent">urgent</option>
                  </select>
                ) : (
                  <span>{t.priority}</span>
                )}
              </td>
              <td>
                {canEdit ? (
                  <input
                    type="date"
                    className="input text-sm"
                    style={{ padding: "0.15rem 0.25rem", minHeight: 0, fontSize: "0.8rem", maxWidth: "140px" }}
                    value={t.due_at ? new Date(t.due_at).toISOString().slice(0, 10) : ""}
                    disabled={busy === t.id}
                    onChange={(e) => updateTask(t.id, { due_at: e.target.value ? new Date(e.target.value).toISOString() : null })}
                  />
                ) : (
                  <span className="muted text-sm">{t.due_at ? new Date(t.due_at).toLocaleDateString() : "—"}</span>
                )}
              </td>
              <td>
                {canEdit ? (
                  <AssigneePicker
                    members={members}
                    value={t.assignee_id}
                    onChange={(uid) => updateTask(t.id, { assignee_id: uid })}
                    disabled={busy === t.id}
                    compact
                  />
                ) : (
                  <span className="muted text-sm" title={t.assignee_id ?? ""}>{memberLabel(t.assignee_id)}</span>
                )}
              </td>
              {canEdit ? (
                <td>
                  <button
                    type="button"
                    className="btn btn-ghost text-sm"
                    disabled={busy === t.id}
                    onClick={() => setDeleteId(t.id)}
                  >
                    Delete
                  </button>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>

      <Dialog open={deleteId !== null} onClose={() => setDeleteId(null)} title="Delete task"
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setDeleteId(null)}>Cancel</button>
            <button type="button" className="btn btn-primary" style={{ background: "var(--danger)", color: "var(--text)", boxShadow: "none" }} onClick={() => deleteId && removeTask(deleteId)}>Delete</button>
          </>
        }
      >
        <p className="text-sm">Delete this task? This action cannot be undone.</p>
      </Dialog>

      <Dialog open={showBatchDelete} onClose={() => !batchBusy && setShowBatchDelete(false)} title={`Delete ${selectedIds.size} tasks`}
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setShowBatchDelete(false)} disabled={batchBusy}>Cancel</button>
            <button type="button" className="btn btn-primary" style={{ background: "var(--danger)", color: "var(--text)", boxShadow: "none" }} disabled={batchBusy} onClick={executeBatchDelete}>Delete {selectedIds.size}</button>
          </>
        }
      >
        <p className="text-sm">Delete {selectedIds.size} selected tasks? This action cannot be undone.</p>
      </Dialog>
    </div>
  );
}

export function TasksView({
  projectId,
  tasks,
  canEdit,
  members,
  milestones = [],
  initialMilestone = "",
  initialPlanState = "active",
  initialView,
  workTypes = [],
  columns,
}: {
  projectId: string;
  tasks: TaskRow[];
  canEdit: boolean;
  members: { user_id: string; email: string; role: string }[];
  milestones?: MilestoneRow[];
  initialMilestone?: string;
  initialPlanState?: string;
  initialView?: "milestones" | "board" | "table";
  workTypes?: WorkTypeMark[];
  columns?: BoardColumn[];
}) {
  const router = useRouter();
  const statusColumns = columns && columns.length > 0 ? columns : BASIC_TASK_COLUMNS;
  const defaultView: "milestones" | "board" | "table" =
    milestones.length > 0 ? "milestones" : "board";
  const [view, setView] = useState<"milestones" | "board" | "table">(initialView ?? defaultView);
  const [milestoneFilter, setMilestoneFilter] = useState(initialMilestone);
  const [planStateFilter, setPlanStateFilter] = useState(initialPlanState);
  const [titleFilter, setTitleFilter] = useState("");
  const [viewName, setViewName] = useState("");
  const [savedViews, setSavedViews] = useState<Record<string, { label: string; query: string }>>({});

  const milestoneNames = useMemo(() => {
    const map: Record<string, string> = {};
    for (const m of milestones) map[m.id] = m.key ? `${m.key} · ${m.name}` : m.name;
    return map;
  }, [milestones]);

  const visible = useMemo(
    () =>
      tasks.filter((t) => {
        if (milestoneFilter && (t.milestone_id ?? "") !== milestoneFilter) return false;
        if (planStateFilter !== "all" && (t.plan_state ?? "active") !== planStateFilter) return false;
        if (titleFilter.trim() && !t.title.toLowerCase().includes(titleFilter.trim().toLowerCase())) return false;
        return true;
      }),
    [tasks, milestoneFilter, planStateFilter, titleFilter],
  );

  const hidden = useMemo(
    () =>
      tasks.filter(
        (t) => planStateFilter !== "all" && (t.plan_state ?? "active") !== planStateFilter,
      ).length,
    [tasks, planStateFilter],
  );

  // Keep view + filters in the URL: refresh-proof, shareable, and the task detail page can
  // send the user straight back to the view they came from.
  function queryFor(
    nextView: "milestones" | "board" | "table" = view,
    nextMilestone: string = milestoneFilter,
    nextPlanState: string = planStateFilter,
  ): string {
    const qs = new URLSearchParams();
    if (nextView !== defaultView) qs.set("view", nextView);
    if (nextMilestone) qs.set("milestone", nextMilestone);
    if (nextPlanState !== "active") qs.set("plan_state", nextPlanState);
    if (titleFilter.trim()) qs.set("q", titleFilter.trim());
    return qs.toString();
  }

  function syncUrl(
    nextView: "milestones" | "board" | "table" = view,
    nextMilestone: string = milestoneFilter,
    nextPlanState: string = planStateFilter,
  ) {
    const qs = queryFor(nextView, nextMilestone, nextPlanState);
    router.replace(qs ? `/projects/${projectId}/tasks?${qs}` : `/projects/${projectId}/tasks`, {
      scroll: false,
    });
  }

  const returnQuery = queryFor();
  const taskHref = (taskId: string) =>
    `/projects/${projectId}/tasks/${taskId}${returnQuery ? `?${returnQuery}` : ""}`;

  useEffect(() => {
    void (async () => {
      const r = await fetch("/api/auth/me");
      if (!r.ok) return;
      const body = (await r.json()) as { ui_preferences?: { saved_views?: Record<string, { label: string; query: string }> } };
      const all = body.ui_preferences?.saved_views ?? {};
      const prefix = `tasks-${projectId}-`;
      const legacyKey = prefix.slice(0, 40);
      setSavedViews(Object.fromEntries(Object.entries(all).filter(([key]) => key === legacyKey || key.startsWith(prefix))));
    })();
  }, [projectId]);

  function applySaved(query: string) {
    const qs = new URLSearchParams(query);
    const nextView = (qs.get("view") as "milestones" | "board" | "table" | null) ?? defaultView;
    const nextMilestone = qs.get("milestone") ?? "";
    const nextPlan = qs.get("plan_state") ?? "active";
    const nextQ = qs.get("q") ?? "";
    setView(nextView);
    setMilestoneFilter(nextMilestone);
    setPlanStateFilter(nextPlan);
    setTitleFilter(nextQ);
    router.replace(query ? `/projects/${projectId}/tasks?${query}` : `/projects/${projectId}/tasks`, { scroll: false });
  }

  async function saveCurrentView(e: React.FormEvent) {
    e.preventDefault();
    const slug = viewName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24);
    if (!slug) return;
    const key = `tasks-${projectId}-${slug}`;
    const r = await fetch("/api/auth/me/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ saved_views: { [key]: { label: viewName.trim(), query: queryFor() } } }),
    });
    if (!r.ok) {
      toast("Could not save the view", "error");
      return;
    }
    const saved = await r.json() as { ui_preferences?: { saved_views?: Record<string, { label: string; query: string }> } };
    const view = saved.ui_preferences?.saved_views?.[key];
    if (!view) {
      toast("Could not save the view", "error");
      return;
    }
    setSavedViews((prev) => ({ ...prev, [key]: view }));
    setViewName("");
    toast("View saved");
  }

  const boardItems = useMemo(
    () =>
      visible.map((t) => {
        const workType = findWorkType(workTypes, t.work_type_id);
        return {
          ...t,
          title: taskLabel(t.title),
          mark: workType ? <WorkTypeBadge workType={workType} /> : null,
        };
      }),
    [visible, workTypes],
  );

  const shownMilestones = milestoneFilter
    ? milestones.filter((m) => m.id === milestoneFilter)
    : milestones;

  async function onStatusChange(taskId: string, newStatus: string) {
    const r = await apiRequest(`/api/tasks/${taskId}/transition`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    if (!r.ok) {
      toast(r.error, "error");
      return;
    }
    router.refresh();
  }

  function viewButton(kind: "milestones" | "board" | "table", label: string) {
    return (
      <button
        type="button"
        className={`btn ${view === kind ? "btn-primary" : "btn-ghost"} text-sm`}
        onClick={() => {
          setView(kind);
          syncUrl(kind, milestoneFilter, planStateFilter);
        }}
      >
        {label}
      </button>
    );
  }

  return (
    <div className="stack" style={{ gap: "0.75rem" }}>
      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
        <span className="text-sm muted">View:</span>
        {milestones.length > 0 ? viewButton("milestones", "Milestones") : null}
        {viewButton("board", "Board")}
        {viewButton("table", "Table")}
        <input
          className="input text-sm"
          value={titleFilter}
          onChange={(e) => setTitleFilter(e.target.value)}
          placeholder="Filter titles"
          aria-label="Filter titles"
          style={{ maxWidth: 180, minHeight: 0, padding: "0.25rem 0.4rem" }}
        />
      </div>
      <form onSubmit={saveCurrentView} style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", alignItems: "center" }}>
        {Object.entries(savedViews).map(([key, view]) => (
          <button key={key} type="button" className="btn btn-sm btn-secondary" onClick={() => applySaved(view.query)}>
            {view.label}
          </button>
        ))}
        <input className="input text-sm" value={viewName} onChange={(e) => setViewName(e.target.value)} placeholder="Save this view" style={{ maxWidth: 180, minHeight: 0 }} />
        <button type="submit" className="btn btn-sm btn-ghost">Save</button>
      </form>

      {milestones.length > 0 || tasks.some((t) => t.plan_state) ? (
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
          <span className="text-sm muted">Milestone:</span>
          <select
            className="input text-sm"
            style={{ padding: "0.25rem 0.35rem", minHeight: 0, maxWidth: "22rem" }}
            value={milestoneFilter}
            onChange={(e) => {
              setMilestoneFilter(e.target.value);
              syncUrl(view, e.target.value, planStateFilter);
            }}
          >
            <option value="">All milestones ({milestones.length})</option>
            {milestones.map((m) => (
              <option key={m.id} value={m.id}>
                {m.key ? `${m.key} · ` : ""}
                {m.name}
              </option>
            ))}
          </select>
          <span className="text-sm muted">Plan state:</span>
          <select
            className="input text-sm"
            style={{ padding: "0.25rem 0.35rem", minHeight: 0 }}
            value={planStateFilter}
            onChange={(e) => {
              setPlanStateFilter(e.target.value);
              syncUrl(view, milestoneFilter, e.target.value);
            }}
          >
            <option value="active">active</option>
            <option value="obsolete">obsolete</option>
            <option value="all">all</option>
          </select>
          <span className="text-sm muted">
            {visible.length} of {tasks.length} task(s)
          </span>
          {hidden > 0 ? (
            <button
              type="button"
              className="btn btn-ghost text-sm"
              onClick={() => {
                setPlanStateFilter("all");
                syncUrl(view, milestoneFilter, "all");
              }}
            >
              show {hidden} hidden
            </button>
          ) : null}
        </div>
      ) : null}

      {view === "milestones" ? (
        <MilestoneGroups
          projectId={projectId}
          milestones={shownMilestones}
          tasks={visible}
          onSetMilestoneFilter={(id) => {
            setMilestoneFilter(id);
            syncUrl(view, id, planStateFilter);
          }}
          taskHref={taskHref}
          workTypes={workTypes}
          columns={columns}
        />
      ) : view === "board" ? (
        <KanbanBoard
          projectId={projectId}
          items={boardItems}
          canEdit={canEdit}
          onStatusChange={onStatusChange}
          kind="task"
          linkPath={(t) => taskHref(t.id)}
          columns={columns && columns.length > 0 ? columns : undefined}
        />
      ) : (
        <TaskTable
          projectId={projectId}
          tasks={visible}
          canEdit={canEdit}
          members={members}
          milestoneNames={milestoneNames}
          taskHref={taskHref}
          workTypes={workTypes}
          columns={statusColumns}
        />
      )}
    </div>
  );
}
