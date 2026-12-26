"use client";

import React, { useEffect } from "react";
import { IconClose } from "@/components/icons/CinezoIcons";

export interface TrailerLightboxModalProps {
  open: boolean;
  title: string;
  embedUrl: string | null;
  onClose: () => void;
}

/**
 * Shared YouTube / Video trailer lightbox modal used across HeroCarousel & MovieDetail.
 * Uses a lightweight opaque scrim (no full-screen backdrop-blur) for 60fps rendering.
 */
export default function TrailerLightboxModal({
  open,
  title,
  embedUrl,
  onClose,
}: TrailerLightboxModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || !embedUrl) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Trailer ${title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 sm:p-8"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl overflow-hidden rounded-[16px] bg-black shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between bg-zinc-950 px-5 py-3.5 text-white">
          <p className="truncate font-heading text-sm font-bold sm:text-base">
            Trailer — {title}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng trailer"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white/85 transition-colors hover:bg-white/20 hover:text-white"
          >
            <IconClose size={16} />
          </button>
        </div>
        <div className="aspect-video w-full bg-black">
          <iframe
            src={embedUrl}
            title={`Trailer ${title}`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full border-0"
          />
        </div>
      </div>
    </div>
  );
}
