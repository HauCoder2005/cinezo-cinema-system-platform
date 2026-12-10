/* eslint-disable @next/next/no-img-element */
"use client";

import React from "react";

interface CinezoLogoProps {
  /**
   * "full" renders the crisp vector horizontal wordmark logo (CSS light/dark aware).
   * "icon" renders the crisp vector square icon mark.
   */
  variant?: "full" | "icon";
  /**
   * Override theme detection (e.g. when placed on an always-dark banner).
   */
  forceTone?: "light" | "dark";
  /**
   * Fixed pixel height (omit when using responsive Tailwind height classes in className).
   */
  height?: number;
  className?: string;
}

export default function CinezoLogo({
  variant = "full",
  forceTone,
  height,
  className = "",
}: CinezoLogoProps) {
  const hasHeightClass = /\bh-\S+/.test(className);
  const fallbackHeightClass = !height && !hasHeightClass ? "h-10 w-auto" : "";

  if (variant === "icon") {
    return (
      <img
        src="/logo/cinezo-icon.svg"
        alt="Cinezo"
        style={height ? { height, width: height } : undefined}
        className={`shrink-0 object-contain select-none ${
          !height && !hasHeightClass ? "h-10 w-10" : ""
        } ${className}`.trim()}
      />
    );
  }

  if (forceTone) {
    const src =
      forceTone === "dark"
        ? "/logo/cinezo-logo-dark-bg.svg"
        : "/logo/cinezo-logo-light-bg.svg";

    return (
      <img
        src={src}
        alt="Cinezo Cinema"
        style={height ? { height, width: "auto" } : undefined}
        className={`shrink-0 object-contain select-none ${fallbackHeightClass} ${className}`.trim()}
      />
    );
  }

  // CSS-driven theme switch prevents SSR/client hydration mismatch and avoids logo flash
  return (
    <>
      <img
        src="/logo/cinezo-logo-light-bg.svg"
        alt="Cinezo Cinema"
        style={height ? { height, width: "auto" } : undefined}
        className={`cz-show-light shrink-0 object-contain select-none ${fallbackHeightClass} ${className}`.trim()}
      />
      <img
        src="/logo/cinezo-logo-dark-bg.svg"
        alt="Cinezo Cinema"
        style={height ? { height, width: "auto" } : undefined}
        className={`cz-show-dark shrink-0 object-contain select-none ${fallbackHeightClass} ${className}`.trim()}
      />
    </>
  );
}
