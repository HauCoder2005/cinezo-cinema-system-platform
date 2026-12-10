import React from "react";
import { Mali, Quicksand, Inter, Roboto, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Toaster as SonnerToaster } from "sonner";
import ClientLayoutWrapper from "@/components/layout/ClientLayoutWrapper";
import { QueryProvider } from "@/providers/QueryProvider";
import { AuthProvider } from "@/contexts/AuthContext";
import AppThemeProvider from "@/providers/AppThemeProvider";
import { GlobalRouteGuard } from "@/guards";
import { Metadata } from "next";

const maliHeading = Mali({
  variable: "--next-font-heading",
  display: "swap",
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600", "700"],
});

const quicksandBody = Quicksand({
  variable: "--next-font-body",
  display: "swap",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

const interAdmin = Inter({
  variable: "--next-font-admin-inter",
  display: "swap",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

const robotoAdmin = Roboto({
  variable: "--next-font-admin-roboto",
  display: "swap",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--next-font-mono",
  display: "swap",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Cinezo",
  description:
    "Hệ thống rạp chiếu phim & đặt vé trực tuyến Cinezo — nhanh chóng, hiện đại, ưu đãi mỗi ngày.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/logo/cinezo-icon.svg", type: "image/svg+xml" },
      { url: "/logo/cinezo-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: [
      { url: "/logo/cinezo-icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/logo/cinezo-icon-1024.png", sizes: "1024x1024", type: "image/png" },
    ],
  },
};

const themeInitScript = `(function(){try{var k="cinema_theme_mode";var s=localStorage.getItem(k);var m=(s==="dark"||s==="light")?s:(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");var d=document.documentElement;d.setAttribute("data-theme",m);if(m==="dark"){d.classList.add("dark");}else{d.classList.remove("dark");}}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${maliHeading.variable} ${quicksandBody.variable} ${interAdmin.variable} ${robotoAdmin.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <QueryProvider>
          <AppThemeProvider>
            <AuthProvider>
              <GlobalRouteGuard>
                <ClientLayoutWrapper>{children}</ClientLayoutWrapper>
                <SonnerToaster
                  closeButton
                  position="top-right"
                  visibleToasts={3}
                  mobileOffset={16}
                  toastOptions={{
                    closeButtonAriaLabel: "Đóng thông báo",
                    classNames: {
                      toast: "cz-toast",
                      title: "cz-toast-title",
                      description: "cz-toast-description",
                      closeButton: "cz-toast-close",
                      actionButton: "cz-toast-action",
                    },
                  }}
                />
              </GlobalRouteGuard>
            </AuthProvider>
          </AppThemeProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
