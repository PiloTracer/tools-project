import Link from "next/link";
import { redirect } from "next/navigation";

import { apiServerFetch, fetchMe } from "@/shared/server/session";
import { multiTenancyEnabled, tenantSlugFromCookies } from "@/shared/server/tenant";

import { ProjectDirectory, type ProjectDirectoryItem } from "./ProjectDirectory";

export default async function ProjectsPage() {
  const me = await fetchMe();
  if (!me) redirect("/login");

  if (multiTenancyEnabled() && !(await tenantSlugFromCookies())) {
    redirect("/select-tenant?next=%2Fprojects");
  }

  const response = await apiServerFetch("/v1/projects");
  const data = response.ok ? await response.json() as { items: ProjectDirectoryItem[] } : null;

  return (
    <main className="page-inner">
      <header className="page-header">
        <div className="page-header__text">
          <h1>Projects</h1>
          <p className="muted page-header__lead">Find your projects and see what work is still open.</p>
        </div>
        <div className="page-header__actions">
          <Link className="btn btn-primary" href="/projects/new"><span aria-hidden>+</span> New project</Link>
        </div>
      </header>
      {data ? <ProjectDirectory projects={data.items ?? []} /> : (
        <div className="workbench-panel workbench-panel-empty">
          <p className="err" role="alert">Could not load projects (HTTP {response.status}).</p>
          <form action="/projects"><button className="btn btn-secondary" type="submit">Try again</button></form>
        </div>
      )}
    </main>
  );
}
