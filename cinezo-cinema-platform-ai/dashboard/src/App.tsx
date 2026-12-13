import { AlertTriangle } from "lucide-react";

import { CopyCommand } from "./components/ui/CopyCommand";
import { DashboardHeader } from "./features/home/DashboardHeader";
import { ErrorsSection } from "./features/home/ErrorsSection";
import { ProgressionSection } from "./features/home/ProgressionSection";
import { ResultsSection } from "./features/home/ResultsSection";
import { StatusSection } from "./features/home/StatusSection";
import { TrainingSection } from "./features/home/TrainingSection";
import { useDashboardData } from "./lib/useDashboardData";
import { usePersistentState } from "./lib/usePersistentState";

export default function App() {
  const { data, error, fetchedAt, reload } = useDashboardData();
  const [selected, setSelected] = usePersistentState<string>("cinezo-run", "");

  if (!data) {
    return (
      <main className="mx-auto max-w-2xl space-y-3 px-5 py-16">
        <p className="text-[15px]">
          {error ? `Không đọc được dashboard.json (${error}). Chạy lệnh này rồi tải lại trang:` : "Đang tải số liệu…"}
        </p>
        {error && <CopyCommand command="uv run python -m cinezo_ai.report_html --watch 60" />}
      </main>
    );
  }

  const runs = data.runs;
  const run = runs.find((item) => item.date === selected) ?? runs[0];
  if (!run) return <p className="p-10 text-sm text-muted">dashboard.json chưa có lần chạy nào.</p>;
  const index = runs.indexOf(run);
  const previous = runs.slice(index + 1).find((item) => item.evaluation) ?? null;

  return (
    <main className="mx-auto max-w-[960px] space-y-7 px-4 py-6 sm:px-6 sm:py-8">
      <DashboardHeader
        runs={runs}
        selected={run.date}
        onSelect={setSelected}
        fetchedAt={fetchedAt}
        onReload={() => void reload()}
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-warn-border bg-warn-bg px-3.5 py-2.5 text-xs text-warn-ink"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>Lần đọc gần nhất thất bại ({error}). Đang giữ số liệu cũ.</p>
        </div>
      )}

      <StatusSection run={run} />
      <ProgressionSection runs={runs} selectedDate={run.date} />
      <ResultsSection run={run} previous={run.evaluation ? previous : null} metricHelp={data.metric_help} />
      <TrainingSection train={run.train} smoke={run.smoke} progress={run.progress} />
      <ErrorsSection evaluation={run.evaluation} />

      <footer className="border-t border-line pt-4 text-xs text-muted">
        {run.dataset && <>Dataset <code className="font-mono">{run.dataset}</code> · </>}
        Tự động đọc lại số liệu mỗi 30 giây.
      </footer>
    </main>
  );
}
