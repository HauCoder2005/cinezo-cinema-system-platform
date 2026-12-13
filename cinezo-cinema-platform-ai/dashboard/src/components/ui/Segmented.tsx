export interface SegmentOption {
  value: string;
  label: string;
  sublabel?: string;
  status?: "live" | "warn" | "pending";
}

interface SegmentedProps {
  label: string;
  options: SegmentOption[];
  value: string;
  onChange: (value: string) => void;
}

const STATUS_DOT: Record<NonNullable<SegmentOption["status"]>, { className: string; title: string }> = {
  live: { className: "bg-lora", title: "Đang chạy" },
  warn: { className: "bg-warn-ink", title: "Cảnh báo" },
  pending: { className: "bg-base", title: "Chờ bước tiếp theo" },
};

/** Nút chọn một giá trị dạng thanh liền; cuộn ngang gọn trên màn hình nhỏ. */
export function Segmented({ label, options, value, onChange }: SegmentedProps) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex max-w-full overflow-x-auto rounded-lg border border-line bg-soft p-0.5"
    >
      {options.map((option) => {
        const checked = option.value === value;
        const dot = option.status ? STATUS_DOT[option.status] : null;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onChange(option.value)}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold sm:text-sm ${
              checked
                ? "bg-panel text-ink shadow-xs ring-1 ring-line/60"
                : "text-muted hover:text-ink"
            }`}
          >
            {dot && (
              <span
                aria-hidden="true"
                title={dot.title}
                className={`size-1.5 shrink-0 rounded-full ${dot.className}`}
              />
            )}
            <span>{option.label}</span>
            {option.sublabel && <span className="font-normal text-muted">{option.sublabel}</span>}
          </button>
        );
      })}
    </div>
  );
}
