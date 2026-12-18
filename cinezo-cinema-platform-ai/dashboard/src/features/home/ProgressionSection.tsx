import { TrendChart, type TrendPoint, type TrendSeries } from "../../components/charts/TrendChart";
import { Legend } from "../../components/ui/Legend";
import { Section } from "../../components/ui/Section";
import { PROGRESSION_METRICS } from "../../lib/colors";
import { shortDate } from "../../lib/format";
import type { Run } from "../../types";

interface ProgressionSectionProps {
  runs: Run[];
  selectedDate: string;
}

const SERIES_SPEC: readonly TrendSeries[] = PROGRESSION_METRICS.map((metric) => ({
  key: metric.name,
  label: metric.name,
  color: metric.color,
  strokeDasharray: metric.strokeDasharray,
}));

const releaseLabel = (run: Run) => run.release ?? shortDate(run.date);

/** Biểu đồ nhỏ theo dõi các metric chính của LoRA qua từng release (RC6 → RC7 → …). */
export function ProgressionSection({ runs, selectedDate }: ProgressionSectionProps) {
  const evaluated = [...runs].reverse().filter((run) => run.evaluation !== null);
  if (evaluated.length === 0) return null;

  const agents = new Map<string, string>();
  for (const run of evaluated) {
    for (const agent of run.evaluation!.agents) {
      if (!agents.has(agent.agent)) {
        agents.set(agent.agent, agent.label);
      }
    }
  }
  if (agents.size === 0) return null;

  const selectedRun = evaluated.find((run) => run.date === selectedDate) ?? null;
  const highlightLabel = selectedRun ? releaseLabel(selectedRun) : undefined;
  const rangeLabel =
    evaluated.length > 1
      ? `${releaseLabel(evaluated[0]!)} → ${releaseLabel(evaluated.at(-1)!)}`
      : releaseLabel(evaluated[0]!);

  return (
    <Section
      title="Tiến bộ LoRA qua các release"
      subtitle={`Các metric cốt lõi theo thời gian (${rangeLabel})`}
      aside={
        <Legend
          items={SERIES_SPEC.map((item) => ({
            label: item.label,
            color: item.color,
            strokeDasharray: item.strokeDasharray,
            line: true,
          }))}
        />
      }
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[...agents.entries()].map(([agentKey, agentLabel]) => {
          const data: TrendPoint[] = evaluated.map((run) => {
            const found = run.evaluation!.agents.find((item) => item.agent === agentKey);
            const point: TrendPoint = { label: releaseLabel(run) };
            for (const spec of SERIES_SPEC) {
              const metric = found?.metrics.find((m) => m.name === spec.key);
              point[spec.key] = metric?.lora?.percent ?? null;
            }
            return point;
          });

          return (
            <div key={agentKey} className="rounded-xl border border-line bg-panel p-4">
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-ink">{agentLabel}</h3>
                <span className="text-[11px] text-muted">LoRA · {evaluated.length} release</span>
              </div>
              <TrendChart data={data} series={SERIES_SPEC} highlightLabel={highlightLabel} height={176} />
            </div>
          );
        })}
      </div>
      <p className="mt-2.5 text-xs text-muted">
        Lưu ý: tập test có thể thay đổi giữa các release nên biến động phản ánh cả dữ liệu lẫn mô hình.
        {evaluated.length === 1 && " Hiện mới có 1 release đã eval; các release sau sẽ nối tiếp trên cùng trục."}
      </p>
    </Section>
  );
}
