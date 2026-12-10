import React from "react";
import { PageContainer } from "@/components/ui/SectionWindow";

export default function MoviesLoading() {
  return (
    <main className="min-h-[calc(100vh-120px)] bg-[var(--cz-canvas)] py-8 sm:py-10">
      <PageContainer>
        <div className="mx-auto h-10 w-80 animate-pulse rounded-[6px] bg-[var(--cz-subtle)]" />
        <div className="mt-6 flex justify-between gap-4">
          <div className="h-10 w-44 animate-pulse rounded-[6px] bg-[var(--cz-subtle)]" />
          <div className="h-10 w-72 animate-pulse rounded-[6px] bg-[var(--cz-subtle)]" />
        </div>
        <div className="mt-7 grid grid-cols-2 gap-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-7">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="space-y-3">
              <div className="aspect-[2/3] animate-pulse rounded-[14px] bg-[var(--cz-subtle)]" />
              <div className="h-5 w-4/5 animate-pulse rounded bg-[var(--cz-subtle)]" />
              <div className="h-4 w-3/5 animate-pulse rounded bg-[var(--cz-subtle)]" />
            </div>
          ))}
        </div>
      </PageContainer>
    </main>
  );
}
