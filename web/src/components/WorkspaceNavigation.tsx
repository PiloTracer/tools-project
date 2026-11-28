"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";

import { CmdkPalette } from "@/components/CmdkPalette";
import { SignOutButton } from "@/components/SignOutButton";
import type { MeResponse } from "@/shared/types/me";

type Destination = {
  href: string;
  label: string;
  mark: string;
};

const workspace: Destination[] = [
  { href: "/", label: "Overview", mark: "overview" },
  { href: "/today", label: "Today", mark: "today" },
  { href: "/projects", label: "Projects", mark: "folder" },
  { href: "/inbox", label: "Inbox", mark: "inbox" },
];

const planning: Destination[] = [
  { href: "/calendar", label: "Calendar", mark: "calendar" },
  { href: "/workload", label: "Workload", mark: "workload" },
  { href: "/templates", label: "Templates", mark: "templates" },
];

const relationships: Destination[] = [
  { href: "/prospects", label: "Prospects", mark: "prospects" },
  { href: "/clients", label: "Clients", mark: "clients" },
  { href: "/reports", label: "Reports", mark: "reports" },
];

const account: Destination[] = [
  { href: "/settings/api-keys", label: "API keys", mark: "key" },
  { href: "/about", label: "About", mark: "info" },
];

const administration: Destination[] = [
  { href: "/admin/users", label: "Users", mark: "clients" },
  { href: "/admin/tenants", label: "Tenants", mark: "templates" },
];

const portal = { href: "/client/dashboard", label: "Client portal", mark: "folder" };

function matches(pathname: string, href: string) {
  return pathname === href || (href !== "/" && pathname.startsWith(href + "/"));
}

function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="workbench-brand">
      <span className="workbench-brand-mark" aria-hidden />
      <span>tools-project</span>
    </Link>
  );
}

function UserAccount({ me }: { me: MeResponse }) {
  const name = me.display_name || me.email.split("@")[0];
  return (
    <div className="workbench-account">
      <span className="workbench-avatar" aria-hidden>{name.slice(0, 1).toUpperCase()}</span>
      <div className="workbench-account-name" title={me.email}>
        <strong>{name}</strong>
        <span>{me.email}</span>
      </div>
      <SignOutButton />
    </div>
  );
}

function WorkspaceMenu({ me, pathname }: { me: MeResponse; pathname: string }) {
  const [expandedPath, setExpandedPath] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const expanded = expandedPath === pathname;
  if (expandedPath !== null && !expanded) setExpandedPath(null);
  const groups = [
    { title: "Workspace", links: workspace },
    { title: "Planning", links: planning },
    ...(me.is_superuser ? [{ title: "CRM & reporting", links: me.client_contact_id ? [...relationships, portal] : relationships }] : []),
    { title: "Settings", links: me.is_superuser ? [...account, ...administration] : account },
  ];
  const active = groups.flatMap((group) => group.links).find((link) => matches(pathname, link.href));
  const portalPage = pathname.startsWith("/client/");

  return (
    <>
      <header className="workbench-toolbar">
        <button
          ref={triggerRef}
          className="workbench-menu-trigger btn btn-secondary"
          type="button"
          aria-expanded={expanded}
          aria-controls="workspace-menu"
          onClick={() => setExpandedPath(expanded ? null : pathname)}
        >
          <span className="workbench-icon" data-icon={expanded ? "close" : "menu"} aria-hidden />
          <span>{expanded ? "Close menu" : "Menu"}</span>
        </button>
        <div className="workbench-location">
          <span className="workbench-location-prefix">Workspace</span>
          <span className="workbench-location-divider" aria-hidden>/</span>
          <strong>{active?.label ?? (portalPage ? "Client portal" : "Account")}</strong>
        </div>
        <CmdkPalette
          actions={[
            ...groups.flatMap(({ title, links }) =>
              links.map(({ href, label }) => ({ id: href, label, subtitle: title, href }))
            ),
            { id: "/projects/new", label: "New project", subtitle: "Workspace", href: "/projects/new" },
          ]}
        />
      </header>
      <aside id="workspace-menu" className="workbench-sidebar" data-expanded={expanded} onKeyDown={(event) => {
        if (expanded && event.key === "Escape") {
          setExpandedPath(null);
          triggerRef.current?.focus();
        }
      }}>
        <div className="workbench-sidebar-brand"><Brand /></div>
        <nav className="workbench-menu" aria-label="Workspace">
          {groups.map(({ title, links }) => (
            <div key={title} className="workbench-menu-group">
              <p className="workbench-menu-label">{title}</p>
              {links.map(({ href, label, mark }) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={pathname === href ? "page" : matches(pathname, href) ? "location" : undefined}
                  onClick={() => setExpandedPath(null)}
                  prefetch={false}
                >
                  <span className="workbench-icon" data-icon={mark} aria-hidden />
                  {label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <UserAccount me={me} />
      </aside>
    </>
  );
}

export function WorkspaceNavigation({ me }: { me: MeResponse | null }) {
  const pathname = usePathname();
  const clientOnly = !!(me?.client_contact_id && !me.is_superuser);

  if (me && !clientOnly) {
    return <WorkspaceMenu me={me} pathname={pathname} />;
  }

  const links = clientOnly ? [portal] : [
    { href: "/client/login", label: "Client portal" },
    { href: "/login", label: "Sign in" },
  ];

  return (
    <header className="workbench-public-header">
      <div className="workbench-public-inner">
        <Brand href={clientOnly ? portal.href : "/"} />
        <nav aria-label="Primary" className="workbench-public-links">
          {links.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={href === "/login" ? "btn btn-secondary btn-sm" : undefined}
              aria-current={matches(pathname, href) ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        {me ? <UserAccount me={me} /> : null}
      </div>
    </header>
  );
}
