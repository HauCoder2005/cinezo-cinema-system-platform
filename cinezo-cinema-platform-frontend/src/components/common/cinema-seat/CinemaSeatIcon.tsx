"use client";

import React, { memo } from "react";
import {
  getSeatPalette,
  type CinemaSeatState,
  type CinemaSeatVariant,
} from "./types";

export interface CinemaSeatIconProps {
  variant?: CinemaSeatVariant;
  state?: CinemaSeatState;
  label?: string;
  width: number;
  height: number;
}

function CinemaSeatIconInner({
  variant = "standard",
  state = "available",
  label,
  width,
  height,
}: CinemaSeatIconProps) {
  const palette = getSeatPalette(variant, state);
  const isCouple = variant === "couple";
  const isSold = state === "sold";
  const isHeld = state === "held";
  const isUnavailable = isSold || isHeld;
  const dashArray = palette.dashed ? "3 2.2" : undefined;
  const opacity = isSold ? 0.85 : isHeld ? 0.92 : 1;

  if (isCouple) {
    return (
      <svg
        width={width}
        height={height}
        viewBox="0 0 72 40"
        fill="none"
        aria-hidden="true"
        style={{ display: "block", opacity }}
      >
        <path
          d="M8.5 23.5V10.5C8.5 6.4 11.8 3.5 16 3.5H30.5C33.3 3.5 35.1 4.7 36 6.4C36.9 4.7 38.7 3.5 41.5 3.5H56C60.2 3.5 63.5 6.4 63.5 10.5V23.5"
          fill={palette.backFill}
          stroke={palette.stroke}
          strokeWidth="1.75"
          strokeDasharray={dashArray}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M5.5 18.5C3.6 18.5 2.5 19.8 2.5 21.8V30.5C2.5 33.5 4.8 36 8 36H64C67.2 36 69.5 33.5 69.5 30.5V21.8C69.5 19.8 68.4 18.5 66.5 18.5C64.8 18.5 63.5 19.8 63.5 21.6V26.2H8.5V21.6C8.5 19.8 7.2 18.5 5.5 18.5Z"
          fill={palette.seatFill}
          stroke={palette.stroke}
          strokeWidth="1.75"
          strokeDasharray={dashArray}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line
          x1="36"
          y1="26.5"
          x2="36"
          y2="35.5"
          stroke={palette.stroke}
          strokeWidth="1.25"
          strokeOpacity="0.45"
        />
        {isSold ? (
          <path
            d="M31 11.2L41 21.2M41 11.2L31 21.2"
            stroke={palette.textColor}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        ) : isHeld ? (
          <g
            stroke={palette.textColor}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="36" cy="16.2" r="5" fill="none" />
            <path d="M36 13.7V16.4L37.8 17.4" />
          </g>
        ) : (
          label && (
            <text
              x="36"
              y="19.5"
              textAnchor="middle"
              fill={palette.textColor}
              fontSize="11"
              fontWeight="800"
              fontFamily="var(--font-mono), ui-monospace, monospace"
            >
              {label}
            </text>
          )
        )}
      </svg>
    );
  }

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 44 40"
      fill="none"
      aria-hidden="true"
      style={{ display: "block", opacity }}
    >
      <path
        d="M8 23.5V10.5C8 6.4 11.2 3.5 15.2 3.5H28.8C32.8 3.5 36 6.4 36 10.5V23.5"
        fill={palette.backFill}
        stroke={palette.stroke}
        strokeWidth="1.75"
        strokeDasharray={dashArray}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {palette.accentBar && !isUnavailable && (
        <line
          x1="15.5"
          y1="7"
          x2="28.5"
          y2="7"
          stroke={palette.accentBar}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}
      <path
        d="M5.2 18.5C3.5 18.5 2.5 19.8 2.5 21.8V30.5C2.5 33.5 4.8 36 8 36H36C39.2 36 41.5 33.5 41.5 30.5V21.8C41.5 19.8 40.5 18.5 38.8 18.5C37.2 18.5 36 19.8 36 21.6V26.2H8V21.6C8 19.8 6.8 18.5 5.2 18.5Z"
        fill={palette.seatFill}
        stroke={palette.stroke}
        strokeWidth="1.75"
        strokeDasharray={dashArray}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {isSold ? (
        <path
          d="M17.2 11.4L26.8 21M26.8 11.4L17.2 21"
          stroke={palette.textColor}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      ) : isHeld ? (
        <g
          stroke={palette.textColor}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="22" cy="16.2" r="4.8" fill="none" />
          <path d="M22 13.8V16.4L23.7 17.3" />
        </g>
      ) : (
        label && (
          <text
            x="22"
            y="19.6"
            textAnchor="middle"
            fill={palette.textColor}
            fontSize={label.length > 3 ? "9.5" : "10.8"}
            fontWeight="800"
            fontFamily="var(--font-mono), ui-monospace, monospace"
          >
            {label}
          </text>
        )
      )}
    </svg>
  );
}

export const CinemaSeatIcon = memo(CinemaSeatIconInner);
