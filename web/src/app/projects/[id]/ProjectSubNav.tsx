import Link from "next/link";

const sections = [
  ["overview", "Overview"],
  ["tasks", "Tasks"],
  ["tickets", "Tickets"],
  ["gantt", "Timeline"],
  ["activity", "Activity"],
  ["github", "GitHub"],
  ["members", "Members"],
  ["components", "Components"],
  ["work-types", "Work types"],
  ["settings", "Settings"],
] as const;

export function ProjectSubNav({
  projectId,
  current,
}: {
  projectId: string;
  current: typeof sections[number][0];
}) {
  const base = `/projects/${projectId}`;
  return (
    <nav className="workbench-project-tabs" aria-label="Project sections">
      {sections.map(([key, label]) => (
        <Link
          key={key}
          href={key === "overview" ? base : `${base}/${key}`}
          aria-current={key === current ? "page" : undefined}
          prefetch={false}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
