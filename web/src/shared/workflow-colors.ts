export const WORKFLOW_COLORS = [
  ["slate", "Slate"],
  ["sky", "Sky"],
  ["blue", "Blue"],
  ["teal", "Teal"],
  ["green", "Green"],
  ["lime", "Lime"],
  ["amber", "Amber"],
  ["orange", "Orange"],
  ["red", "Red"],
  ["rose", "Rose"],
  ["pink", "Pink"],
  ["violet", "Violet"],
] as const;

export type WorkflowColor = (typeof WORKFLOW_COLORS)[number][0];

export type WorkflowStep = {
  label: string;
  color?: WorkflowColor | null;
  is_finished?: boolean;
  sort_order?: number;
};

const automaticColors: WorkflowColor[] = ["slate", "teal", "amber", "rose"];

export function isWorkflowColor(value: unknown): value is WorkflowColor {
  return WORKFLOW_COLORS.some(([key]) => key === value);
}

export function workflowTone(step?: WorkflowStep) {
  if (!step) return undefined;
  if (isWorkflowColor(step.color)) return step.color;
  if (step.is_finished) return "green";
  return automaticColors[(step.sort_order ?? 0) % automaticColors.length];
}
