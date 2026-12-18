/* eslint-disable @next/next/no-img-element */
"use client";

interface ZobotAvatarProps {
  mood: "idle" | "think" | "happy";
  size: number;
  className?: string;
  decorative?: boolean;
}

export default function ZobotAvatar({
  mood,
  size,
  className = "",
  decorative = true,
}: ZobotAvatarProps) {
  const width = Math.round((size * 512) / 478);

  return (
    <img
      src={`/brand/zobot-${mood}.svg`}
      alt={decorative ? "" : "Zobot, trợ lý Cinezo"}
      aria-hidden={decorative ? "true" : undefined}
      width={width}
      height={size}
      className={`shrink-0 object-contain select-none ${className}`.trim()}
    />
  );
}
