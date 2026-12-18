import { Check, Copy } from "lucide-react";
import { useState } from "react";

/** Khối lệnh có nút sao chép kèm phản hồi bằng chữ và biểu tượng. */
export function CopyCommand({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      try {
        const field = document.createElement("textarea");
        field.value = command;
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.appendChild(field);
        field.select();
        document.execCommand("copy");
        field.remove();
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      } catch {
        setCopied(false);
      }
    }
  };

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-line bg-soft p-3 sm:flex-row sm:items-start">
      <pre className="min-w-0 flex-1 overflow-x-auto font-mono text-[12.5px] leading-relaxed whitespace-pre text-ink">
        {command}
      </pre>
      <button
        type="button"
        onClick={copy}
        className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-md border border-line bg-panel px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-lora hover:text-lora"
      >
        {copied ? (
          <>
            <Check className="size-3.5 text-ok-ink" aria-hidden="true" />
            <span>Đã chép</span>
          </>
        ) : (
          <>
            <Copy className="size-3.5 text-muted" aria-hidden="true" />
            <span>Chép lệnh</span>
          </>
        )}
      </button>
    </div>
  );
}
