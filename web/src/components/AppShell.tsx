import type { ReactNode } from "react";

import { ClientRedirect } from "@/components/ClientRedirect";
import { ToastContainer } from "@/components/Toast";
import { SkipLink } from "@/components/SkipLink";
import { WorkspaceNavigation } from "@/components/WorkspaceNavigation";
import { fetchMe } from "@/shared/server/session";

export async function AppShell({ children }: { children: ReactNode }) {
  const me = await fetchMe();

  return (
    <div className="app-frame workbench">
      <ClientRedirect me={me} />
      <SkipLink />
      <WorkspaceNavigation me={me} />
      <div id="main-content" className="app-body" tabIndex={-1}>{children}</div>
      <ToastContainer />
    </div>
  );
}
