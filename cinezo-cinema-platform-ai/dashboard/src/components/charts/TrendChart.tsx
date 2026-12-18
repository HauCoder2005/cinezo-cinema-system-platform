import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { pct } from "../../lib/format";
import { ChartTooltip } from "./ChartTooltip";

export interface TrendSeries {
  key: string;
  label: string;
  color: string;
  strokeDasharray?: string;
}

export interface TrendPoint {
  label: string;
  [key: string]: string | number | null | undefined;
}

interface TrendChartProps {
  data: TrendPoint[];
  series: readonly TrendSeries[];
  /** Mốc X đang chọn để đánh dấu nhẹ bằng đường dọc. */
  highlightLabel?: string;
  yDomain?: [number, number];
  formatValue?: (value: number) => string;
  height?: number;
}

/** Biểu đồ đường nhỏ theo các mốc rời rạc (ví dụ các phiên bản theo thời gian). */
export function TrendChart({
  data,
  series,
  highlightLabel,
  yDomain = [0, 100],
  formatValue = (value) => pct(value),
  height = 176,
}: TrendChartProps) {
  const single = data.length <= 1;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 10, right: 16, bottom: 2, left: -8 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          padding={{ left: single ? 48 : 20, right: single ? 48 : 20 }}
        />
        <YAxis
          domain={yDomain}
          ticks={[0, 25, 50, 75, 100]}
          tickFormatter={(value: number) => `${value}%`}
          tickLine={false}
          axisLine={false}
          width={44}
        />
        <Tooltip content={<ChartTooltip formatValue={formatValue} />} />
        {highlightLabel && data.some((point) => point.label === highlightLabel) && (
          <ReferenceLine x={highlightLabel} stroke="var(--line)" strokeWidth={1.5} strokeDasharray="4 4" />
        )}
        {series.map((item) => (
          <Line
            key={item.key}
            type="linear"
            dataKey={item.key}
            name={item.label}
            stroke={item.color}
            strokeWidth={item.strokeDasharray ? 2 : 2.5}
            strokeDasharray={item.strokeDasharray}
            dot={{
              r: single ? 5 : 4,
              fill: item.color,
              stroke: "var(--panel)",
              strokeWidth: 2,
            }}
            activeDot={{ r: 5.5, fill: item.color, stroke: "var(--panel)", strokeWidth: 2 }}
            connectNulls
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
