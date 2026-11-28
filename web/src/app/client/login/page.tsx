import Link from "next/link";

import { LocalLoginForm } from "@/components/LocalLoginForm";
import { localEnabledServer } from "@/shared/server/auth-flags";

export default function ClientLoginPage() {
  return (
    <main className="workbench-auth">
      <div className="card stack-lg">
        <h1>Client portal</h1>
        <p className="muted">Sign in to access the projects shared with you.</p>
        {localEnabledServer() ? <LocalLoginForm next="/client/dashboard" submitLabel="Sign in" /> : (
          <p className="err">Client sign-in is disabled. Contact your project administrator for access.</p>
        )}
      </div>
      <Link className="workbench-auth-return" href="/login">Open workspace sign-in</Link>
    </main>
  );
}
