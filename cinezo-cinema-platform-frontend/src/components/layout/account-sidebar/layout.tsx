import type { ReactNode } from "react";

export default function AccountLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <main className="min-h-[calc(100vh-124px)] bg-[var(--cz-canvas)] py-8 text-[var(--cz-text)] sm:py-10">
      <div className="mx-auto flex w-full max-w-[1220px] flex-col gap-6 px-4 sm:px-6 lg:flex-row lg:px-8">
        {children}
      </div>
    </main>
  );
}
