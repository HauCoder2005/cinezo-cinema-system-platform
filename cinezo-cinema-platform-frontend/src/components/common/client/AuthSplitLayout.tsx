"use client";
/* eslint-disable @next/next/no-img-element */

import React from "react";
import Link from "next/link";
import CinezoLogo from "@/components/common/CinezoLogo";

export interface AuthShowcaseItem {
  icon: React.ReactNode;
  iconClassName?: string;
  text: string;
}

export interface AuthShowcaseConfig {
  badge?: string;
  imageSrc?: string;
  imageAlt?: string;
  overlayClassName?: string;
  backgroundClassName?: string;
  topIcon?: React.ReactNode;
  heading: string;
  description?: string;
  items?: AuthShowcaseItem[];
}

export interface AuthSplitLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  showcase: AuthShowcaseConfig;
  tabs?: {
    active: "login" | "register";
    loginHref: string;
    registerHref: string;
  };
  maxWidthClass?: string;
  minHeightClass?: string;
  formColClass?: string;
  showcaseColClass?: string;
}

export default function AuthSplitLayout({
  title,
  subtitle,
  children,
  showcase,
  tabs,
  maxWidthClass = "md:max-w-[600px] lg:max-w-[1160px]",
  minHeightClass = "lg:min-h-[640px]",
  formColClass = "lg:col-span-6 lg:p-14",
  showcaseColClass = "lg:col-span-6 lg:p-12",
}: AuthSplitLayoutProps) {
  return (
    <main className="flex min-h-[calc(100vh-124px)] items-center justify-center bg-[var(--cz-canvas)] px-4 py-6 sm:px-5 sm:py-8 md:px-6 md:py-10 lg:px-10 lg:py-14">
      <div
        className={`w-full ${maxWidthClass} overflow-hidden rounded-[8px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] shadow-[var(--cz-shadow-popover)]`}
      >
        <div className={`grid ${minHeightClass} grid-cols-1 lg:grid-cols-12`}>
          <div className={`flex min-w-0 flex-col justify-center p-4 sm:p-5 md:p-10 ${formColClass}`}>
            <div className={tabs ? "mb-5 sm:mb-6" : "mb-5"}>
              <Link href="/" className="inline-flex items-center no-underline">
                <CinezoLogo className="h-10 w-auto sm:h-12" />
              </Link>
            </div>

            {tabs && (
              <div className="mb-6 flex border-b border-[var(--cz-border)] sm:mb-7">
                <Link
                  href={tabs.loginHref}
                  className={`relative flex min-h-[44px] flex-1 items-center justify-center px-2 py-2.5 text-center font-heading text-[15px] font-bold uppercase tracking-wider transition-colors sm:min-h-[48px] sm:text-lg ${
                    tabs.active === "login"
                      ? "text-[var(--cz-brand-blue)]"
                      : "text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
                  }`}
                >
                  Đăng nhập
                  {tabs.active === "login" && (
                    <span className="absolute inset-x-0 -bottom-[1px] h-[3.5px] rounded-t-[2px] bg-[var(--cz-brand-blue)]" />
                  )}
                </Link>
                <Link
                  href={tabs.registerHref}
                  className={`relative flex min-h-[44px] flex-1 items-center justify-center px-2 py-2.5 text-center font-heading text-[15px] font-bold uppercase tracking-wider transition-colors sm:min-h-[48px] sm:text-lg ${
                    tabs.active === "register"
                      ? "text-[var(--cz-brand-blue)]"
                      : "text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
                  }`}
                >
                  Đăng ký
                  {tabs.active === "register" && (
                    <span className="absolute inset-x-0 -bottom-[1px] h-[3.5px] rounded-t-[2px] bg-[var(--cz-brand-blue)]" />
                  )}
                </Link>
              </div>
            )}

            <div className="mb-5 sm:mb-6">
              <h1 className="font-heading text-2xl font-bold leading-tight text-[var(--cz-text)] sm:text-3xl lg:text-[34px]">
                {title}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--cz-text-muted)] sm:text-base">
                {subtitle}
              </p>
            </div>

            {children}
          </div>

          <div
            className={`relative hidden flex-col justify-between overflow-hidden text-white lg:flex ${
              showcase.backgroundClassName ?? "bg-[#0E1726]"
            } ${showcaseColClass}`}
          >
            {showcase.imageSrc && (
              <>
                <img
                  src={showcase.imageSrc}
                  alt={showcase.imageAlt || "Cinezo Cinema"}
                  className="absolute inset-0 h-full w-full object-cover opacity-30"
                />
                <div
                  className={`absolute inset-0 ${
                    showcase.overlayClassName ??
                    "bg-gradient-to-t from-[#080D18] via-[#0E1726]/80 to-[#03599D]/45"
                  }`}
                />
              </>
            )}

            <div className="relative z-10">
              <CinezoLogo forceTone="dark" className="h-11 w-auto" />
              {showcase.badge && (
                <span className="mt-5 inline-block rounded-[4px] bg-white/15 px-3.5 py-1.5 text-xs font-bold uppercase tracking-widest text-[#FFB43B]">
                  {showcase.badge}
                </span>
              )}
            </div>

            <div className="relative z-10 space-y-5">
              {showcase.topIcon}
              <h2 className="font-heading text-2xl font-bold leading-snug xl:text-3xl">
                {showcase.heading}
              </h2>
              {showcase.description && (
                <p className="text-sm leading-relaxed text-slate-200">
                  {showcase.description}
                </p>
              )}
              {showcase.items && showcase.items.length > 0 && (
                <ul className="space-y-4 text-sm text-slate-200 sm:text-[15px]">
                  {showcase.items.map((item, idx) => (
                    <li key={idx} className="flex items-center gap-3.5">
                      <span
                        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-white/10 ${
                          item.iconClassName ?? "text-[#FFB43B]"
                        }`}
                      >
                        {item.icon}
                      </span>
                      <span>{item.text}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
