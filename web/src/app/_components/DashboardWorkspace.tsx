import Link from "next/link";

export type DashboardProject = {
  id: string;
  name: string;
  slug: string;
  project_key?: string | null;
  status?: string;
};

export function DashboardWorkspace({ projects }: { projects: DashboardProject[] | null }) {
  return (
    <section className="workbench-panel" aria-labelledby="workbench-recent">
      <div className="workbench-panel-heading">
        <h2 id="workbench-recent">Recently updated projects</h2>
        <Link className="workbench-text-link" href="/projects">All projects <span aria-hidden>→</span></Link>
      </div>
      {!projects ? <p className="workbench-panel-empty muted">Projects are temporarily unavailable.</p> : null}
      {projects?.length === 0 ? (
        <div className="workbench-panel-empty">
          <strong>No projects yet</strong>
          <p className="muted">Create a project to organize tasks, tickets, and repository activity.</p>
        </div>
      ) : null}
      {projects?.length ? (
        <ul className="workbench-panel-list">
          {projects.slice(0, 4).map((project) => (
            <li key={project.id}>
              <Link className="workbench-panel-row" href={`/projects/${project.id}`} prefetch={false}>
                <span className="workbench-mark"><span className="workbench-icon" data-icon="folder" aria-hidden /></span>
                <span className="workbench-row-text">
                  <strong>{project.name}</strong>
                  <small>{project.project_key || project.slug}</small>
                </span>
                {project.status ? <span className={project.status === "active" ? "pill pill-ok" : "pill pill-muted"}>{project.status}</span> : null}
                <span className="workbench-row-arrow" aria-hidden>→</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
