import Link from "next/link";
import { apiServerFetch, fetchMe } from "@/shared/server/session";
import { redirect, notFound } from "next/navigation";

import { CopyRefButton } from "@/components/CopyRefButton";
import { ClientTaskCreateForm } from "./ClientTaskCreateForm";
import { ActivityList } from "./ActivityList";

type ProjectRow = {
  id: string;
  name: string;
  description: string | null;
  status: string;
  membership_role?: string | null;
  can_view_tasks?: boolean;
  can_view_tickets?: boolean;
  can_create_tasks?: boolean;
};

type ActivityRow = {
  id: string;
  kind: string;
  body: string;
  is_internal: boolean;
  created_at: string;
  actor_email: string | null;
  meta_json: Record<string, unknown> | null;
};

type TaskRow = {
  id: string;
  ref: string;
  title: string;
  status: string;
  priority: string;
  due_at: string | null;
};

type TicketRow = {
  id: string;
  ref: string;
  title: string;
  status: string;
  priority: string;
};

export default async function ClientProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const me = await fetchMe();
  if (!me) {
    redirect("/client/login");
  }

  const { id } = await params;

  const [projectRes, activitiesRes, tasksRes, ticketsRes] = await Promise.all([
    apiServerFetch(`/v1/me/client/projects/${id}`),
    apiServerFetch(`/v1/me/client/projects/${id}/activities?limit=20`),
    apiServerFetch(`/v1/me/client/projects/${id}/tasks`),
    apiServerFetch(`/v1/me/client/projects/${id}/tickets`),
  ]);

  if (projectRes.status === 404) {
    notFound();
  }
  if (!projectRes.ok) {
    return (
      <div className="page-inner">
        <p className="err">Could not load project.</p>
        <Link href="/client/dashboard">← Dashboard</Link>
      </div>
    );
  }

  const project = (await projectRes.json()) as ProjectRow;
  const activities: ActivityRow[] = activitiesRes.ok
    ? (await activitiesRes.json()).items
    : [];
  const tasks: TaskRow[] = tasksRes.ok ? (await tasksRes.json()).items : [];
  const tickets: TicketRow[] = ticketsRes.ok ? (await ticketsRes.json()).items : [];

  const role = project.membership_role ?? "view";
  const viewTasks = project.can_view_tasks ?? tasksRes.ok;
  const viewTickets = project.can_view_tickets ?? ticketsRes.ok;
  const createTasks = project.can_create_tasks ?? (role === "contribute" || role === "decision_maker");

  return (
    <main className="page-inner stack-lg">
      <div>
        <Link href="/client/dashboard" className="muted text-sm">← Dashboard</Link>
        <h1 style={{ marginTop: "0.25rem" }}>{project.name}</h1>
        {project.description ? (
          <p className="muted">{project.description}</p>
        ) : null}
        <p className="muted text-sm">Role: {role.replaceAll("_", " ")}</p>
      </div>

      {createTasks && (
        <ClientTaskCreateForm projectId={id} />
      )}

      {viewTasks ? <section className="card wide stack">
        <h2>Tasks</h2>
        {!tasksRes.ok ? <p role="alert" className="err">Could not load tasks.</p> : tasks.length === 0 ? (
          <p className="muted">No tasks assigned to your organization.</p>
        ) : (
          <ul className="stack-sm" style={{ listStyle: "none", padding: 0 }}>
            {tasks.map((task) => (
              <li key={task.id} className="card">
                <strong>
                  {task.ref}
                  {task.ref ? <CopyRefButton code={task.ref} /> : null}: {task.title}
                </strong>
                <p className="muted text-sm">
                  {task.status} · {task.priority}
                  {task.due_at ? ` · due ${new Date(task.due_at).toLocaleDateString()}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section> : null}

      {viewTickets && (
        <section className="card wide stack">
          <h2>Tickets</h2>
          {!ticketsRes.ok ? <p role="alert" className="err">Could not load tickets.</p> : tickets.length === 0 ? (
            <p className="muted">No tickets assigned to your organization.</p>
          ) : <ul className="stack-sm" style={{ listStyle: "none", padding: 0 }}>
            {tickets.map((ticket) => (
              <li key={ticket.id} className="card">
                <strong>
                  {ticket.ref}
                  {ticket.ref ? <CopyRefButton code={ticket.ref} /> : null}: {ticket.title}
                </strong>
                <p className="muted text-sm">
                  {ticket.status} · {ticket.priority}
                </p>
              </li>
            ))}
          </ul>}
        </section>
      )}

      <section className="card wide stack">
        <h2>Activity</h2>
        {activities.length === 0 ? (
          <p className="muted">No public activity yet.</p>
        ) : (
          <ActivityList activities={activities} projectId={id} />
        )}
      </section>
    </main>
  );
}
