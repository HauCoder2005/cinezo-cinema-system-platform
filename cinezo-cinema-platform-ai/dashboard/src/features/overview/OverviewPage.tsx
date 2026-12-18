import { useState } from "react";
import { ArrowRight, FileText } from "lucide-react";

import { pct, shortDate } from "../../lib/format";
import type { AgentMetric, AgentResult, Evaluation, Run } from "../../types";

type Dataset = "test" | "benchmark";

const METRICS = ["Hành vi", "Tập tool", "Đối số"] as const;
const AGENTS = [
  { key: "customer", title: "Customer", description: "Trợ lý khách hàng", color: "customer" },
  { key: "business", title: "Business", description: "Trợ lý quản lý rạp", color: "business" },
] as const;

function evaluationOf(run: Run, dataset: Dataset): Evaluation | null {
  return dataset === "test" ? run.evaluation : run.benchmark ?? null;
}

function agentOf(evaluation: Evaluation | null, key: string): AgentResult | undefined {
  return evaluation?.agents.find((agent) => agent.agent === key);
}

function metricOf(agent: AgentResult | undefined, name: string): AgentMetric | undefined {
  return agent?.metrics.find((metric) => metric.name === name);
}

function metricText(metric: AgentMetric | undefined): string {
  return metric?.lora ? pct(metric.lora.percent) : "—";
}

function MetricResult({ metric, color }: { metric: AgentMetric | undefined; color: "customer" | "business" }) {
  return (
    <div className="overview-metric">
      <strong className="tabular-nums">{metricText(metric)}</strong>
      <span className="overview-metric__track" aria-hidden="true">
        <span className={`overview-metric__fill overview-metric__fill--${color}`} style={{ width: `${metric?.lora?.percent ?? 0}%` }} />
      </span>
      <small>{metric?.lora ? `LoRA · n=${metric.lora.n}` : "Chưa có dữ liệu"}</small>
      {metric?.base && <small>Base {pct(metric.base.percent)}</small>}
    </div>
  );
}

function LatestAgent({ evaluation, agentKey, color, title, description }: {
  evaluation: Evaluation;
  agentKey: string;
  color: "customer" | "business";
  title: string;
  description: string;
}) {
  const agent = agentOf(evaluation, agentKey);
  return (
    <div className={`latest-agent latest-agent--${color}`}>
      <div className="latest-agent__heading"><span className="agent-symbol">{title[0]}</span><div><h3>{title}</h3><p>{description} · {agent?.samples ?? 0} mẫu</p></div></div>
      <div className="latest-agent__metrics">
        {METRICS.map((name) => <div key={name}><span className="metric-label">{name}</span><MetricResult metric={metricOf(agent, name)} color={color} /></div>)}
      </div>
    </div>
  );
}

function ComparisonTable({ runs, dataset, agentKey, title, description, color, onOpen }: {
  runs: Run[];
  dataset: Dataset;
  agentKey: string;
  title: string;
  description: string;
  color: "customer" | "business";
  onOpen: (date: string) => void;
}) {
  return (
    <section className="comparison-panel">
      <header className="comparison-panel__heading"><span className={`agent-symbol agent-symbol--${color}`}>{title[0]}</span><div><h3>{title}</h3><p>{description}</p></div></header>
      <div className="comparison-panel__scroll">
        <table className="comparison-table">
          <thead><tr><th>RC</th>{METRICS.map((name) => <th key={name}>{name}</th>)}<th><span className="sr-only">Mở báo cáo</span></th></tr></thead>
          <tbody>
            {runs.map((run) => {
              const agent = agentOf(evaluationOf(run, dataset), agentKey);
              return <tr key={run.date}>
                <td><strong>{run.release ?? run.date}</strong><small>{shortDate(run.date)}</small></td>
                {METRICS.map((name) => <td key={name}><MetricResult metric={metricOf(agent, name)} color={color} /></td>)}
                <td><button type="button" onClick={() => onOpen(run.date)} aria-label={`Xem báo cáo ${run.release ?? run.date}`}><ArrowRight size={16} /></button></td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function OverviewPage({ runs, onOpen }: { runs: Run[]; onOpen: (date: string) => void }) {
  const [dataset, setDataset] = useState<Dataset>("test");
  const testRuns = runs.filter((run) => run.evaluation);
  const benchmarkRuns = runs.filter((run) => run.benchmark);
  const selectedRuns = dataset === "test" ? testRuns : benchmarkRuns;
  const latest = selectedRuns[0];
  const latestEvaluation = latest ? evaluationOf(latest, dataset) : null;

  return (
    <div className="overview-flow">
      <header className="overview-heading">
        <div><span className="eyebrow">CINEZO AI / ĐÁNH GIÁ MÔ HÌNH</span><h1>Tổng quan các RC</h1><p>Chọn tập đánh giá, sau đó đọc kết quả mới nhất và so sánh cùng một chỉ số qua các RC.</p></div>
      </header>

      <div className="dataset-chooser" role="group" aria-label="Chọn tập đánh giá">
        <button type="button" className={dataset === "test" ? "is-active" : ""} onClick={() => setDataset("test")} aria-pressed={dataset === "test"}><strong>Tập test</strong><span>{testRuns.length} RC có kết quả</span></button>
        <button type="button" className={dataset === "benchmark" ? "is-active" : ""} onClick={() => setDataset("benchmark")} aria-pressed={dataset === "benchmark"}><strong>Benchmark</strong><span>{benchmarkRuns.length} RC · tập giữ riêng</span></button>
      </div>

      {latest && latestEvaluation ? <>
        <section className="latest-panel">
          <div className="section-heading"><div><span className="section-number">01</span><div><h2>Kết quả mới nhất · {latest.release ?? latest.date}</h2><p>{dataset === "benchmark" ? "Tập benchmark giữ riêng" : "Tập test"} · LoRA so với Base · {shortDate(latest.date)}</p></div></div><button type="button" onClick={() => onOpen(latest.date)}>Xem chi tiết <ArrowRight size={15} /></button></div>
          <div className="latest-agents">{AGENTS.map((agent) => <LatestAgent key={agent.key} evaluation={latestEvaluation} agentKey={agent.key} color={agent.color} title={agent.title} description={agent.description} />)}</div>
        </section>

        <section className="comparison-section">
          <div className="section-heading"><div><span className="section-number">02</span><div><h2>So sánh các RC</h2><p>Chỉ so sánh trong {dataset === "benchmark" ? "benchmark" : "tập test"}; mỗi bảng dành cho một trợ lý.</p></div></div><span className="section-count">{selectedRuns.length} RC</span></div>
          <div className="comparison-grid">{AGENTS.map((agent) => <ComparisonTable key={agent.key} runs={selectedRuns} dataset={dataset} agentKey={agent.key} title={agent.title} description={agent.description} color={agent.color} onOpen={onOpen} />)}</div>
        </section>
      </> : <div className="empty-dataset">Chưa có báo cáo cho tập đánh giá này.</div>}

      <div className="overview-footnote"><FileText size={16} /><p><strong>Cách đọc:</strong> giá trị lớn là LoRA, số nhỏ bên dưới là Base và số mẫu `n`. {dataset === "test" ? "RC6 dùng cách chấm một số chỉ số khác RC7 trở đi." : "Benchmark được giữ riêng, không dùng để sửa dữ liệu."} Mở một RC để xem bảng đầy đủ và các mẫu lỗi.</p></div>
    </div>
  );
}
