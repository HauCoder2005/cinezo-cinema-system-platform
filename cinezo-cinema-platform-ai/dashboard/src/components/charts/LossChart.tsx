import { useId } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { dec, epochNum } from "../../lib/format";
import { Legend } from "../ui/Legend";
import { ChartTooltip } from "./ChartTooltip";

export interface LossPoint {
  epoch: number;
  train_loss: number | null;
  eval_loss: number | null;
}

interface LossChartProps {
  losses: LossPoint[];
  trainColor: string;
  evalColor: string;
  /** Epoch có eval loss thấp nhất (checkpoint được giữ lại). */
  bestEpoch?: number | null;
  height?: number;
  trainLabel?: string;
  evalLabel?: string;
  bestLabel?: string;
}

const formatEpochLabel = (epoch: number | string) =>
  `Epoch ${typeof epoch === "number" ? epochNum(epoch) : String(epoch).replace(".", ",")}`;

/** Biểu đồ loss theo từng epoch (không vẽ theo bước). */
export function LossChart({
  losses,
  trainColor,
  evalColor,
  bestEpoch = null,
  height = 220,
  trainLabel = "Train loss",
  evalLabel = "Eval loss",
  bestLabel = "Checkpoint được giữ",
}: LossChartProps) {
  const gradientId = useId().replace(/:/g, "");
  const best = losses.find((row) => row.epoch === bestEpoch && row.eval_loss !== null);
  const epochs = losses.map((row) => row.epoch);
  const singlePoint = epochs.length === 1;
  const xDomain: [number | "dataMin", number | "dataMax"] = singlePoint
    ? [Math.max(0, (epochs[0] ?? 1) - 0.5), (epochs[0] ?? 1) + 0.5]
    : ["dataMin", "dataMax"];

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <Legend
          items={[
            { label: trainLabel, color: trainColor, line: true },
            { label: evalLabel, color: evalColor, line: true },
          ]}
        />
        {best && (
          <span className="inline-flex items-center gap-1.5 text-xs text-muted">
            <span className="size-3 rounded-full border border-dashed border-ink" />
            <span>{bestLabel}</span>
          </span>
        )}
      </div>
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={losses} margin={{ top: 18, right: 16, bottom: 4, left: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={trainColor} stopOpacity={0.22} />
              <stop offset="100%" stopColor={trainColor} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis
            dataKey="epoch"
            type="number"
            domain={xDomain}
            ticks={epochs}
            tickFormatter={(value: number) => `E${epochNum(value)}`}
            tickLine={false}
            axisLine={false}
            padding={{ left: 14, right: 14 }}
          />
          <YAxis tickFormatter={(value: number) => dec(value, 3)} axisLine={false} tickLine={false} width={52} />
          <Tooltip content={<ChartTooltip formatLabel={formatEpochLabel} formatValue={(value) => dec(value)} />} />
          <Area
            type="monotone"
            dataKey="train_loss"
            name={trainLabel}
            stroke={trainColor}
            strokeWidth={2}
            fill={`url(#${gradientId})`}
            dot={{ r: 4, fill: trainColor, stroke: "var(--panel)", strokeWidth: 2 }}
            activeDot={{ r: 5, fill: trainColor, stroke: "var(--panel)", strokeWidth: 2 }}
            connectNulls
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="eval_loss"
            name={evalLabel}
            stroke={evalColor}
            strokeWidth={2}
            dot={{ r: 4, fill: evalColor, stroke: "var(--panel)", strokeWidth: 2 }}
            activeDot={{ r: 5, fill: evalColor, stroke: "var(--panel)", strokeWidth: 2 }}
            connectNulls
            isAnimationActive={false}
          />
          {best && (
            <ReferenceDot
              x={best.epoch}
              y={best.eval_loss ?? 0}
              r={10}
              fill="none"
              stroke="var(--ink)"
              strokeWidth={1.5}
              strokeDasharray="3 3"
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
