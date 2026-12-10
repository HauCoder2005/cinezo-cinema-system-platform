import React, { Suspense } from "react";
import Login from "@/features/auth/Login";

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--cz-canvas)]" />}>
      <Login />
    </Suspense>
  );
}
