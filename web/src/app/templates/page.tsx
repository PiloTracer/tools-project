import Link from "next/link";
import { redirect } from "next/navigation";

import { listProjectTemplates } from "@/shared/server/project-templates";
import { fetchMe } from "@/shared/server/session";

import { TemplateGallery } from "./TemplateGallery";
import styles from "./templates.module.css";

export default async function TemplatesPage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string | string[] }>;
}) {
  const me = await fetchMe();
  if (!me) {
    redirect("/login");
  }
  const { created } = await searchParams;
  const createdKey = typeof created === "string" ? created : undefined;
  const templates = await listProjectTemplates();
  const saved = me.is_superuser && createdKey
    ? templates?.find(({ key }) => key === createdKey)
    : undefined;

  return (
    <div className="page-inner stack-lg">
      <header className="page-header">
        <div className="page-header__text">
          <Link href="/projects" className="muted text-sm">← Projects</Link>
          <h1>Templates</h1>
          <p className="page-header__lead muted">Start a project with a ready-made board, item types, and starter tasks.</p>
        </div>
        {me.is_superuser ? (
          <div className="page-header__actions">
            <Link href="/templates/new" className="btn btn-primary">Create template</Link>
          </div>
        ) : null}
      </header>
      {saved ? (
        <section className={styles.saved}>
          <p role="status"><strong>{saved.name}</strong> was added to Templates.</p>
          <Link
            href={{ pathname: "/projects/new", query: { template: saved.key } }}
            className="btn btn-secondary"
          >
            Create project
          </Link>
        </section>
      ) : null}
      {templates === null ? (
        <p role="alert" className="err">Templates could not be loaded. <Link href="/templates">Reload templates</Link></p>
      ) : templates.length === 0 ? (
        <p className="muted">No templates yet.</p>
      ) : (
        <TemplateGallery templates={templates} canCreate={me.is_superuser} />
      )}
      {!me.is_superuser ? <p className="muted">Only an administrator can add a template.</p> : null}
    </div>
  );
}
