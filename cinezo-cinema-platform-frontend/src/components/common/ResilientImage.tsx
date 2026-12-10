/* eslint-disable @next/next/no-img-element */
"use client";

import React, { memo, useMemo, useState } from "react";
import { getMediaCandidates } from "@/utils/media";

interface ResilientImageProps {
  src?: string | null;
  alt: string;
  fallback?: string;
  className?: string;
  loading?: "lazy" | "eager";
  fetchPriority?: "high" | "low" | "auto";
  ariaHidden?: boolean;
}

function ResilientImageInner({
  src,
  alt,
  fallback = "/poster/poster.jpg",
  className = "",
  loading = "lazy",
  fetchPriority,
  ariaHidden,
}: ResilientImageProps) {
  const candidates = useMemo(() => getMediaCandidates(src, fallback), [src, fallback]);
  const [attempt, setAttempt] = useState(0);
  const currentSrc = candidates[Math.min(attempt, candidates.length - 1)];

  return (
    <img
      src={currentSrc}
      alt={alt}
      loading={loading}
      fetchPriority={fetchPriority}
      decoding="async"
      aria-hidden={ariaHidden}
      onError={() => {
        setAttempt((prev) => (prev + 1 < candidates.length ? prev + 1 : prev));
      }}
      className={className}
    />
  );
}

const ResilientImage = memo(ResilientImageInner);
export default ResilientImage;
