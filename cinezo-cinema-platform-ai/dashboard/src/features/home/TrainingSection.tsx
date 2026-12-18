import { ChevronDown } from "lucide-react";

import { LossChart } from "../../components/charts/LossChart";
import { Section } from "../../components/ui/Section";
import { SERIES } from "../../lib/colors";
import { dec, duration, epochNum, gib, int, pct } from "../../lib/format";
import { lossInsight } from "../../lib/insights";
import type { TrainProgress, TrainReport } from "../../types";

interface TrainingSectionProps {
  train: TrainReport | null;
  smoke: TrainReport | null;
  progress: TrainProgress | null;
}

function TrainFacts({ report }: { report: TrainReport }) {
  const vramRatio =
    report.peak_vram_bytes && report.vram_bytes ? (report.peak_vram_bytes / report.vram_bytes) * 100 : null;
  const facts: { label: string; value: string; sub?: string }[] = [
    {
      label: "Số mẫu",
      value: `${int(report.samples_train)} train`,
      sub: `+ ${int(report.samples_validation)} validation`,
    },
    {
      label: "Thời gian",
      value: duration(report.elapsed_seconds),
      sub: report.smoke ? `${report.max_steps ?? "—"} bước` : `${report.epochs ?? "—"} epoch`,
    },
    {
      label: "Checkpoint giữ lại",
      value: report.best_epoch === null ? "—" : `Epoch ${epochNum(report.best_epoch)}`,
      sub: report.best_eval_loss === null ? undefined : `eval loss ${dec(report.best_eval_loss)}`,
    },
    {
      label: "VRAM đỉnh",
      value:
        report.peak_vram_bytes && report.vram_bytes
          ? `${gib(report.peak_vram_bytes)} / ${gib(report.vram_bytes)}`
          : "—",
      sub:
        report.gpu_name && vramRatio !== null
          ? `${report.gpu_name.replace(/^NVIDIA GeForce\s+/i, "")} · ${pct(vramRatio, 0)}`
          : (report.gpu_name ?? undefined),
    },
  ];

  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
      {facts.map((fact) => (
        <div key={fact.label}>
          <dt className="text-xs text-muted">{fact.label}</dt>
          <dd className="mt-0.5 font-semibold text-ink tabular-nums">{fact.value}</dd>
          {fact.sub && <p className="text-[11px] text-muted tabular-nums">{fact.sub}</p>}
        </div>
      ))}
    </dl>
  );
}

function TrainConfigDisclosure({ report }: { report: TrainReport }) {
  const entries: [string, string][] = [
    ["Precision", report.precision ?? "—"],
    [
      "LoRA",
      report.lora_r && report.lora_alpha
        ? `r=${report.lora_r}, alpha=${report.lora_alpha} (${dec(report.trainable_parameters / 1e6, 1)} triệu tham số)`
        : `${dec(report.trainable_parameters / 1e6, 1)} triệu tham số`,
    ],
    ...(report.git_commit ? [["Git commit", report.git_commit.slice(0, 10)] as [string, string]] : []),
    ...(report.dataset_manifest_sha256
      ? [["Manifest SHA-256", `${report.dataset_manifest_sha256.slice(0, 14)}…`] as [string, string]]
      : []),
  ];

  return (
    <details className="rounded-xl border border-line bg-panel">
      <summary className="flex cursor-pointer items-center justify-between gap-2 px-4 py-2.5 text-xs font-medium text-muted hover:text-ink">
        <span>Cấu hình &amp; nguồn gốc</span>
        <ChevronDown className="disclosure-chevron size-4 shrink-0" aria-hidden="true" />
      </summary>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 border-t border-line px-4 py-3 text-xs sm:grid-cols-2">
        {entries.map(([key, value]) => (
          <div key={key} className="flex items-baseline justify-between gap-3">
            <dt className="text-muted">{key}</dt>
            <dd className="font-mono text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function SmokeDisclosure({ smoke }: { smoke: TrainReport }) {
  return (
    <details className="rounded-xl border border-line bg-panel">
      <summary className="flex cursor-pointer items-center justify-between gap-2 px-4 py-2.5 text-xs font-medium text-muted hover:text-ink">
        <span>
          Smoke test ({smoke.max_steps} bước · {duration(smoke.elapsed_seconds)})
        </span>
        <ChevronDown className="disclosure-chevron size-4 shrink-0" aria-hidden="true" />
      </summary>
      <div className="space-y-4 border-t border-line p-4">
        <TrainFacts report={smoke} />
        {smoke.losses.length > 0 && (
          <LossChart
            losses={smoke.losses}
            bestEpoch={smoke.best_epoch}
            trainColor={SERIES.train}
            evalColor={SERIES.eval}
            height={180}
          />
        )}
      </div>
    </details>
  );
}

/** Quá trình huấn luyện: loss theo epoch, checkpoint giữ lại, VRAM, thời gian, số mẫu và nhận xét. */
export function TrainingSection({ train, smoke, progress }: TrainingSectionProps) {
  if (!train && !smoke && !progress) return null;

  if (!train && progress) {
    const evalRows = progress.losses.filter((row) => row.eval_loss !== null);
    const bestEpoch =
      evalRows.length > 0
        ? evalRows.reduce((acc, row) => ((row.eval_loss ?? Infinity) < (acc.eval_loss ?? Infinity) ? row : acc)).epoch
        : null;

    return (
      <Section title="Quá trình train" aside="Loss ghi nhận theo từng epoch">
        <div className="space-y-3">
          <div className="space-y-3 rounded-xl border border-line bg-panel p-4 sm:p-5">
            {progress.losses.length > 0 ? (
              <>
                <LossChart
                  losses={progress.losses}
                  bestEpoch={bestEpoch}
                  trainColor={SERIES.train}
                  evalColor={SERIES.eval}
                  bestLabel="Eval loss tốt nhất hiện tại"
                  height={210}
                />
                <p className="text-xs leading-relaxed text-muted">{lossInsight(progress.losses, bestEpoch, false)}</p>
              </>
            ) : (
              <p className="text-sm text-muted">Biểu đồ loss theo epoch sẽ xuất hiện ngay khi hoàn tất epoch 1.</p>
            )}
          </div>
          {smoke && <SmokeDisclosure smoke={smoke} />}
        </div>
      </Section>
    );
  }

  const main = train ?? smoke!;

  return (
    <Section
      title="Quá trình train"
      aside={train ? "QLoRA 4-bit · giữ checkpoint có eval loss thấp nhất" : "Mới có smoke test"}
    >
      <div className="space-y-3">
        <div className="space-y-4 rounded-xl border border-line bg-panel p-4 sm:p-5">
          <TrainFacts report={main} />
          {main.losses.length > 0 && (
            <div className="border-t border-line pt-4">
              <LossChart
                losses={main.losses}
                bestEpoch={main.best_epoch}
                trainColor={SERIES.train}
                evalColor={SERIES.eval}
                height={220}
              />
            </div>
          )}
          <p className="rounded-lg bg-soft/80 px-3 py-2 text-xs leading-relaxed text-ink">
            {lossInsight(main.losses, main.best_epoch, main.smoke)}
          </p>
        </div>
        {train && <TrainConfigDisclosure report={train} />}
        {train && smoke && <SmokeDisclosure smoke={smoke} />}
      </div>
    </Section>
  );
}
