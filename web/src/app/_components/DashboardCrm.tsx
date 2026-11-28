import Link from "next/link";

import type { PipelineStageRow } from "@/components/PipelineFunnel";
import { apiServerFetch } from "@/shared/server/session";

type PipelineData = {
  by_stage: PipelineStageRow[];
  total_value: number;
  won_value: number;
  conversion_rate: number | null;
  needs_attention_count: number;
};

const currency = new Intl.NumberFormat("en", { style: "currency", currency: "USD", maximumFractionDigits: 2 });

export async function DashboardCrm() {
  let pipeline: PipelineData | null = null;

  try {
    const response = await apiServerFetch("/v1/stats/pipeline");
    if (response.ok) pipeline = await response.json() as PipelineData;
  } catch {
    // The rest of the workspace remains available during a pipeline outage.
  }

  const total = pipeline?.by_stage.reduce((sum, stage) => sum + stage.count, 0) ?? 0;
  const peak = Math.max(1, ...(pipeline?.by_stage.map(({ count }) => count) ?? []));

  return (
    <section className="workbench-panel" aria-labelledby="workbench-pipeline">
      <div className="workbench-panel-heading">
        <h2 id="workbench-pipeline">Sales pipeline</h2>
        <Link href="/prospects" className="workbench-text-link">Open prospects <span aria-hidden>→</span></Link>
      </div>
      {pipeline && total > 0 ? (
        <div className="workbench-pipeline">
          <dl className="workbench-pipeline-totals">
            <div><dt>Pipeline value</dt><dd>{currency.format(pipeline.total_value)}</dd></div>
            <div><dt>Won value</dt><dd>{currency.format(pipeline.won_value)}</dd></div>
            {pipeline.conversion_rate !== null ? (
              <div><dt>Conversion</dt><dd>{(pipeline.conversion_rate * 100).toFixed(1)}%</dd></div>
            ) : null}
            <div><dt>Needs attention</dt><dd>{pipeline.needs_attention_count}</dd></div>
          </dl>
          <div className="workbench-pipeline-stages">
            <h3>Prospects by stage</h3>
            <ul>
              {pipeline.by_stage.map(({ stage, label, count }) => (
                <li key={stage}>
                  <span>{label}</span>
                  <span className="workbench-stage-track" aria-hidden><span style={{ width: `${count / peak * 100}%` }} /></span>
                  <strong>{count}</strong>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : <p className="workbench-panel-empty muted">{pipeline ? "No prospects yet. Open prospects to add your first lead." : "Pipeline data is temporarily unavailable."}</p>}
    </section>
  );
}
