import { RefreshCw } from "lucide-react";

import { Header } from "../../components/layout/Header";
import { Segmented, type SegmentOption } from "../../components/ui/Segmented";
import { shortDate } from "../../lib/format";
import type { Run } from "../../types";

interface DashboardHeaderProps {
  runs: Run[];
  selected: string;
  onSelect: (date: string) => void;
  fetchedAt: Date | null;
  onReload: () => void;
}

function runStatus(run: Run): SegmentOption["status"] {
  if (run.progress?.stalled) return "warn";
  if (run.progress) return "live";
  if (run.train && !run.evaluation) return "pending";
  return undefined;
}

export function DashboardHeader({ runs, selected, onSelect, fetchedAt, onReload }: DashboardHeaderProps) {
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
    />
  );
}
