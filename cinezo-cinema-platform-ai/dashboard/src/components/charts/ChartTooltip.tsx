interface Entry {
  name?: string | number;
  value?: number | string | (number | string)[];
  color?: string;
  dataKey?: string | number;
  payload?: Record<string, unknown>;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: readonly Entry[];
  label?: string | number;
  formatLabel?: (label: string | number) => string;
  formatValue: (value: number, entry: Entry) => string;
}

/** Tooltip dùng chung cho biểu đồ Recharts: chấm màu, tên chuỗi và giá trị đã định dạng. */
export function ChartTooltip({ active, payload, label, formatLabel, formatValue }: ChartTooltipProps) {
  const rows = (payload ?? []).filter((entry) => typeof entry.value === "number");
  if (!active || rows.length === 0) return null;
  return (
    <div className="min-w-36 rounded-lg border border-line bg-panel px-3 py-2 text-xs shadow-lg">
      {label !== undefined && (
        <p className="mb-1.5 border-b border-line pb-1 font-semibold text-ink">
          {formatLabel ? formatLabel(label) : label}
        </p>
      )}
      <div className="space-y-1">
        {rows.map((entry) => (
          <p key={String(entry.dataKey)} className="flex items-center gap-2">
            <span className="size-2 shrink-0 rounded-full" style={{ background: entry.color }} />
            <span className="text-muted">{entry.name}</span>
            <span className="ml-auto pl-3 font-semibold text-ink tabular-nums">
              {formatValue(entry.value as number, entry)}
            </span>
          </p>
        ))}
      </div>
    </div>
  );
}
