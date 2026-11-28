import Link from "next/link";

import { BASIC_TASK_COLUMNS } from "@/shared/board-columns";
import { sortTemplates, type ProjectTemplate } from "@/shared/project-templates";

import styles from "./templates.module.css";

export function TemplateGallery({
  templates,
  canCreate,
}: {
  templates: ProjectTemplate[];
  canCreate: boolean;
}) {
  return (
    <div className={styles.gallery}>
      {sortTemplates(templates).map((template) => {
        const basic = template.key === "basic";
        const columns = basic ? BASIC_TASK_COLUMNS : template.columns;
        return (
          <article key={template.id} className={styles.templateCard}>
            {template.team ? <p className={styles.team}>{template.team}</p> : null}
            <h2>{template.name}</h2>
            {template.description ? <p className="muted">{template.description}</p> : null}
            <ol className={styles.workflow} aria-label="Board columns">
              {columns.map(({ key, label }) => <li key={key}>{label}</li>)}
            </ol>
            {canCreate && !basic ? (
              <Link
                href={{ pathname: "/templates/new", query: { from: template.key } }}
                className="btn btn-secondary btn-sm"
                aria-label={`Use ${template.name} as starting point`}
              >
                Use as starting point
              </Link>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
