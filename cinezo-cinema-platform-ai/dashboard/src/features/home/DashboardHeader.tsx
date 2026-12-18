import { Cpu, HardDrive, RefreshCw, Thermometer } from "lucide-react";

import { Header } from "../../components/layout/Header";
import { Segmented, type SegmentOption } from "../../components/ui/Segmented";
import { Tag } from "../../components/ui/Tag";
import { mibToGib, pct, shortDate } from "../../lib/format";
import type { GpuLive, Run } from "../../types";

interface DashboardHeaderProps {
  runs: Run[];
  selected: string;
  onSelect: (date: string) => void;
  fetchedAt: Date | null;
  onReload: () => void;
  gpuLive: GpuLive | null;
}

function runStatus(run: Run): SegmentOption["status"] {
  if (run.progress?.stalled) return "warn";
  if (run.progress) return "live";
  if (run.train && !run.evaluation) return "pending";
  return undefined;
}

function GpuLiveStrip({ gpu }: { gpu: GpuLive }) {
  const vramPercent = gpu.memory_total_mib > 0 ? (gpu.memory_used_mib / gpu.memory_total_mib) * 100 : 0;
  const hot = gpu.temperature_c >= 82;

  return (
    <div
      aria-label="Trạng thái GPU trực tiếp"
      className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-line bg-panel px-3.5 py-2 text-xs"
    >
      <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
        <Cpu className="size-3.5 text-lora" aria-hidden="true" />
        GPU trực tiếp
      </span>

      <span className="inline-flex items-center gap-2 text-muted tabular-nums">
        <span>Tải</span>
        <span className="h-1.5 w-14 overflow-hidden rounded-full bg-soft" aria-hidden="true">
          <span
            className="block h-full rounded-full bg-lora"
            style={{ width: `${Math.min(100, Math.max(0, gpu.utilization_percent))}%` }}
          />
        </span>
        <strong className="font-semibold text-ink">{gpu.utilization_percent}%</strong>
      </span>

      <span className="inline-flex items-center gap-1.5 text-muted tabular-nums">
        <HardDrive className="size-3.5 shrink-0" aria-hidden="true" />
        <span>VRAM</span>
        <strong className="font-semibold text-ink">
          {mibToGib(gpu.memory_used_mib)} / {mibToGib(gpu.memory_total_mib)}
        </strong>
        <span>({pct(vramPercent, 0)})</span>
      </span>

      <span className="inline-flex items-center gap-1 text-muted tabular-nums">
        <Thermometer className={`size-3.5 shrink-0 ${hot ? "text-warn-ink" : ""}`} aria-hidden="true" />
        <strong className={`font-semibold ${hot ? "text-warn-ink" : "text-ink"}`}>{gpu.temperature_c} °C</strong>
        {hot && <Tag tone="warn">nhiệt cao</Tag>}
      </span>
    </div>
  );
}

export function DashboardHeader({ runs, selected, onSelect, fetchedAt, onReload, gpuLive }: DashboardHeaderProps) {
  const options: SegmentOption[] = runs.map((run) => ({
    value: run.date,
    label: run.release ?? shortDate(run.date),
    sublabel: run.release ? shortDate(run.date) : undefined,
    status: runStatus(run),
  }));

  return (
    <Header
      brand={
        <p className="font-display text-lg font-bold tracking-wide text-ink">
          cine
          <span data-text="Z" className="layered">
            Z
          </span>
          o AI
        </p>
      }
      title="Theo dõi huấn luyện"
      controls={<Segmented label="Chọn lần chạy" options={options} value={selected} onChange={onSelect} />}
      meta={
        <div className="flex flex-wrap items-center gap-2">
          <span>
            {fetchedAt
              ? `Cập nhật lúc ${fetchedAt.toLocaleTimeString("vi-VN", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })}`
              : "Đang đồng bộ số liệu…"}
          </span>
          <button
            type="button"
            onClick={onReload}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-line bg-panel px-2 py-0.5 text-[11px] font-medium text-ink hover:border-lora hover:text-lora"
          >
            <RefreshCw className="size-3" aria-hidden="true" />
            Làm mới
          </button>
        </div>
      }
      extra={gpuLive ? <GpuLiveStrip gpu={gpuLive} /> : undefined}
    />
  );
}
