import React from "react";

export default function RootLoading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-[var(--cz-canvas)]">
      <div className="flex flex-col items-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-[var(--cz-brand-blue)] border-t-transparent" />
        <span className="text-sm font-medium text-[var(--cz-text-muted)]">
          Đang tải nội dung...
        </span>
      </div>
    </div>
  );
}
