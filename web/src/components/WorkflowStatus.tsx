import type { CSSProperties } from "react";

import { workflowTone, type WorkflowStep } from "@/shared/workflow-colors";

export function WorkflowStepHeading({
  step, count, headingId, className,
}: {
  step: WorkflowStep;
  count: number;
  headingId?: string;
  className?: string;
}) {
  return (
    <div className={className ? `workflow-step-heading ${className}` : "workflow-step-heading"}
      data-workflow-color={workflowTone(step)}>
      <div className="workflow-step-caption">
        {headingId ? <h3 id={headingId}>{step.label}</h3> : <span>{step.label}</span>}
        <span className="workflow-step-count" title={`${count} tasks`}>{count}</span>
      </div>
      {step.is_finished ? <span className="workflow-step-finished">Finished</span> : null}
    </div>
  );
}

export function WorkflowStatusBadge({
  status, step, fallbackClassName = "pill", style,
}: {
  status: string;
  step?: WorkflowStep | null;
  fallbackClassName?: string;
  style?: CSSProperties;
}) {
  return step ? (
    <span className="workflow-status-badge" data-workflow-color={workflowTone(step)} style={style}>
      {step.label}
    </span>
  ) : <span className={fallbackClassName} style={style}>{status}</span>;
}
