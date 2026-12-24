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
  const sourceKey = `${src ?? ""}||${fallback}`;
  const [attemptState, setAttemptState] = useState<{ key: string; attempt: number }>({
    key: sourceKey,
    attempt: 0,
  });
  const attempt = attemptState.key === sourceKey ? attemptState.attempt : 0;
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
        setAttemptState((prev) => {
          const currentAttempt = prev.key === sourceKey ? prev.attempt : 0;
          const nextAttempt =
            currentAttempt + 1 < candidates.length ? currentAttempt + 1 : currentAttempt;
          return { key: sourceKey, attempt: nextAttempt };
        });
      }}
      className={className}
    />
  );
}

const ResilientImage = memo(ResilientImageInner);
export default ResilientImage;
