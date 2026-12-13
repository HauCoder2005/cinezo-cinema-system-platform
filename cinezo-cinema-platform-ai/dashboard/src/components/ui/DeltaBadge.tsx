import { delta } from "../../lib/format";

/** Nhãn tăng/giảm có ký hiệu mũi tên + chữ, không chỉ dựa vào màu. */
export function DeltaBadge({ points }: { points: number }) {
  const tone =
    points >= 0.05
      ? "border-ok-border bg-ok-bg text-ok-ink"
      : points <= -0.05
        ? "border-danger-border bg-danger-bg text-danger-ink"
        : "border-line bg-soft text-muted";
  const arrow = points >= 0.05 ? "▲" : points <= -0.05 ? "▼" : "•";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap tabular-nums ${tone}`}
    >
      <span aria-hidden="true" className="text-[9px] leading-none">
        {arrow}
      </span>
      {delta(points)}
    </span>
  );
}
