import { redirect } from "next/navigation";

import { apiServerFetch, fetchMe } from "@/shared/server/session";

import { CalendarAgenda, type CalendarTask } from "./CalendarAgenda";

export default async function CalendarPage() {
  const me = await fetchMe();
  if (!me) redirect("/login?next=%2Fcalendar");
  if (me.client_contact_id && !me.is_superuser) redirect("/client/dashboard");

  let tasks: CalendarTask[] | null = null;
  try {
    const response = await apiServerFetch("/v1/planning/calendar?limit=300");
    if (response.ok) tasks = ((await response.json()) as { items: CalendarTask[] }).items ?? [];
  } catch {
    // Keep the calendar and its saved views available if tasks cannot load.
  }

  return (
    <main className="page-inner workbench-calendar">
      <header className="page-header">
        <div className="page-header__text">
          <h1>Calendar</h1>
          <p className="muted page-header__lead">Project tasks grouped by due date in UTC.</p>
        </div>
      </header>
      <CalendarAgenda tasks={tasks} initialViews={me.ui_preferences?.saved_views ?? {}} />
    </main>
  );
}
