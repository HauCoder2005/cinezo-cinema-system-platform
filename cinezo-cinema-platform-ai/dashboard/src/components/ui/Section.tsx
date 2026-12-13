import type { ReactNode } from "react";

interface SectionProps {
  title: string;
  subtitle?: string;
  aside?: ReactNode;
  children: ReactNode;
}

/** Một phần nội dung theo trục dọc: đường phân tách mảnh phía trên, tiêu đề rõ và phần nội dung. */
export function Section({ title, subtitle, aside, children }: SectionProps) {
  return (
    <section className="border-t border-line pt-6">
      <header className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1.5">
        <div>
          <h2 className="text-[17px] font-semibold tracking-tight">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
        </div>
        {aside && <div className="text-xs text-muted">{aside}</div>}
      </header>
      {children}
    </section>
  );
}
