import type { ReactNode } from "react";

interface HeaderProps {
  brand: ReactNode;
  title: string;
  controls?: ReactNode;
  meta?: ReactNode;
  extra?: ReactNode;
}

/** Thanh đầu trang tối giản: nhãn hiệu, tiêu đề, cụm điều khiển và thanh thông tin phụ (nếu có). */
export function Header({ brand, title, controls, meta, extra }: HeaderProps) {
  return (
    <header className="space-y-3 pb-2">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="mb-0.5">{brand}</div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
        </div>
        {(controls || meta) && (
          <div className="flex flex-col items-start gap-1.5 sm:items-end">
            {controls}
            {meta && <div className="text-xs text-muted">{meta}</div>}
          </div>
        )}
      </div>
      {extra}
    </header>
  );
}
