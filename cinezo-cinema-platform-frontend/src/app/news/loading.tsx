import React from "react";
import { PageContainer } from "@/components/ui/SectionWindow";

export default function NewsLoading() {
  return (
    <main className="min-h-[calc(100vh-120px)] bg-[var(--cz-canvas)] py-8 sm:py-12">
      <PageContainer>
        <div className="mb-8 h-32 animate-pulse rounded-[8px] bg-[var(--cz-subtle)]" />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-72 animate-pulse rounded-[8px] bg-[var(--cz-subtle)]" />
          ))}
        </div>
      </PageContainer>
    </main>
  );
}
