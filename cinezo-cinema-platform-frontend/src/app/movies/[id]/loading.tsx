import React from "react";
import { PageContainer } from "@/components/ui/SectionWindow";

export default function MovieDetailLoading() {
  return (
    <main className="min-h-[calc(100vh-120px)] bg-[var(--cz-canvas)] py-6 sm:py-8">
      <PageContainer className="space-y-6">
        <div className="h-5 w-32 animate-pulse rounded bg-[var(--cz-subtle)]" />

        <div className="overflow-hidden rounded-[var(--cz-radius-window)] border border-[var(--cz-border)] bg-[var(--cz-window)]">
          <div className="h-[200px] w-full animate-pulse bg-[var(--cz-subtle)] sm:h-[270px] lg:h-[330px]" />
          <div className="flex flex-col gap-5 px-5 pb-6 sm:flex-row sm:items-end sm:px-7 sm:pb-7">
            <div className="-mt-20 h-[198px] w-[132px] shrink-0 animate-pulse rounded-[12px] border-4 border-[var(--cz-window)] bg-[var(--cz-elevated)] sm:-mt-24 sm:h-[237px] sm:w-[158px] lg:-mt-28 lg:h-[267px] lg:w-[178px]" />
            <div className="flex-1 space-y-3 pt-2">
              <div className="h-5 w-52 animate-pulse rounded bg-[var(--cz-subtle)]" />
              <div className="h-8 w-2/3 animate-pulse rounded bg-[var(--cz-subtle)]" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-[var(--cz-subtle)]" />
            </div>
            <div className="h-10 w-40 animate-pulse rounded-[var(--cz-radius-control)] bg-[var(--cz-subtle)]" />
          </div>
        </div>

        <div className="h-[200px] w-full animate-pulse rounded-[var(--cz-radius-window)] border border-[var(--cz-border)] bg-[var(--cz-window)]" />
      </PageContainer>
    </main>
  );
}
