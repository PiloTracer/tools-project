import Link from "next/link";
import { redirect } from "next/navigation";

import { apiServerFetch, fetchMe } from "@/shared/server/session";

type PortalProject = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  membership_role?: string | null;
};

export default async function ClientDashboardPage() {
  const me = await fetchMe();
  if (!me) redirect("/client/login");

  let projects: PortalProject[] | null = null;
  if (me.client_contact_id) {
    try {
      const response = await apiServerFetch("/v1/me/client/projects");
      if (response.ok) projects = ((await response.json()) as { items: PortalProject[] }).items;
    } catch {
      // Preserve the portal header and let the user retry the request.
    }
  }

  return (
    <main className="page-inner stack-lg">
      <header className="page-header">
        <div className="page-header__text">
          <h1>Client dashboard</h1>
          <p className="muted page-header__lead">{me.client_name || "Projects shared with your account"}</p>
        </div>
      </header>
      {!me.client_contact_id ? (
        <div className="workbench-panel workbench-panel-empty">
          <h2>Client access is required</h2>
          <p className="muted">Ask your project administrator to link your account to a client contact.</p>
          <Link href="/login" className="btn btn-secondary">Workspace sign-in</Link>
        </div>
      ) : projects === null ? (
        <div className="workbench-panel workbench-panel-empty">
          <p className="err" role="alert">Could not load your projects.</p>
          <form action="/client/dashboard"><button className="btn btn-secondary" type="submit">Try again</button></form>
        </div>
      ) : projects.length === 0 ? (
        <div className="workbench-panel workbench-panel-empty">
          <h2>No shared projects yet</h2>
          <p className="muted">Projects will appear after an administrator grants your contact access.</p>
        </div>
      ) : (
        <ul className="workbench-project-grid">
          {projects.map((project) => (
            <li key={project.id}>
              <Link href={`/client/projects/${project.id}`} className="workbench-project-card" prefetch={false}>
                <div className="workbench-project-card-top">
                  <span className="workbench-mark"><span className="workbench-icon" data-icon="folder" aria-hidden /></span>
                  <span className="pill pill-muted">{(project.membership_role ?? "view").replaceAll("_", " ")}</span>
                  <span className="workbench-row-arrow" aria-hidden>→</span>
                </div>
                <h2>{project.name}</h2>
                {project.description ? <p className="muted workbench-project-description">{project.description}</p> : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
