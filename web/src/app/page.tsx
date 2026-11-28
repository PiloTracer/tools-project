import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { DashboardCrm } from "@/app/_components/DashboardCrm";
import { DashboardSystem } from "@/app/_components/DashboardSystem";
import { DashboardWorkspace, type DashboardProject } from "@/app/_components/DashboardWorkspace";
import { apiServerFetch, fetchMe } from "@/shared/server/session";

const metrics = [
  { key: "active_projects", label: "Active projects", icon: "folder" },
  { key: "open_tasks", label: "Open tasks", icon: "today" },
  { key: "open_tickets", label: "Open tickets", icon: "inbox" },
  { key: "total_prospects", label: "Prospects", icon: "prospects" },
  { key: "total_clients", label: "Clients", icon: "clients" },
];

const shortcuts = [
  { href: "/today", title: "Today", description: "Review assigned and watched work", icon: "today" },
  { href: "/inbox", title: "Inbox", description: "Capture and triage new work", icon: "inbox" },
  { href: "/calendar", title: "Calendar", description: "See what’s coming up", icon: "calendar" },
];

async function readData<T>(path: string): Promise<T | null> {
  try {
    const response = await apiServerFetch(path);
    return response.ok ? await response.json() as T : null;
  } catch {
    return null;
  }
}

export default async function HomePage() {
  const me = await fetchMe();
  if (me?.client_contact_id && !me.is_superuser) redirect("/client/dashboard");

  if (!me) {
    return (
      <main className="page-inner workbench-welcome">
        <div className="workbench-welcome-content">
          <span className="workbench-brand-mark" aria-hidden />
          <h1>Projects, tasks, and support in one workspace.</h1>
          <p className="muted">Plan work, follow progress, and connect GitHub activity to the work it supports.</p>
          <div className="workbench-actions">
            <Link className="btn btn-primary" href="/login">Sign in to workspace <span aria-hidden>→</span></Link>
            <Link className="btn btn-secondary" href="/client/login">Client portal</Link>
          </div>
        </div>
        <Suspense><DashboardSystem showUserAdmin={false} /></Suspense>
      </main>
    );
  }

  const name = (me.display_name || me.email.split("@")[0]).trim().split(/\s+/)[0];
  const [projects, stats] = await Promise.all([
    readData<{ items: DashboardProject[] }>("/v1/projects"),
    me.is_superuser ? readData<Record<string, number>>("/v1/stats/global") : null,
  ]);

  return (
    <main className="page-inner workbench-dashboard">
      <header className="workbench-dashboard-heading">
        <div>
          <h1>{name ? `Welcome, ${name}` : "Workspace overview"}</h1>
          <p className="muted">Review your work and pick up where you left off.</p>
        </div>
        <Link className="btn btn-primary" href="/projects/new">
          <span aria-hidden>+</span> New project
        </Link>
      </header>

      {stats ? (
        <section className="workbench-metrics" aria-label="Workspace totals">
          {metrics.map(({ key, label, icon }) => (
            <div className="workbench-metric" key={key}>
              <span className="workbench-mark"><span className="workbench-icon" data-icon={icon} aria-hidden /></span>
              <div>
                <span className="workbench-metric-value">{stats[key]?.toLocaleString("en") ?? "—"}</span>
                <span className="workbench-metric-label">{label}</span>
              </div>
            </div>
          ))}
        </section>
      ) : null}

      <div className="workbench-dashboard-grid">
        <DashboardWorkspace projects={projects?.items ?? null} />
        <section className="workbench-panel" aria-labelledby="workbench-shortcuts">
          <div className="workbench-panel-heading"><h2 id="workbench-shortcuts">Quick access</h2></div>
          <ul className="workbench-panel-list">
            {shortcuts.map(({ href, title, description, icon }) => (
              <li key={href}>
                <Link className="workbench-panel-row" href={href}>
                  <span className="workbench-mark"><span className="workbench-icon" data-icon={icon} aria-hidden /></span>
                  <span className="workbench-row-text"><strong>{title}</strong><small>{description}</small></span>
                  <span className="workbench-row-arrow" aria-hidden>→</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {me.is_superuser ? <Suspense fallback={<p className="muted" role="status">Loading pipeline…</p>}><DashboardCrm /></Suspense> : null}
      <Suspense><DashboardSystem showUserAdmin={me.is_superuser} /></Suspense>
    </main>
  );
}
