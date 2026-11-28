"use client";

import Link from "next/link";
import { useState } from "react";

import type { DashboardProject } from "@/app/_components/DashboardWorkspace";

export type ProjectDirectoryItem = DashboardProject & {
  description: string | null;
  health?: {
    open_tasks: number;
    open_tickets: number;
    oldest_open_ticket_days: number | null;
  } | null;
};

export function ProjectDirectory({ projects }: { projects: ProjectDirectoryItem[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const statuses = Array.from(new Set(projects.map((project) => project.status).filter(Boolean))).sort();
  const term = query.trim().toLocaleLowerCase();
  const visible = projects.filter((project) =>
    (!status || project.status === status) &&
    (!term || [project.name, project.slug, project.project_key].some((value) => value?.toLocaleLowerCase().includes(term)))
  );

  if (projects.length === 0) {
    return (
      <section className="workbench-panel workbench-panel-empty">
        <h2>No projects yet</h2>
        <p className="muted">Create a project to organize your tasks, tickets, and repository activity.</p>
      </section>
    );
  }

  return (
    <section aria-label="Project directory">
      <div className="workbench-project-controls">
        <div className="workbench-actions">
          <label>
            <span className="workbench-icon" data-icon="search" aria-hidden />
            <input
              className="input"
              type="search"
              aria-label="Search projects"
              placeholder="Search by name, slug, or key"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          {statuses.length > 1 ? (
            <select className="input" aria-label="Project status" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">All statuses</option>
              {statuses.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          ) : null}
          {query || status ? <button className="btn btn-ghost" type="button" onClick={() => { setQuery(""); setStatus(""); }}>Clear filters</button> : null}
        </div>
        <p className="muted text-sm" role="status">
          {visible.length === projects.length ? `${projects.length} project${projects.length === 1 ? "" : "s"}` : `${visible.length} of ${projects.length} projects`}
        </p>
      </div>

      {visible.length === 0 ? <p className="workbench-table-empty">No projects match your filters.</p> : (
        <ul className="workbench-project-grid">
          {visible.map((project) => (
            <li key={project.id}>
              <Link href={`/projects/${project.id}`} className="workbench-project-card" prefetch={false}>
                <div className="workbench-project-card-top">
                  <span className="workbench-mark"><span className="workbench-icon" data-icon="folder" aria-hidden /></span>
                  {project.status ? (
                    <span className={project.status === "active" ? "pill pill-ok" : "pill pill-muted"}>{project.status}</span>
                  ) : null}
                  <span className="workbench-row-arrow" aria-hidden>→</span>
                </div>
                <div>
                  <h2>{project.name}</h2>
                  <span className="muted text-sm">{project.project_key ? `${project.project_key} · ` : ""}{project.slug}</span>
                </div>
                {project.description ? (
                  <p className="muted workbench-project-description">
                    {project.description.length > 160 ? `${project.description.slice(0, 160)}…` : project.description}
                  </p>
                ) : null}
                <div className="workbench-project-meta">
                  <span>{project.health?.open_tasks ?? 0} open tasks</span>
                  <span>{project.health?.open_tickets ?? 0} open tickets</span>
                  {project.health?.oldest_open_ticket_days != null && project.health.oldest_open_ticket_days >= 0 ? (
                    <span className={project.health.oldest_open_ticket_days > 14 ? "overdue" : project.health.oldest_open_ticket_days > 7 ? "aged" : undefined}>
                      Oldest ticket {project.health.oldest_open_ticket_days}d
                    </span>
                  ) : null}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
