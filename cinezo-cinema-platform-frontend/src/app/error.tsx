"use client";

import React, { useEffect } from "react";
import Link from "next/link";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    console.error("Unhandled route error:", error);
  }, [error]);

  return (
    <main className="flex min-h-[65vh] items-center justify-center bg-[var(--cz-canvas)] px-4 py-12">
      <div className="w-full max-w-md rounded-[10px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-8 text-center shadow-[var(--cz-shadow-window)]">
        <h1 className="font-heading text-2xl font-bold text-[var(--cz-text)]">
          Đã có lỗi xảy ra
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--cz-text-muted)]">
          Trang tạm thời gặp sự cố khi hiển thị. Bạn có thể thử tải lại hoặc quay về trang chủ.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-[6px] bg-[var(--cz-brand-blue-fill)] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[var(--cz-brand-blue-fill-hover)]"
          >
            Thử lại
          </button>
          <Link
            href="/"
            className="rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-5 py-2.5 text-sm font-bold text-[var(--cz-text)] transition-colors hover:border-[var(--cz-brand-blue)]"
          >
            Về trang chủ
          </Link>
        </div>
      </div>
    </main>
  );
}
