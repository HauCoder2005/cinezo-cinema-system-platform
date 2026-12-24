"use client";

import React, { Suspense } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import Header from "./client/Header";
import Footer from "./client/Footer";
import { getRouteConfig } from "@/config";
import { useAuth } from "@/contexts/AuthContext";

const AssistantChat = dynamic(() => import("@/features/assistant/AssistantChat"), {
  ssr: false,
});

interface ClientLayoutWrapperProps {
  children: React.ReactNode;
}

const PageFallback = (
  <div className="flex min-h-[60vh] items-center justify-center bg-[var(--cz-canvas)]">
    <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-[var(--cz-accent)] border-t-transparent" />
  </div>
);

export default function ClientLayoutWrapper({
  children,
}: ClientLayoutWrapperProps) {
  const pathname = usePathname();
  const { user, isAuthenticated, isClient } = useAuth();
  const routeConfig = pathname ? getRouteConfig(pathname) : null;
  const isAdminRoute =
    routeConfig?.guard === "admin" ||
    routeConfig?.guard === "admin-only" ||
    pathname?.startsWith("/admin");

  if (isAdminRoute) {
    return (
      <div className="min-h-screen bg-[var(--cz-canvas)] text-[var(--cz-text)]">
        <Suspense fallback={PageFallback}>{children}</Suspense>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--cz-canvas)] text-[var(--cz-text)]">
      <Header />
      <div className="min-h-[calc(100vh-84px)]">
        <Suspense fallback={PageFallback}>{children}</Suspense>
      </div>
      <Footer />
      {(!isAuthenticated || isClient) && (
        <AssistantChat
          key={user?.id || user?.email || "guest"}
          isGuest={!isAuthenticated}
        />
      )}
    </div>
  );
}
