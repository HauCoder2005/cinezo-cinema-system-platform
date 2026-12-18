import { DataBar } from "../../components/ui/DataBar";
import { DeltaBadge } from "../../components/ui/DeltaBadge";
import { Section } from "../../components/ui/Section";
import { Tag } from "../../components/ui/Tag";
import { SERIES } from "../../lib/colors";
import { delta, pct, shortDate } from "../../lib/format";
import { agentInsight } from "../../lib/insights";
import type { AgentResult, Run } from "../../types";

const SMALL_SAMPLE_THRESHOLD = 15;

interface ResultsSectionProps {
  run: Run;
  /** Lần chạy trước có eval, dùng cho cột "So với release trước". */
  previous: Run | null;
  metricHelp: Record<string, string>;
  datasetLabel?: "test" | "benchmark";
}

function PreviousDelta({ current, before }: { current: number | null; before: number | null }) {
  if (current === null || before === null) return <span className="text-muted">—</span>;
  const diff = current - before;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums">
      <span aria-hidden="true" className="size-1.5 rounded-full" style={{ background: SERIES.previous }} />
      <span className={Math.abs(diff) < 0.05 ? "text-muted" : "font-medium text-ink"}>{delta(diff)}</span>
    </span>
  );
}

function SampleCell({ n }: { n: number | undefined }) {
  if (n === undefined) return <span className="text-muted">—</span>;
  const small = n < SMALL_SAMPLE_THRESHOLD;
  return (
    <span className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap tabular-nums">
      <span className="text-muted">{n}</span>
      {small && (
        <Tag tone="warn" title={`Chỉ có ${n} mẫu (< 15), số liệu dễ dao động mạnh`}>
          ít mẫu
        </Tag>
      )}
    </span>
  );
}

function AgentTable({
  agent,
  previous,
  previousLabel,
  metricHelp,
}: {
  agent: AgentResult;
  previous: AgentResult | null;
  previousLabel: string;
  metricHelp: Record<string, string>;
}) {
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[15px] font-semibold text-ink">
          {agent.label} <span className="font-normal text-muted">({agent.samples} câu test)</span>
        </h3>
      </div>

      {/* Bảng đầy đủ trên màn hình từ 640px trở lên */}
      <div className="hidden overflow-x-auto rounded-xl border border-line bg-panel sm:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs whitespace-nowrap text-muted">
              <th className="px-4 py-2.5 font-medium">Metric</th>
              <th className="px-3 py-2.5 text-right font-medium">Model gốc</th>
              <th className="w-[30%] px-3 py-2.5 font-medium">LoRA</th>
              <th className="px-3 py-2.5 text-right font-medium">Thay đổi</th>
              {previous && <th className="px-3 py-2.5 text-right font-medium">So với {previousLabel}</th>}
              <th className="px-4 py-2.5 text-right font-medium">n</th>
            </tr>
          </thead>
          <tbody>
            {agent.metrics.map((metric) => {
              const before = previous?.metrics.find((m) => m.name === metric.name)?.lora ?? null;
              const sampleCount = (metric.lora ?? metric.base)?.n;
              return (
                <tr key={metric.name} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-ink">{metric.name}</p>
                    {metricHelp[metric.name] && (
                      <p className="mt-0.5 text-xs text-muted">{metricHelp[metric.name]}</p>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right whitespace-nowrap text-muted tabular-nums">
                    {metric.base ? pct(metric.base.percent) : "—"}
                  </td>
                  <td className="px-3 py-3">
                    <DataBar
                      value={metric.lora?.percent ?? null}
                      reference={metric.base?.percent ?? null}
                      color={SERIES.lora}
                      referenceColor={SERIES.base}
                    />
                  </td>
                  <td className="px-3 py-3 text-right">
                    {metric.base && metric.lora ? (
                      <DeltaBadge points={metric.lora.percent - metric.base.percent} />
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  {previous && (
                    <td className="px-3 py-3 text-right">
                      <PreviousDelta current={metric.lora?.percent ?? null} before={before?.percent ?? null} />
                    </td>
                  )}
                  <td className="px-4 py-3 text-right">
                    <SampleCell n={sampleCount} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Thẻ gọn cho màn hình nhỏ (390px), không cần cuộn ngang */}
      <div className="divide-y divide-line rounded-xl border border-line bg-panel sm:hidden">
        {agent.metrics.map((metric) => {
          const before = previous?.metrics.find((m) => m.name === metric.name)?.lora ?? null;
          const sampleCount = (metric.lora ?? metric.base)?.n;
          return (
            <div key={metric.name} className="space-y-2 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{metric.name}</p>
                  {metricHelp[metric.name] && (
                    <p className="mt-0.5 text-xs text-muted">{metricHelp[metric.name]}</p>
                  )}
                </div>
                <div className="shrink-0 text-xs">
                  <span className="mr-1 text-muted">n=</span>
                  <SampleCell n={sampleCount} />
                </div>
              </div>
              <DataBar
                value={metric.lora?.percent ?? null}
                reference={metric.base?.percent ?? null}
                color={SERIES.lora}
                referenceColor={SERIES.base}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-muted tabular-nums">
                  Model gốc: <strong className="font-medium text-ink">{metric.base ? pct(metric.base.percent) : "—"}</strong>
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {metric.base && metric.lora && <DeltaBadge points={metric.lora.percent - metric.base.percent} />}
                  {previous && (
                    <span className="text-muted">
                      So với {previousLabel}:{" "}
                      <PreviousDelta current={metric.lora?.percent ?? null} before={before?.percent ?? null} />
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-xs leading-relaxed text-muted">{agentInsight(agent)}</p>
    </div>
  );
}

export function ResultsSection({ run, previous, metricHelp, datasetLabel = "test" }: ResultsSectionProps) {
  if (!run.evaluation) return null;
  const runLabel = run.release ?? shortDate(run.date);
  const previousLabel = previous ? (previous.release ?? shortDate(previous.date)) : "";

  return (
    <Section
      title={`Kết quả trên tập ${datasetLabel} (${runLabel})`}
      aside={
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs">
          <span className="inline-flex items-center gap-1.5 text-ink">
            <span className="h-2 w-4 rounded-full" style={{ background: SERIES.lora }} />
            LoRA
          </span>
          <span className="inline-flex items-center gap-1.5 text-ink">
            <span className="h-3.5 w-[2.5px] rounded-full" style={{ background: SERIES.base }} />
            Model gốc
          </span>
          {previous && (
            <span className="inline-flex items-center gap-1.5 text-ink">
              <span className="size-2 rounded-full" style={{ background: SERIES.previous }} />
              So với {previousLabel}
            </span>
          )}
        </div>
      }
    >
      <div className="space-y-6">
        {run.evaluation.agents.map((agent) => (
          <AgentTable
            key={agent.agent}
            agent={agent}
            previous={previous?.evaluation?.agents.find((a) => a.agent === agent.agent) ?? null}
            previousLabel={previousLabel}
            metricHelp={metricHelp}
          />
        ))}
        {previous && (
          <p className="text-xs text-muted">
            Cột “So với {previousLabel}” so LoRA hai release; metric dưới {SMALL_SAMPLE_THRESHOLD} mẫu được gắn nhãn “ít
            mẫu” để đọc thận trọng.
          </p>
        )}
      </div>
    </Section>
  );
}
