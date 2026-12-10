import React from "react";
import AdminMuiThemeProvider from "@/providers/AdminMuiThemeProvider";

export default function NotAuthorizedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminMuiThemeProvider>{children}</AdminMuiThemeProvider>;
}
