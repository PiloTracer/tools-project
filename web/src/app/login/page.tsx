import Link from "next/link";

import { LocalLoginForm } from "@/components/LocalLoginForm";

async function authConfigFromApi(): Promise<{
  local_enabled: boolean;
  oauth_enabled: boolean;
  multi_tenant?: boolean;
  tenant?: { slug: string } | null;
}> {
  const base =
    process.env.API_INTERNAL_URL?.replace(/\/+$/, "") || "http://api:8300";
  try {
    const r = await fetch(`${base}/v1/auth/config`, { cache: "no-store" });
    if (!r.ok) return { local_enabled: true, oauth_enabled: true };
    return (await r.json()) as {
      local_enabled: boolean;
      oauth_enabled: boolean;
    };
  } catch {
    return { local_enabled: true, oauth_enabled: true };
  }
}

const HINTS: Record<string, string> = {
  no_state:
    "The IdP did not return `state`. Start again from **Continue with SSO**.",
  oauth_state_invalid:
    "PKCE state was missing or expired. Try signing in once more from the home page.",
  no_code: "Authorization code missing — try **Continue with SSO** again.",
  oauth_config:
    "Server OAuth configuration error — check `OAUTH_CLIENT_SECRET` and related env vars.",
  token_exchange:
    "Token exchange failed — verify client id/secret and redirect URI in tools-dashboard.",
  userinfo: "Could not load your user profile from the IdP after login.",
  oauth_disabled:
    "tools-dashboard OAuth is turned off for this deployment (`AUTH_OAUTH_ENABLED`). Use email/password or enable OAuth in `.env`.",
  account_not_provisioned:
    "Your SSO account is not provisioned in this deployment yet — ask an administrator to create it, then sign in again.",
  admin_auth: "Sign in with a local superuser to access admin.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const err = typeof sp.error === "string" ? sp.error : undefined;
  const oauthErr = typeof sp.oauth_error === "string" ? sp.oauth_error : undefined;
  // Only allow same-origin paths as redirect targets (open-redirect guard).
  const next =
    typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//")
      ? sp.next
      : undefined;
  const hint = err ? HINTS[err] : undefined;
  const cfg = await authConfigFromApi();

  return (
    <main className="workbench-auth">
      <div className="card stack-lg">
        <h1>Sign in</h1>
        <p className="muted">Access your project workspace.</p>
        {err ? <p className="err" role="alert">{hint ?? "Sign-in failed. Please try again."}</p> : null}
        {oauthErr ? <p className="muted">Provider error <code>{oauthErr}</code></p> : null}
        {cfg.oauth_enabled ? (
          <Link className={`btn ${cfg.local_enabled ? "btn-secondary" : "btn-primary"}`} href="/sign-in" prefetch={false}>
            Continue with SSO
          </Link>
        ) : null}
        {cfg.oauth_enabled && cfg.local_enabled ? <div className="workbench-auth-divider">or use your email</div> : null}
        {cfg.local_enabled ? <LocalLoginForm tenantSlug={cfg.tenant?.slug || null} next={next} /> : null}
        {!cfg.oauth_enabled && !cfg.local_enabled ? <p className="err">No sign-in methods are enabled. Contact your administrator.</p> : null}
      </div>
      <Link className="workbench-auth-return" href="/client/login">Signing in as a client? Open the client portal</Link>
    </main>
  );
}
