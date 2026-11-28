"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";

import { Dialog } from "@/components/Dialog";

type SearchResult = {
  id: string;
  label: string;
  subtitle: string;
  href: string;
};

type SearchResponse = {
  results: SearchResult[];
  failed: boolean;
};

export function CmdkPalette({ actions }: { actions: SearchResult[] }) {
  const router = useRouter();
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [selected, setSelected] = useState(0);
  const term = query.trim();
  const normalized = term.toLocaleLowerCase();
  const commands = normalized
    ? actions.filter(({ label, subtitle }) => `${label} ${subtitle}`.toLocaleLowerCase().includes(normalized))
    : actions;
  const results = [...commands, ...(response?.results ?? [])];
  const active = results.length ? Math.min(selected, results.length - 1) : -1;
  const pending = Boolean(term && !response);

  function close() {
    setOpen(false);
    setQuery("");
    setResponse(null);
    setSelected(0);
  }

  useEffect(() => {
    function onShortcut(event: KeyboardEvent) {
      if (event.repeat || event.defaultPrevented) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        if (!open && document.querySelector("dialog[open]")) return;
        event.preventDefault();
        if (open) close();
        else setOpen(true);
      }
      const target = event.target;
      if (
        event.key === "c" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !document.querySelector("dialog[open]") &&
        !(target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable]:not([contenteditable='false']), [role='textbox']"))
      ) {
        event.preventDefault();
        router.push("/inbox");
      }
    }

    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, [open, router]);

  useEffect(() => {
    if (!open || !term) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: term, limit: "12" });
        const result = await fetch(`/api/me/search?${params}`, { signal: controller.signal });
        if (!result.ok) throw new Error("Search request failed");
        const matches = (await result.json()) as SearchResult[];
        if (!controller.signal.aborted) setResponse({ results: matches, failed: false });
      } catch {
        if (!controller.signal.aborted) setResponse({ results: [], failed: true });
      }
    }, 200);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, term]);

  useEffect(() => {
    if (open && active >= 0) {
      document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
    }
  }, [open, active, listId]);

  function navigate(href: string) {
    close();
    router.push(href);
  }

  function handleKeys(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = active + (event.key === "ArrowDown" ? 1 : -1);
      setSelected(Math.max(0, Math.min(next, results.length - 1)));
    } else if (event.key === "Enter" && active >= 0) {
      event.preventDefault();
      navigate(results[active].href);
    }
  }

  return (
    <>
      <button
        type="button"
        className="workbench-search"
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+k Meta+k"
        onClick={() => setOpen(true)}
      >
        <span className="workbench-icon" data-icon="search" aria-hidden />
        <span>Search workspace</span>
        <kbd aria-hidden>⌘ K</kbd>
      </button>
      <Dialog open={open} onClose={close} title="Search workspace" className="workbench-palette">
        <label className="workbench-palette-field">
          <span className="workbench-icon" data-icon="search" aria-hidden />
          <input
            data-dialog-autofocus
            value={query}
            className="input"
            type="search"
            role="combobox"
            aria-label="Search by name or reference"
            aria-autocomplete="list"
            aria-expanded
            aria-controls={listId}
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            autoComplete="off"
            placeholder="Find a project, task, ticket, or page"
            onChange={(event) => {
              const value = event.target.value;
              if (value.trim() !== term) setResponse(null);
              setQuery(value);
              setSelected(0);
            }}
            onKeyDown={handleKeys}
          />
        </label>
        <ul id={listId} className="workbench-palette-results" role="listbox" aria-label="Search results">
          {results.map((result, index) => (
            <li
              key={`${result.href}-${result.id}`}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              onMouseDown={(event) => event.preventDefault()}
              onMouseMove={() => setSelected(index)}
              onClick={() => navigate(result.href)}
            >
              <span>
                <strong>{result.label}</strong>
                <small>{result.subtitle}</small>
              </span>
              <span aria-hidden>↗</span>
            </li>
          ))}
        </ul>
        {term ? (
          <p className="workbench-palette-status muted" role="status">
            {pending ? "Searching…" : response?.failed ? "Workspace records could not be loaded." : results.length === 0 ? `No results for “${term}”.` : `${results.length} result${results.length === 1 ? "" : "s"}`}
          </p>
        ) : null}
        <div className="workbench-palette-footer muted text-sm">
          <span><kbd>↑ ↓</kbd> Move</span>
          <span><kbd>↵</kbd> Open</span>
          <span><kbd>Esc</kbd> Close</span>
        </div>
      </Dialog>
    </>
  );
}
