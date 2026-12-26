"use client";

import React from "react";
import AccountSidebar from "@/components/layout/account-sidebar/AccountSidebar";
import { PageContainer } from "@/components/ui/SectionWindow";

export interface AccountPageShellProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export default function AccountPageShell({
  title,
  subtitle,
  children,
}: AccountPageShellProps) {
  return (
    <main className="min-h-[calc(100vh-124px)] bg-[var(--cz-canvas)] py-8 text-[var(--cz-text)] sm:py-10">
      <PageContainer>
        <div className="mb-6">
          <h1 className="font-heading text-2xl font-bold text-[var(--cz-text)] sm:text-3xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1 text-sm text-[var(--cz-text-muted)]">{subtitle}</p>
          )}
        </div>

        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <AccountSidebar />
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      </PageContainer>
    </main>
  );
}
