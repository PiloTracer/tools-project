import Link from "next/link";

async function healthSnapshot(): Promise<{ apiOk: boolean; authLabel: string; localEnabled: boolean }> {
  const base = process.env.API_INTERNAL_URL?.replace(/\/+$/, "") || "http://api:8300";
  const [health, auth] = await Promise.allSettled([
    fetch(`${base}/healthz`, { cache: "no-store" }),
    fetch(`${base}/v1/auth/config`, { cache: "no-store" }),
  ]);
  const healthData = health.status === "fulfilled" && health.value.ok ? await health.value.json().catch(() => null) : null;
  const authData = auth.status === "fulfilled" && auth.value.ok ? await auth.value.json().catch(() => null) : null;
  const methods = [authData?.oauth_enabled && "SSO", authData?.local_enabled && "Local accounts"].filter(Boolean);
  return {
    apiOk: healthData?.status === "ok",
    authLabel: methods.join(" · ") || "API configuration unavailable",
    localEnabled: Boolean(authData?.local_enabled),
  };
}

export async function DashboardSystem({ showUserAdmin }: { showUserAdmin: boolean }) {
  const { apiOk, authLabel, localEnabled } = await healthSnapshot();
  return (
    <details className="workbench-system">
      <summary>
        <span className={`status-dot ${apiOk ? "status-dot--ok" : "status-dot--bad"}`} aria-hidden />
        <span>{apiOk ? "Service status" : "Service unavailable"}</span>
      </summary>
      <div className="workbench-system-details">
        <span>API {apiOk ? "reachable" : "unreachable"}</span>
        <span>{authLabel}</span>
        {showUserAdmin && localEnabled ? <Link href="/admin/users">Manage users</Link> : null}
      </div>
    </details>
  );
}
