"use client";

import React, { memo } from "react";
import { IconChevronLeft, IconChevronRight } from "@/components/icons/CinezoIcons";

export interface ClientPaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  ariaLabel?: string;
  className?: string;
}

function ClientPaginationInner({
  page,
  totalPages,
  onPageChange,
  ariaLabel = "Phân trang",
  className = "mt-12",
}: ClientPaginationProps) {
  if (totalPages <= 1) return null;

  const safePage = Math.min(Math.max(1, page), totalPages);

  return (
    <nav
      aria-label={ariaLabel}
      className={`flex flex-wrap items-center justify-center gap-2 ${className}`.trim()}
    >
      <button
        type="button"
        disabled={safePage <= 1}
        onClick={() => onPageChange(Math.max(1, safePage - 1))}
        className="inline-flex h-10 items-center gap-1 rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-3.5 text-sm font-bold text-[var(--cz-text)] transition-colors hover:border-[var(--cz-brand-blue)] disabled:cursor-not-allowed disabled:opacity-45"
      >
        <IconChevronLeft size={16} />
        Trước
      </button>

      {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
        <button
          key={p}
          type="button"
          aria-current={p === safePage ? "page" : undefined}
          onClick={() => onPageChange(p)}
          className={`inline-flex h-10 w-10 items-center justify-center rounded-[6px] border text-sm font-bold transition-colors ${
            p === safePage
              ? "border-[var(--cz-brand-blue-fill)] bg-[var(--cz-brand-blue-fill)] text-white"
              : "border-[var(--cz-border-strong)] bg-[var(--cz-window)] text-[var(--cz-text)] hover:border-[var(--cz-brand-blue)]"
          }`}
        >
          {p}
        </button>
      ))}

      <button
        type="button"
        disabled={safePage >= totalPages}
        onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
        className="inline-flex h-10 items-center gap-1 rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-3.5 text-sm font-bold text-[var(--cz-text)] transition-colors hover:border-[var(--cz-brand-blue)] disabled:cursor-not-allowed disabled:opacity-45"
      >
        Sau
        <IconChevronRight size={16} />
      </button>
    </nav>
  );
}

const ClientPagination = memo(ClientPaginationInner);
export default ClientPagination;
