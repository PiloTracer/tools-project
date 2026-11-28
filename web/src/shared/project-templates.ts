import type { BoardColumn } from "./board-columns";

export type TemplateChoice = {
  key: string;
  name: string;
  team: string | null;
  description: string | null;
  columns: { label: string }[];
};

export type ProjectTemplate = Omit<TemplateChoice, "columns"> & {
  id: string;
  columns: (BoardColumn & { sort_order: number; is_finished: boolean })[];
  work_types: { key: string; name: string; description: string | null; is_default: boolean }[];
  items: { title: string; column_key: string; work_type_key: string }[];
};

export const BASIC_TEMPLATE: TemplateChoice = {
  key: "basic",
  name: "Basic",
  team: null,
  description: "Today's project. The current board and the current work types.",
  columns: [],
};

const DEPARTMENT_ORDER = [
  "Engineering",
  "HR",
  "Design",
  "Legal",
  "Finance",
  "IT",
  "Project Management",
  "Sales",
  "Marketing",
  "Operations",
];

function departmentRank(team: string | null): number {
  if (!team) return -1;
  const index = DEPARTMENT_ORDER.indexOf(team);
  return index === -1 ? DEPARTMENT_ORDER.length : index;
}

export function sortTemplates<T extends TemplateChoice>(templates: T[]): T[] {
  return [...templates].sort((a, b) => {
    if (a.key === BASIC_TEMPLATE.key) return -1;
    if (b.key === BASIC_TEMPLATE.key) return 1;
    return departmentRank(a.team) - departmentRank(b.team) || a.name.localeCompare(b.name);
  });
}

