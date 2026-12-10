import React from "react";
import AdminMuiThemeProvider from "@/providers/AdminMuiThemeProvider";

export default function MyTicketsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminMuiThemeProvider>{children}</AdminMuiThemeProvider>;
}
