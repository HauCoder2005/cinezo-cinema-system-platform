import { pct } from "../../lib/format";

interface DataBarProps {
  value: number | null;
  /** Vạch đánh dấu giá trị đối chiếu trên cùng thang 0–100%. */
  reference?: number | null;
  color: string;
  referenceColor?: string;
}

/** Thanh dữ liệu ngang trên thang 0–100%, kèm số phần trăm căn phải. */
export function DataBar({ value, reference = null, color, referenceColor }: DataBarProps) {
  if (value === null) return <span className="text-muted">—</span>;
  const clamped = Math.max(0, Math.min(100, value));
  const clampedRef = reference === null ? null : Math.max(0, Math.min(100, reference));
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative h-2 min-w-20 flex-1 rounded-full bg-soft">
        <div className="h-full rounded-full" style={{ width: `${clamped}%`, background: color }} />
        {clampedRef !== null && (
          <span
            aria-hidden="true"
            className="absolute -top-1 h-4 w-[2.5px] -translate-x-1/2 rounded-full"
            style={{ left: `${clampedRef}%`, background: referenceColor }}
          />
        )}
      </div>
      <span className="w-[3.4rem] text-right font-semibold tabular-nums">{pct(value)}</span>
    </div>
  );
}
