import React from "react";
import StoreProvider from "@/providers/StoreProvider";
import AdminMuiThemeProvider from "@/providers/AdminMuiThemeProvider";

export default function BookingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <StoreProvider>
      <AdminMuiThemeProvider>{children}</AdminMuiThemeProvider>
    </StoreProvider>
  );
}
