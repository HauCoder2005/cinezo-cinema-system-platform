interface ProgressBarProps {
  value: number;
  max: number;
  label: string;
  /** Chuyển động sọc chỉ bật khi tiến trình đang chạy; tắt khi dừng hoặc người dùng giảm chuyển động. */
  animated?: boolean;
  tone?: "primary" | "warn" | "muted";
  size?: "md" | "sm";
}

const TONE_FILL: Record<NonNullable<ProgressBarProps["tone"]>, string> = {
  primary: "bg-lora",
  warn: "bg-warn-ink",
  muted: "bg-muted",
};

export function ProgressBar({
  value,
  max,
  label,
  animated = false,
  tone = "primary",
  size = "md",
}: ProgressBarProps) {
  const share = max > 0 ? Math.max(0, Math.min(value / max, 1)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      className={`overflow-hidden rounded-full bg-soft ${size === "md" ? "h-3" : "h-1.5"}`}
    >
      <div
        className={`h-full rounded-full ${TONE_FILL[tone]} ${animated ? "stripes" : ""}`}
        style={{ width: `${share * 100}%` }}
      />
    </div>
  );
}
