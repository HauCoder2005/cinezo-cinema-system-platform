export interface LegendItem {
  label: string;
  color: string;
  /** Dùng cho biểu đồ đường: kiểu nét (rỗng = nét liền, hoặc strokeDasharray như "6 3"). */
  strokeDasharray?: string;
  /** Hiển thị dạng vạch kẻ đường thay vì chấm tròn. */
  line?: boolean;
}

/** Chú thích dữ liệu luôn đi kèm nhãn chữ và kiểu nét (không phụ thuộc màu đơn lẻ). */
export function Legend({ items }: { items: LegendItem[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
      {items.map((item) => (
        <li key={item.label} className="inline-flex items-center gap-1.5">
          {item.line || item.strokeDasharray ? (
            <svg width="18" height="8" viewBox="0 0 18 8" aria-hidden="true" className="shrink-0">
              <line
                x1="0"
                y1="4"
                x2="18"
                y2="4"
                stroke={item.color}
                strokeWidth="2.5"
                strokeDasharray={item.strokeDasharray}
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: item.color }} />
          )}
          <span className="text-ink">{item.label}</span>
        </li>
      ))}
    </ul>
  );
}
