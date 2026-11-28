import Link from "next/link";
import { redirect } from "next/navigation";

import { NewProjectForm } from "@/components/NewProjectForm";
import { BASIC_TEMPLATE, type TemplateChoice } from "@/shared/project-templates";
import { listProjectTemplates } from "@/shared/server/project-templates";
import { fetchMe } from "@/shared/server/session";

export default async function NewProjectPage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string | string[] }>;
}) {
  const me = await fetchMe();
  if (!me) {
    redirect("/login");
  }

  const { template } = await searchParams;
  const catalog = await listProjectTemplates();
  const templates: TemplateChoice[] = catalog ? [...catalog] : [];
  if (!templates.some(({ key }) => key === BASIC_TEMPLATE.key)) {
    templates.unshift(BASIC_TEMPLATE);
  }
  const requestedKey = typeof template === "string" ? template : BASIC_TEMPLATE.key;
  const requestedIsKnown = templates.some(({ key }) => key === requestedKey);
  const selectedKey = catalog === null ? BASIC_TEMPLATE.key : requestedIsKnown ? requestedKey : "";
  const catalogNotice = catalog === null
    ? "The template list could not be loaded, so Basic is selected. Reload this page to choose a department template."
    : null;

  return (
    <div className="page-inner stack-lg">
      <div>
        <Link href="/projects" className="muted text-sm">
          ← Projects
        </Link>
        <h1 style={{ marginTop: "0.5rem" }}>New project</h1>
        <p className="muted">
          Start from a department. Finance, Marketing, and the others each bring their own board.
          Basic keeps the board you already use. Name is required. Slug is optional.
        </p>
      </div>
      {catalogNotice ? (
        <p className="err" role="alert">
          {catalogNotice}{" "}
          <Link href={requestedKey === BASIC_TEMPLATE.key ? "/projects/new" : { pathname: "/projects/new", query: { template: requestedKey } }}>
            Reload
          </Link>
        </p>
      ) : null}
      <div className="card wide" style={{ maxWidth: "68rem" }}>
        <NewProjectForm
          key={requestedKey}
          templates={templates.map(({ key, name, team, description, columns }) => ({
            key,
            name,
            team,
            description,
            columns: columns.map(({ label }) => ({ label })),
          }))}
          initialTemplateKey={selectedKey}
        />
      </div>
    </div>
  );
}
