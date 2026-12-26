"use client";

import React, { memo } from "react";
import type { MovieStatusTab } from "@/constants/movie";

export interface MovieStatusTabsProps {
  activeTab: MovieStatusTab;
  onTabChange: (tab: MovieStatusTab) => void;
  nowShowingCount: number;
  comingSoonCount: number;
  order?: "showing-first" | "coming-first";
  ariaLabel?: string;
  size?: "md" | "lg";
}

function MovieStatusTabsInner({
  activeTab,
  onTabChange,
  nowShowingCount,
  comingSoonCount,
  order = "showing-first",
  ariaLabel = "Trạng thái phim",
  size = "lg",
}: MovieStatusTabsProps) {
  const tabs: Array<{ key: MovieStatusTab; label: string; count: number }> =
    order === "coming-first"
      ? [
          { key: "COMING_SOON", label: "Phim sắp chiếu", count: comingSoonCount },
          { key: "NOW_SHOWING", label: "Phim đang chiếu", count: nowShowingCount },
        ]
      : [
          { key: "NOW_SHOWING", label: "Phim đang chiếu", count: nowShowingCount },
          { key: "COMING_SOON", label: "Phim sắp chiếu", count: comingSoonCount },
        ];

  const textClass =
    size === "md"
      ? "pb-3.5 text-xl sm:text-2xl lg:text-[28px]"
      : "pb-4 text-xl sm:text-2xl lg:text-[30px]";

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex flex-wrap items-center justify-center gap-6 border-b border-[var(--cz-border)] sm:gap-14"
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onTabChange(tab.key)}
            className={`relative font-heading font-bold uppercase tracking-wide transition-colors ${textClass} ${
              isActive
                ? "text-[var(--cz-brand-blue)]"
                : "text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
            }`}
          >
            {tab.label}
            <span className="ml-2 text-sm font-bold opacity-75 sm:text-base">
              ({tab.count})
            </span>
            {isActive && (
              <span className="absolute inset-x-0 -bottom-[1px] h-[4px] rounded-t-[2px] bg-[var(--cz-brand-blue)]" />
            )}
          </button>
        );
      })}
    </div>
  );
}

const MovieStatusTabs = memo(MovieStatusTabsInner);
export default MovieStatusTabs;
