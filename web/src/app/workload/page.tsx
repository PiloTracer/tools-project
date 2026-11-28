import { redirect } from "next/navigation";

import { apiServerFetch, fetchMe } from "@/shared/server/session";

type WorkloadRow = { assignee_id: string | null; name: string; open_tasks: number };

export default async function WorkloadPage() {
  const me = await fetchMe();
  if (!me) redirect("/login?next=%2Fworkload");
  if (me.client_contact_id && !me.is_superuser) redirect("/client/dashboard");

  let rows: WorkloadRow[] | null = null;
  try {
    const response = await apiServerFetch("/v1/planning/workload");
    if (response.ok) rows = ((await response.json()) as { items: WorkloadRow[] }).items ?? [];
  } catch {
    // An unavailable API is shown separately from an empty workload.
  }
  const total = rows?.reduce((sum, row) => sum + row.open_tasks, 0) ?? 0;
  const maximum = Math.max(1, ...(rows?.map(({ open_tasks }) => open_tasks) ?? []));

  return (
    <main className="page-inner">
      <header className="page-header">
        <div className="page-header__text">
          <h1>Workload</h1>
          <p className="muted page-header__lead">See how open tasks are distributed across your projects.</p>
        </div>
      </header>
      <section className="workbench-panel" aria-labelledby="workload-overview">
        <div className="workbench-panel-heading">
          <h2 id="workload-overview">Open tasks by assignee</h2>
          {rows ? <span className="muted text-sm">{total} open task{total === 1 ? "" : "s"}</span> : null}
        </div>
        {rows === null ? (
          <div className="workbench-panel-empty">
            <p className="err" role="alert">Could not load workload.</p>
            <form action="/workload"><button className="btn btn-secondary" type="submit">Try again</button></form>
          </div>
        ) : rows.length === 0 ? <p className="workbench-panel-empty muted">There are no open tasks in your projects.</p> : (
          <ul className="workbench-panel-list workbench-workload">
            {rows.map(({ assignee_id, name, open_tasks }) => (
              <li key={assignee_id ?? "unassigned"}>
                <strong>{name}</strong>
                <span className="workbench-stage-track" aria-hidden><span style={{ width: `${open_tasks / maximum * 100}%` }} /></span>
                <span className="muted text-sm">{open_tasks}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
