"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface TenantChoice {
  tenant_slug: string;
  tenant_name: string;
}

export function LocalLoginForm({ tenantSlug, next, submitLabel = "Sign in with email" }: { tenantSlug?: string | null; next?: string; submitLabel?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [choices, setChoices] = useState<TenantChoice[] | null>(null);
  const [selectedTenant, setSelectedTenant] = useState<string>(tenantSlug || "");

  async function doLogin(ts?: string) {
    setError(null);
    setPending(true);
    try {
      const r = await fetch("/api/auth/local/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, tenant_slug: ts || selectedTenant || undefined }),
      });
      if (r.status === 300) {
        const j = (await r.json()) as { choices?: TenantChoice[] };
        if (j.choices && j.choices.length > 0) {
          setChoices(j.choices);
          setPending(false);
          return;
        }
      }
      if (!r.ok) {
        const j = (await r.json().catch(() => ({}))) as { error?: string };
        setError(j.error || `Sign-in failed (${r.status})`);
        setPending(false);
        return;
      }
      router.replace(next ?? "/projects");
      router.refresh();
    } catch {
      setError("Network error");
      setPending(false);
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    doLogin();
  }

  return (
    <form className="stack" onSubmit={onSubmit} aria-busy={pending}>
      {error ? (
        <p role="alert" className="err">
          <strong>{error}</strong>
        </p>
      ) : null}
      {choices ? (
        <div className="stack" style={{ gap: "0.5rem" }}>
          <p className="muted">Select your organization:</p>
          {choices.map((c) => (
            <button
              key={c.tenant_slug}
              type="button"
              className="btn btn-secondary"
              disabled={pending}
              onClick={() => { setSelectedTenant(c.tenant_slug); setChoices(null); doLogin(c.tenant_slug); }}
            >
              {c.tenant_name}
            </button>
          ))}
        </div>
      ) : (
        <>
          <label className="field">
            <span className="label">Email</span>
            <input
              className="input"
              name="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="field">
            <span className="label">Password</span>
            <input
              className="input"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? "Signing in…" : submitLabel}
          </button>
        </>
      )}
    </form>
  );
}
