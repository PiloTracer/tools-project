import Link from "next/link";
import { redirect } from "next/navigation";

import { listProjectTemplates } from "@/shared/server/project-templates";
import { fetchMe } from "@/shared/server/session";

import { TemplateBuilder } from "./TemplateBuilder";

export default async function NewTemplatePage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  const me = await fetchMe();
  if (!me) redirect("/login");
  if (!me.is_superuser) redirect("/templates");

  const { from } = await searchParams;
  const templates = await listProjectTemplates();
  const fromKey = typeof from === "string" && from !== "basic" ? from : undefined;
  const source = fromKey ? templates?.find(({ key }) => key === fromKey) : undefined;
  const teams = [...new Set((templates ?? []).flatMap(({ team }) => team ? [team] : []))]
    .sort((a, b) => a.localeCompare(b));
  const sourceProblem = fromKey && !source
    ? templates === null
      ? "The template list could not be loaded, so this copy could not be started."
      : "That template is no longer in the catalog."
    : null;

  return (
    <div className="page-inner stack-lg">
      <header className="page-header">
        <div className="page-header__text">
          <Link href="/templates" className="muted text-sm">← Templates</Link>
          <h1>Create template</h1>
        </div>
      </header>
      {sourceProblem ? (
        <p className="err" role="alert">
          {sourceProblem} <Link href="/templates/new">Start a fresh template</Link>
        </p>
      ) : (
        <TemplateBuilder key={source?.key ?? "fresh"} userId={me.id} source={source} teams={teams} />
      )}
    </div>
  );
}
