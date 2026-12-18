import { useEffect, useState } from "react";
import { AlertTriangle, ArrowLeft, BarChart3, FileText, LayoutDashboard, RefreshCw } from "lucide-react";

import { CopyCommand } from "./components/ui/CopyCommand";
import { ErrorsSection } from "./features/home/ErrorsSection";
import { ProgressionSection } from "./features/home/ProgressionSection";
import { ResultsSection } from "./features/home/ResultsSection";
import { StatusSection } from "./features/home/StatusSection";
import { TrainingSection } from "./features/home/TrainingSection";
import { OverviewPage } from "./features/overview/OverviewPage";
import { useDashboardData } from "./lib/useDashboardData";
import { shortDate } from "./lib/format";
import type { Run } from "./types";

function routeFromHash(): string {
  return window.location.hash.replace(/^#\/?/, "") || "overview";
}

export default function App() {
  const { data, error, fetchedAt, reload } = useDashboardData();
  const [route, setRoute] = useState(routeFromHash);
  const [dataset, setDataset] = useState<"test" | "benchmark">("benchmark");

  useEffect(() => {
    const onHash = () => setRoute(routeFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const open = (date: string) => { window.location.assign(`#/rc/${date}`); };
  const overview = () => { window.location.assign("#/overview"); };

  if (!data) {
    return (
      <main className="mx-auto max-w-2xl space-y-3 px-5 py-16">
        <p className="text-[15px]">{error ? `Không đọc được dashboard.json (${error}). Chạy lệnh này rồi tải lại trang:` : "Đang tải số liệu…"}</p>
        {error && <CopyCommand command="uv run python -m cinezo_ai.report_html --watch 60" />}
      </main>
    );
  }

  const runs = data.runs;
  const date = route.startsWith("rc/") ? route.slice(3) : "";
  const run = date ? runs.find((item) => item.date === date) : null;
  const showBenchmark = dataset === "benchmark" && !!run?.benchmark;
  const activeEvaluation = showBenchmark ? run?.benchmark : run?.evaluation;
  const previous = run ? runs.slice(runs.indexOf(run) + 1).find((item) => showBenchmark ? item.benchmark : item.evaluation) ?? null : null;
  const displayRun: Run | null = run ? { ...run, evaluation: activeEvaluation ?? null } : null;
  const displayPrevious: Run | null = previous ? { ...previous, evaluation: (showBenchmark ? previous.benchmark : previous.evaluation) ?? null } : null;

  return (
    <div className="app-shell">
      <aside className="side-nav">
        <button type="button" className="brand-lockup" onClick={overview} aria-label="Cinezo AI, về tổng quan"><span className="brand-mark">CZ</span><span>cinezo <b>AI</b><small>MODEL LAB</small></span></button>
        <nav aria-label="Điều hướng báo cáo" className="side-nav__links">
          <span className="side-nav__caption">BẢNG ĐIỀU KHIỂN</span>
          <button type="button" onClick={overview} className={!run ? "is-active" : ""}><LayoutDashboard size={16} /> Tổng quan</button>
          <span className="side-nav__caption side-nav__caption--spaced">CÁC RELEASE</span>
          {runs.map((item) => <button key={item.date} type="button" onClick={() => open(item.date)} className={run?.date === item.date ? "is-active" : ""}><BarChart3 size={16} /> {item.release ?? item.date}<small>{shortDate(item.date)}</small></button>)}
          <span className="side-nav__caption side-nav__caption--spaced">TÀI LIỆU</span>
          <a href="../index.html"><FileText size={16} /> HTML cổ điển</a>
        </nav>
        <div className="side-nav__foot">Qwen3.5-4B · LoRA<br />Báo cáo thử nghiệm nội bộ</div>
      </aside>

      <div className="workspace">
        <header className="site-header">
          <div className="site-header__inner">
            <div className="site-header__title"><span>CINEZO AI</span><strong>{run ? `${run.release ?? run.date} / Báo cáo` : "Tổng quan release"}</strong></div>
            <div className="site-header__right"><span>{fetchedAt ? `Đồng bộ ${fetchedAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}` : "Đang đồng bộ"}</span><button type="button" onClick={() => void reload()} aria-label="Làm mới dữ liệu" title="Làm mới dữ liệu"><RefreshCw size={16} /></button></div>
          </div>
        </header>

        {error && <div role="alert" className="data-warning"><AlertTriangle size={17} /> Lần đọc gần nhất thất bại ({error}). Đang giữ số liệu cũ.</div>}

        <main className="content-shell">
        {!run && <OverviewPage runs={runs} onOpen={open} />}
        {run && displayRun && (
          <div className="page-stack">
            <section className="detail-hero">
              <div><button type="button" onClick={overview} className="back-link"><ArrowLeft size={15} /> Tất cả RC</button><span className="eyebrow">RELEASE REPORT / {shortDate(run.date)}</span><h1>{run.release ?? run.date}<span> / báo cáo đánh giá</span></h1><p>Đối chiếu kết quả model gốc và LoRA, theo dõi huấn luyện và xem các mẫu lỗi của release này.</p></div>
              <div className="detail-hero__aside"><span>{run.benchmark ? "Test + benchmark" : run.evaluation ? "Tập test" : "Chưa có eval"}</span><strong>{run.release ?? "RC"}</strong></div>
            </section>

            <div className="run-strip" aria-label="Chọn release">
              {runs.map((item) => <button key={item.date} type="button" onClick={() => open(item.date)} className={item.date === run.date ? "is-current" : ""}><strong>{item.release ?? shortDate(item.date)}</strong><span>{shortDate(item.date)}</span></button>)}
            </div>

            <StatusSection run={run} />

            {(run.evaluation || run.benchmark) && <div className="dataset-switch" role="group" aria-label="Tập đánh giá"><span>ĐANG XEM</span><button type="button" className={!showBenchmark ? "is-active" : ""} onClick={() => setDataset("test")} disabled={!run.evaluation}>Tập test</button><button type="button" className={showBenchmark ? "is-active" : ""} onClick={() => setDataset("benchmark")} disabled={!run.benchmark}>Benchmark giữ riêng</button></div>}

            {activeEvaluation && <ResultsSection run={displayRun} previous={displayPrevious} metricHelp={data.metric_help} datasetLabel={showBenchmark ? "benchmark" : "test"} />}
            {activeEvaluation && <ErrorsSection evaluation={activeEvaluation} />}
            <ProgressionSection runs={runs} selectedDate={run.date} />
            <TrainingSection train={run.train} smoke={run.smoke} progress={run.progress} />
            <div className="detail-footer"><span>Dataset: {run.dataset ?? "chưa ghi nhận"}</span><span>Trang tự đọc lại dữ liệu mỗi 30 giây.</span></div>
          </div>
        )}
        </main>
      </div>
    </div>
  );
}
