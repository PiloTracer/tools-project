import type { ProjectTemplate } from "@/shared/project-templates";
import { isWorkflowColor, type WorkflowColor } from "@/shared/workflow-colors";

export type DraftColumn = { id: string; label: string; finished: boolean; color?: WorkflowColor | null };
export type DraftType = { id: string; name: string; description: string };
export type DraftItem = { id: string; title: string; columnId: string; typeId: string };

export type TemplateDraft = {
  team: string;
  name: string;
  description: string;
  columns: DraftColumn[];
  types: DraftType[];
  defaultTypeId: string;
  items: DraftItem[];
};

export type DraftIssues = Record<string, string>;

export const TEMPLATE_LIMITS = { team: 80, name: 200, label: 80, description: 8000, title: 200 };

export function createDraft(source?: ProjectTemplate): TemplateDraft {
  if (!source) {
    return {
      team: "",
      name: "",
      description: "",
      columns: [
        { id: "todo", label: "To do", finished: false },
        { id: "in-progress", label: "In progress", finished: false },
        { id: "done", label: "Done", finished: true },
      ],
      types: [{ id: "task", name: "Task", description: "" }],
      defaultTypeId: "task",
      items: [],
    };
  }

  const suffix = " (copy)";
  return {
    team: source.team ?? "",
    name: Array.from(source.name).slice(0, TEMPLATE_LIMITS.name - suffix.length).join("") + suffix,
    description: source.description ?? "",
    columns: [...source.columns].sort((a, b) => a.sort_order - b.sort_order).map((column) => ({
      id: column.key,
      label: column.label,
      finished: column.is_finished,
      color: column.color,
    })),
    types: source.work_types.map((type) => ({
      id: type.key,
      name: type.name,
      description: type.description ?? "",
    })),
    defaultTypeId: source.work_types.find((type) => type.is_default)?.key ?? source.work_types[0]?.key ?? "",
    items: source.items.map((item, index) => ({
      id: `starter-${index}`,
      title: item.title,
      columnId: item.column_key,
      typeId: item.work_type_key,
    })),
  };
}

// Keep generated keys aligned with the API so collisions and badge colors match the saved board.
export function templateSlug(label: string): string {
  return label.trim().toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
    .slice(0, 32).replace(/-$/g, "") || "item";
}

export function draftField(row: { id: string }, kind: "column" | "type" | "item", field: string) {
  return `${kind}-${row.id}-${field}`;
}

export function titleIssue(title: string): string | undefined {
  return requiredTextIssue(title, "a task title", TEMPLATE_LIMITS.title);
}

function requiredTextIssue(text: string, label: string, max: number) {
  const trimmed = text.trim();
  if (!trimmed) return `Enter ${label}.`;
  if (Array.from(trimmed).length > max) return `Use ${max} characters or fewer.`;
}

function optionalTextIssue(text: string) {
  if (Array.from(text.trim()).length > TEMPLATE_LIMITS.description) {
    return `Use ${TEMPLATE_LIMITS.description} characters or fewer.`;
  }
}

export function prepareTemplate(draft: TemplateDraft) {
  const issues: DraftIssues = {};

  function check(field: string, issue: string | undefined) {
    if (issue) issues[field] = issue;
  }

  function checkKey(field: string, label: string, seen: Map<string, string>, message: string) {
    const key = templateSlug(label);
    const first = seen.get(key);
    if (first) {
      issues[first] = message;
      issues[field] = message;
    } else {
      seen.set(key, field);
    }
  }

  check("template-name", requiredTextIssue(draft.name, "a template name", TEMPLATE_LIMITS.name));
  check("template-team", requiredTextIssue(draft.team, "a team", TEMPLATE_LIMITS.team));
  check("template-description", optionalTextIssue(draft.description));

  const columns = new Map<string, string>();
  const columnKeys = new Map<string, string>();
  if (!draft.columns.length) issues["template-columns"] = "Add at least one column.";
  for (const column of draft.columns) {
    const field = draftField(column, "column", "label");
    check(field, requiredTextIssue(column.label, "a column name", TEMPLATE_LIMITS.label));
    if (!issues[field]) checkKey(field, column.label, columnKeys, "Use distinct column names. These names generate the same key.");
    columns.set(column.id, column.label.trim());
  }

  const types = new Map<string, string>();
  const typeKeys = new Map<string, string>();
  if (!draft.types.some(({ id }) => id === draft.defaultTypeId)) {
    issues["template-types"] = draft.types.length ? "Choose a default item type." : "Add at least one item type.";
  }
  for (const type of draft.types) {
    const field = draftField(type, "type", "name");
    check(field, requiredTextIssue(type.name, "an item type name", TEMPLATE_LIMITS.name));
    if (!issues[field]) checkKey(field, type.name, typeKeys, "Use distinct item type names. These names generate the same key.");
    check(draftField(type, "type", "description"), optionalTextIssue(type.description));
    types.set(type.id, type.name.trim());
  }

  const items = draft.items.map((item) => {
    const column = columns.get(item.columnId);
    const type = types.get(item.typeId);
    check(draftField(item, "item", "title"), titleIssue(item.title));
    if (column === undefined) issues[draftField(item, "item", "column")] = "Choose a column.";
    if (type === undefined) issues[draftField(item, "item", "type")] = "Choose an item type.";
    return { title: item.title.trim(), column_label: column ?? "", work_type_name: type ?? "" };
  });

  return {
    issues,
    payload: Object.keys(issues).length ? null : {
      team: draft.team.trim(),
      name: draft.name.trim(),
      description: draft.description.trim() || null,
      columns: draft.columns.map(({ label, finished, color }) => ({
        label: label.trim(), is_finished: finished, color: color ?? null,
      })),
      work_types: draft.types.map(({ id, name, description }) => ({
        name: name.trim(),
        description: description.trim() || null,
        is_default: id === draft.defaultTypeId,
      })),
      items,
    },
  };
}

export function validationIssues(detail: unknown, draft: TemplateDraft): DraftIssues {
  const issues: DraftIssues = {};
  if (!Array.isArray(detail)) return issues;
  for (const entry of detail) {
    if (!entry || !Array.isArray(entry.loc) || entry.loc[0] !== "body" || typeof entry.msg !== "string") continue;
    const [, group, index, field] = entry.loc;
    let id: string | undefined;
    if (index === undefined && ["team", "name", "description", "columns", "work_types"].includes(group)) {
      id = group === "work_types" ? "template-types" : `template-${group}`;
    }
    if (Number.isInteger(index)) {
      if (group === "columns" && (field === "label" || field === "color") && draft.columns[index]) {
        id = draftField(draft.columns[index], "column", field);
      }
      if (group === "work_types" && ["name", "description"].includes(field) && draft.types[index]) {
        id = draftField(draft.types[index], "type", field);
      }
      if (group === "items" && draft.items[index]) {
        const itemField = field === "column_label" ? "column" : field === "work_type_name" ? "type" : field === "title" ? "title" : undefined;
        if (itemField) id = draftField(draft.items[index], "item", itemField);
      }
    }
    if (id) issues[id] = entry.msg;
  }
  return issues;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function hasStrings(record: Record<string, unknown>, fields: string[]) {
  return fields.every((field) => typeof record[field] === "string");
}

function hasRows(value: unknown, fields: string[], valid: (row: Record<string, unknown>) => boolean = () => true) {
  const ids = new Set<string>();
  return Array.isArray(value) && value.every((row: unknown) => {
    if (!isRecord(row) || typeof row.id !== "string" || !/^[a-z0-9_-]+$/i.test(row.id) ||
      ids.has(row.id) || !hasStrings(row, fields) || !valid(row)) return false;
    ids.add(row.id);
    return true;
  });
}

export function readDraft(value: string | null): TemplateDraft | null {
  try {
    const draft: unknown = value && JSON.parse(value);
    if (
      isRecord(draft) &&
      hasStrings(draft, ["team", "name", "description", "defaultTypeId"]) &&
      hasRows(draft.columns, ["label"], (row) =>
        typeof row.finished === "boolean" && (row.color == null || isWorkflowColor(row.color))) &&
      hasRows(draft.types, ["name", "description"]) &&
      hasRows(draft.items, ["title", "columnId", "typeId"])
    ) {
      const parsed = draft as TemplateDraft;
      if (parsed.types.length && !parsed.types.some(({ id }) => id === parsed.defaultTypeId)) {
        parsed.defaultTypeId = parsed.types[0].id;
      }
      return parsed;
    }
  } catch {
    // Treat an unreadable saved draft as absent.
  }
  return null;
}

export function moveRow<T>(rows: T[], index: number, step: -1 | 1): T[] {
  const destination = index + step;
  if (destination < 0 || destination >= rows.length) return rows;
  const reordered = [...rows];
  [reordered[index], reordered[destination]] = [reordered[destination], reordered[index]];
  return reordered;
}
