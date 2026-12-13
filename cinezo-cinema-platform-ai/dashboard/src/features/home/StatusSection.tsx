import { Activity, AlertTriangle, CheckCircle2, Clock, Terminal } from "lucide-react";

import { CopyCommand } from "../../components/ui/CopyCommand";
import { ProgressBar } from "../../components/ui/ProgressBar";
import { Tag } from "../../components/ui/Tag";
import { clock, dec, delta, duration, epochNum, finishClock, int, pct } from "../../lib/format";
import type { LossRow, Run, TrainProgress } from "../../types";

const evalCommand = (date: string) =>
  [
    "uv run python -m cinezo_ai.eval_first_turn \\",
    "  --precision qlora \\",
    `  --report reports/${date}-first-turn-eval.md`,
  ].join("\n");

function currentEpochInfo(progress: TrainProgress): { label: string; detail: string } {
  const last = progress.losses.at(-1);
  if (!last) {
    return { label: "Epoch 1", detail: "Chưa xong epoch đầu" };
  }
  if (progress.evaluating) {
    return {
      label: `Epoch ${epochNum(last.epoch)}`,
      detail: `Chấm validation ${progress.evaluating.done}/${progress.evaluating.total}`,
    };
  }
  if (last.eval_loss !== null && progress.step < progress.total) {
    const next = Math.floor(last.epoch) + 1;
    return { label: `Epoch ${epochNum(next)}`, detail: `Đã xong epoch ${epochNum(last.epoch)}` };
  }
  return { label: `Epoch ${epochNum(last.epoch)}`, detail: "Đang cập nhật theo epoch" };
}

function evalLossInfo(losses: LossRow[]): { value: string; detail: string; regressed: boolean } {
  const evals = losses.filter((row): row is LossRow & { eval_loss: number } => row.eval_loss !== null);
  const latest = evals.at(-1);
  if (!latest) {
    return { value: "Chưa có", detail: "Hiện sau epoch 1", regressed: false };
  }
  const best = evals.reduce((acc, row) => (row.eval_loss < acc.eval_loss ? row : acc));
  if (evals.length === 1) {
    return {
      value: dec(latest.eval_loss),
      detail: `Tốt nhất · epoch ${epochNum(latest.epoch)}`,
      regressed: false,
    };
  }
  if (latest.epoch === best.epoch) {
    return {
      value: dec(latest.eval_loss),
      detail: `Tốt nhất hiện tại · epoch ${epochNum(best.epoch)}`,
      regressed: false,
    };
  }
  return {
    value: dec(latest.eval_loss),
    detail: `Tốt nhất ${dec(best.eval_loss)} (E${epochNum(best.epoch)})`,
    regressed: true,
  };
}

/** Khối ưu tiên cao nhất: trạng thái train đang chạy và việc cần làm tiếp theo. */
export function StatusSection({ run }: { run: Run }) {
  const name = run.release ?? "Lần chạy này";
  const { progress, train, evaluation, smoke } = run;

  if (progress) {
    const share = progress.total > 0 ? (progress.step / progress.total) * 100 : 0;
    const epoch = currentEpochInfo(progress);
    const evalSummary = evalLossInfo(progress.losses);

    return (
      <section aria-label="Trạng thái huấn luyện" className="space-y-4 rounded-xl border border-line bg-panel p-4 sm:p-5">
        {progress.stalled && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-danger-border bg-danger-bg px-3.5 py-2.5 text-sm text-danger-ink"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Log ngừng cập nhật từ {clock(progress.updated_at)}</p>
              <p className="mt-0.5 text-xs">
                Tiến trình train có thể đã dừng hoặc treo. Kiểm tra cuối log hoặc chạy{" "}
                <code className="rounded bg-panel/70 px-1 py-0.5 font-mono">nvidia-smi</code>.
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold sm:text-lg">{name} đang huấn luyện</h2>
            {progress.stalled ? (
              <Tag tone="danger">Tạm dừng / treo log</Tag>
            ) : progress.evaluating ? (
              <Tag tone="accent">Đang chấm validation</Tag>
            ) : (
              <Tag tone="accent">
                <Activity className="mr-1 size-3" aria-hidden="true" />
                Đang chạy
              </Tag>
            )}
          </div>
          <p className="text-sm font-semibold tabular-nums sm:text-base">
            <span>
              {int(progress.step)}/{int(progress.total)} bước
            </span>
            <span className="ml-2 text-lora">{pct(share, 1)}</span>
          </p>
        </div>

        <ProgressBar
          value={progress.step}
          max={progress.total}
          label="Tiến độ huấn luyện"
          animated={!progress.stalled}
          tone={progress.stalled ? "warn" : "primary"}
        />

        {progress.evaluating && !progress.stalled && (
          <div className="space-y-1.5 rounded-lg border border-line bg-soft/70 px-3 py-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-ink">Chấm validation cuối epoch</span>
              <span className="text-muted tabular-nums">
                {progress.evaluating.done}/{progress.evaluating.total} mẫu
              </span>
            </div>
            <ProgressBar
              value={progress.evaluating.done}
              max={progress.evaluating.total}
              label="Tiến độ chấm validation"
              animated
              size="sm"
            />
          </div>
        )}

        <dl className="grid grid-cols-2 gap-3 border-t border-line pt-4 sm:grid-cols-3 lg:grid-cols-5">
          <div>
            <dt className="text-xs text-muted">Thời gian còn lại</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{duration(progress.remaining_seconds)}</dd>
            <p className="text-[11px] text-muted tabular-nums">Đã chạy {duration(progress.elapsed_seconds)}</p>
          </div>
          <div>
            <dt className="text-xs text-muted">Dự kiến xong</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">
              {finishClock(progress.expected_finish, progress.updated_at)}
            </dd>
            <p className="text-[11px] text-muted tabular-nums">Log lúc {clock(progress.updated_at)}</p>
          </div>
          <div>
            <dt className="text-xs text-muted">Tốc độ</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{dec(progress.seconds_per_step, 1)} giây/bước</dd>
            <p className="text-[11px] text-muted">Trung bình gần nhất</p>
          </div>
          <div>
            <dt className="text-xs text-muted">Tiến trình epoch</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{epoch.label}</dd>
            <p className="text-[11px] text-muted">{epoch.detail}</p>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <dt className="text-xs text-muted">Eval loss mới nhất</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{evalSummary.value}</dd>
            <p className={`text-[11px] tabular-nums ${evalSummary.regressed ? "text-warn-ink" : "text-muted"}`}>
              {evalSummary.detail}
            </p>
          </div>
        </dl>
      </section>
    );
  }

  if (train && !evaluation) {
    return (
      <section aria-label="Việc cần làm tiếp" className="space-y-3 rounded-xl border border-line bg-panel p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Terminal className="size-4 text-base" aria-hidden="true" />
          <h2 className="text-base font-semibold">Việc cần làm tiếp: chạy eval cho {name}</h2>
          <Tag tone="warn">Chưa có eval</Tag>
        </div>
        <p className="text-sm text-ink">
          {name} đã train xong{train.finished_at ? ` lúc ${clock(train.finished_at)}` : ""} (
          {duration(train.elapsed_seconds)}). Chạy đánh giá lượt đầu trên tập test để đối chiếu LoRA với model gốc:
        </p>
        <CopyCommand command={evalCommand(run.date)} />
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <Clock className="size-3.5 shrink-0" aria-hidden="true" />
          Mất khoảng 20–30 phút. Trang tự hiển thị kết quả ngay khi có file report.
        </p>
      </section>
    );
  }

  if (evaluation) {
    const lead = evaluation.agents
      .map((agent) => ({ agent, metric: agent.metrics[0] }))
      .filter(({ metric }) => metric?.lora);
    return (
      <section aria-label="Tóm tắt kết quả" className="rounded-xl border border-line bg-panel p-4 sm:p-5">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="mt-0.5 size-4.5 shrink-0 text-ok-ink" aria-hidden="true" />
          <p className="text-sm leading-relaxed text-ink sm:text-[15px]">
            <strong>{name} đã có kết quả:</strong>{" "}
            {lead.map(({ agent, metric }, index) => (
              <span key={agent.agent}>
                {index > 0 && "; "}
                {agent.label} đạt {metric!.name.toLowerCase()} <strong>{pct(metric!.lora!.percent)}</strong>
                {metric!.base && ` (${delta(metric!.lora!.percent - metric!.base.percent)} so với model gốc)`}
              </span>
            ))}
            .
          </p>
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Trạng thái lần chạy" className="rounded-xl border border-line bg-panel p-4 sm:p-5 text-sm">
      <strong>{name}</strong> mới có smoke test{smoke?.max_steps ? ` (${smoke.max_steps} bước)` : ""}. Bước tiếp theo:
      chạy train đầy đủ để huấn luyện adapter và đánh giá trên tập test.
    </section>
  );
}
