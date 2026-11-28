"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { WorkflowStatusBadge } from "@/components/WorkflowStatus";
import type { SavedView } from "@/shared/types/me";
import type { WorkflowStep } from "@/shared/workflow-colors";

export type CalendarTask = {
  id: string;
  title: string;
  status: string;
  workflow_step?: WorkflowStep | null;
  due_at: string | null;
  project_id: string;
  project_name: string;
  recurrence: string | null;
};

const weekday = new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" });
const dayNumber = new Intl.DateTimeFormat("en", { day: "numeric", timeZone: "UTC" });
const monthYear = new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" });
const projectViewKey = /^tasks-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{10,12}(?:-|$)/i;

function calendarViews(views: Record<string, SavedView>) {
  return Object.fromEntries(Object.entries(views).filter(([key]) => !projectViewKey.test(key)));
}

export function CalendarAgenda({
  tasks,
  initialViews,
}: {
  tasks: CalendarTask[] | null;
  initialViews: Record<string, SavedView>;
}) {
  const [views, setViews] = useState(() => calendarViews(initialViews));
  const [active, setActive] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [viewName, setViewName] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const term = query.trim();
  const matches = tasks?.filter(({ title }) => title.toLocaleLowerCase().includes(term.toLocaleLowerCase())) ?? [];
  const groups = new Map<string, CalendarTask[]>();
  for (const task of matches) {
    const day = task.due_at?.slice(0, 10) ?? "";
    const rows = groups.get(day);
    if (rows) rows.push(task);
    else groups.set(day, [task]);
  }

  function applyView(key: string | null) {
    setActive(key);
    setQuery(key ? views[key].query : "");
    setNotice({ text: key ? `Applied “${views[key].label}”.` : "Showing all dated tasks." });
  }

  async function savePreferences(patch: Record<string, { label?: string; query?: string; remove?: boolean }>) {
    const response = await fetch("/api/auth/me/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ saved_views: patch }),
    });
    if (!response.ok) throw new Error("Save failed");
    const body = await response.json() as { ui_preferences?: { saved_views?: Record<string, SavedView> } };
    return calendarViews(body.ui_preferences?.saved_views ?? {});
  }

  async function saveView(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const name = viewName.trim();
    if (!name) {
      setNotice({ text: "Enter a name for this view.", error: true });
      return;
    }
    const existing = Object.entries(views).find(([, view]) => view.label.toLocaleLowerCase() === name.toLocaleLowerCase());
    const key = existing?.[0] ?? `calendar-${crypto.randomUUID().replace(/-/g, "").slice(0, 31)}`;
    setSaving(true);
    setNotice(null);
    try {
      const savedViews = await savePreferences({ [key]: { label: name, query: term } });
      if (!savedViews[key]) throw new Error("Saved view missing");
      setViews(savedViews);
      setActive(key);
      setQuery(savedViews[key].query);
      setViewName("");
      setNotice({ text: existing ? `Updated “${name}”.` : `Saved “${name}”.` });
    } catch {
      setNotice({ text: "Could not save this view. Try again.", error: true });
    } finally {
      setSaving(false);
    }
  }

  async function removeView(key: string) {
    if (saving) return;
    const view = views[key];
    if (!view) return;
    setSaving(true);
    setNotice(null);
    try {
      const savedViews = await savePreferences({ [key]: { remove: true } });
      setViews(savedViews);
      if (active === key) {
        setActive(null);
        setQuery("");
      }
      setNotice({ text: `Removed “${view.label}”.` });
    } catch {
      setNotice({ text: "Could not remove this view. Try again.", error: true });
    } finally {
      setSaving(false);
    }
  }

  const currentView = active ? views[active]?.label : null;

  return (
    <>
      <section className="workbench-panel workbench-calendar-controls" aria-label="Calendar filters">
        <div className="workbench-calendar-search">
          <label className="field">
            <span className="label">Filter by task title</span>
            <input
              type="search"
              className="input"
              value={query}
              maxLength={200}
              placeholder="Search task titles"
              disabled={saving}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(null);
                setNotice(null);
              }}
            />
          </label>
          <details className="workbench-calendar-save">
            <summary>Save current view</summary>
            <form className="workbench-actions" onSubmit={saveView} aria-busy={saving}>
              <label className="field">
                <span className="label">View name</span>
                <input className="input" value={viewName} onChange={(event) => setViewName(event.target.value)} maxLength={80} required />
              </label>
              <button className="btn btn-secondary" type="submit" disabled={saving}>{saving ? "Saving…" : "Save view"}</button>
            </form>
          </details>
        </div>
        <div className="workbench-calendar-views">
          <h2>Saved views</h2>
          <div className="workbench-actions" aria-label="Saved views">
            <button type="button" className="workbench-view" aria-pressed={!active && !term} onClick={() => applyView(null)} disabled={saving}>All dated tasks</button>
            {Object.entries(views).map(([key, view]) => (
              <span key={key} className="workbench-view-group">
                <button type="button" className="workbench-view" aria-pressed={active === key} onClick={() => applyView(key)} disabled={saving}>
                  {view.label}
                </button>
                <button type="button" className="workbench-view-remove" aria-label={`Remove ${view.label}`} onClick={() => removeView(key)} disabled={saving}>
                  Remove
                </button>
              </span>
            ))}
          </div>
        </div>
        {notice ? <p className={notice.error ? "err" : "muted"} role={notice.error ? "alert" : "status"}>{notice.text}</p> : null}
      </section>

      <section className="workbench-calendar-agenda" aria-labelledby="calendar-agenda-heading">
        <div className="workbench-calendar-agenda-heading">
          <div>
            <h2 id="calendar-agenda-heading">{currentView ? `Agenda · ${currentView}` : "Agenda"}</h2>
            {term ? <p className="muted">Task title contains “{term}”</p> : null}
          </div>
          {tasks ? <span className="muted text-sm" role="status">{matches.length} dated task{matches.length === 1 ? "" : "s"}</span> : null}
        </div>
        {tasks === null ? (
          <div className="workbench-panel workbench-panel-empty">
            <p className="err" role="alert">Could not load calendar tasks.</p>
            <form action="/calendar"><button className="btn btn-secondary" type="submit">Try again</button></form>
          </div>
        ) : matches.length === 0 ? (
          <div className="workbench-panel workbench-panel-empty">
            <h3>{tasks.length ? "No tasks match this view" : "No dated tasks yet"}</h3>
            <p className="muted">
              {tasks.length ? "Clear the title filter to see your dated tasks." : "Set a due date on a project task and it will appear here."}
            </p>
            {tasks.length && term ? <button className="btn btn-secondary" type="button" onClick={() => applyView(null)}>Clear filter</button>
              : <Link className="btn btn-secondary" href="/projects">Open projects</Link>}
          </div>
        ) : (
          Array.from(groups, ([day, rows]) => {
            const date = new Date(`${day}T00:00:00Z`);
            return (
              <section key={day} className="workbench-panel workbench-calendar-day">
                <h3>
                  {day ? <time dateTime={day}><span>{weekday.format(date)}</span><strong>{dayNumber.format(date)}</strong><span>{monthYear.format(date)}</span></time> : "No date"}
                </h3>
                <ul className="workbench-panel-list">
                  {rows.map((item) => (
                    <li key={item.id}>
                      <Link className="workbench-panel-row" href={`/projects/${item.project_id}/tasks/${item.id}`} prefetch={false}>
                        <span className="workbench-row-text"><strong>{item.title}</strong><small>{item.project_name}{item.recurrence ? ` · Repeats ${item.recurrence}` : ""}</small></span>
                        <WorkflowStatusBadge status={item.status.replaceAll("_", " ")}
                          step={item.workflow_step} fallbackClassName="pill pill-muted" />
                        <span className="workbench-row-arrow" aria-hidden>→</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })
        )}
        {tasks?.length === 300 ? <p className="muted">This calendar shows the first 300 dated tasks by due date.</p> : null}
      </section>
    </>
  );
}
