import React from "react";
import "@fontsource-variable/inter";
import "@fontsource-variable/roboto";
import AdminLayout from "@/components/layout/admin/AdminLayout";
import AdminMuiThemeProvider from "@/providers/AdminMuiThemeProvider";

export default function AdminLayoutWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminMuiThemeProvider>
      <div className="cz-dashboard-font">
        <AdminLayout>{children}</AdminLayout>
      </div>
    </AdminMuiThemeProvider>
  );
}
