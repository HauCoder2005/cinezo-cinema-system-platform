import type { ReactNode } from "react";

type TagTone = "neutral" | "warn" | "danger" | "ok" | "accent";

const TONE_CLASSES: Record<TagTone, string> = {
  neutral: "border-line bg-soft text-ink",
  warn: "border-warn-border bg-warn-bg text-warn-ink",
  danger: "border-danger-border bg-danger-bg text-danger-ink",
  ok: "border-ok-border bg-ok-bg text-ok-ink",
  accent: "border-lora/30 bg-lora/10 text-lora",
};

export function Tag({
  children,
  tone = "neutral",
  title,
}: {
  children: ReactNode;
  tone?: TagTone;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4 whitespace-nowrap ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
}
