"use client";

import React, { memo } from "react";
import styles from "./PopoMascot.module.css";

export type PopoMascotState = "idle" | "happy" | "think" | "sorry";

export interface PopoMascotProps {
  state: PopoMascotState;
  size?: number;
  className?: string;
  decorative?: boolean;
  ariaLabel?: string;
}

function PopoMascotInner({
  state,
  size = 44,
  className = "",
  decorative = false,
  ariaLabel = "Trợ lý Popo",
}: PopoMascotProps) {
  return (
    <svg
      className={`${styles.mascot} st-${state} ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 200 200"
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : ariaLabel}
      aria-hidden={decorative ? "true" : undefined}
    >
      <ellipse
        className="shadow"
        cx="100"
        cy="190"
        rx="44"
        ry="7"
        fill="#000"
        opacity=".28"
      />
      <g className="panda">
        <g className="body">
          <ellipse
            cx="80"
            cy="184"
            rx="17"
            ry="10"
            fill="#3F3549"
            stroke="#2A1B24"
            strokeWidth="4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <ellipse
            cx="120"
            cy="184"
            rx="17"
            ry="10"
            fill="#3F3549"
            stroke="#2A1B24"
            strokeWidth="4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <ellipse
            cx="100"
            cy="152"
            rx="45"
            ry="36"
            fill="#FFFFFF"
            stroke="#2A1B24"
            strokeWidth="4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <ellipse
            cx="62"
            cy="150"
            rx="13"
            ry="21"
            fill="#3F3549"
            stroke="#2A1B24"
            strokeWidth="4"
            strokeLinejoin="round"
            strokeLinecap="round"
            transform="rotate(22 62 150)"
          />
          <g className="badge">
            <circle
              cx="100"
              cy="160"
              r="11"
              fill="#FF4D5E"
              stroke="#2A1B24"
              strokeWidth="4"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <path
              d="M95 155 H105 L95 165 H105"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="3"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </g>
        </g>
        <g className="arm">
          <ellipse
            cx="140"
            cy="146"
            rx="13"
            ry="21"
            fill="#3F3549"
            stroke="#2A1B24"
            strokeWidth="4"
            strokeLinejoin="round"
            strokeLinecap="round"
            transform="rotate(-22 140 146)"
          />
        </g>
        <g className="head">
          <path
            d="M40 96 Q100 14 160 96"
            fill="none"
            stroke="#2A1B24"
            strokeWidth="13"
            strokeLinecap="round"
          />
          <path
            d="M40 96 Q100 14 160 96"
            fill="none"
            stroke="#FF4D5E"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <circle
            cx="52"
            cy="50"
            r="19"
            fill="#3F3549"
            stroke="#2A1B24"
            strokeWidth="4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <circle
            cx="148"
            cy="50"
            r="19"
            fill="#3F3549"
            stroke="#2A1B24"
            strokeWidth="4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <circle cx="52" cy="50" r="8" fill="#4A3F50" />
          <circle cx="148" cy="50" r="8" fill="#4A3F50" />
          <ellipse
            cx="100"
            cy="92"
            rx="62"
            ry="53"
            fill="#FFFFFF"
            stroke="#2A1B24"
            strokeWidth="4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <ellipse
            cx="75"
            cy="96"
            rx="17"
            ry="21"
            fill="#3F3549"
            transform="rotate(-28 75 96)"
          />
          <ellipse
            cx="125"
            cy="96"
            rx="17"
            ry="21"
            fill="#3F3549"
            transform="rotate(28 125 96)"
          />
          <g className="eyes eyes-open">
            <g className="blink">
              <circle cx="77" cy="95" r="8.5" fill="#FFFFFF" />
              <circle cx="78" cy="96" r="5.2" fill="#2A1B24" />
              <circle cx="80" cy="93" r="2" fill="#FFFFFF" />
              <circle cx="123" cy="95" r="8.5" fill="#FFFFFF" />
              <circle cx="124" cy="96" r="5.2" fill="#2A1B24" />
              <circle cx="126" cy="93" r="2" fill="#FFFFFF" />
            </g>
          </g>
          <g className="eyes eyes-happy">
            <path
              d="M69 98 Q77 87 85 98"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <path
              d="M115 98 Q123 87 131 98"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          </g>
          <g className="eyes eyes-sad">
            <circle cx="77" cy="98" r="7" fill="#FFFFFF" />
            <circle cx="77" cy="100" r="4.5" fill="#2A1B24" />
            <circle cx="79" cy="97.5" r="1.6" fill="#FFFFFF" />
            <circle cx="123" cy="98" r="7" fill="#FFFFFF" />
            <circle cx="123" cy="100" r="4.5" fill="#2A1B24" />
            <circle cx="125" cy="97.5" r="1.6" fill="#FFFFFF" />
          </g>
          <path
            d="M95 111 Q100 108 105 111 Q103 116 100 116 Q97 116 95 111 Z"
            fill="#2A1B24"
          />
          <path
            className="mouth mouth-smile"
            d="M93 121 Q100 128 107 121"
            fill="none"
            stroke="#2A1B24"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            className="mouth mouth-sad"
            d="M94 125 Q100 120 106 125"
            fill="none"
            stroke="#2A1B24"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <ellipse cx="56" cy="116" rx="9" ry="5.5" fill="#FF9AA6" opacity=".9" />
          <ellipse cx="144" cy="116" rx="9" ry="5.5" fill="#FF9AA6" opacity=".9" />
          <rect
            x="31"
            y="84"
            width="15"
            height="28"
            rx="7"
            fill="#FF4D5E"
            stroke="#2A1B24"
            strokeWidth="4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <rect
            x="154"
            y="84"
            width="15"
            height="28"
            rx="7"
            fill="#FF4D5E"
            stroke="#2A1B24"
            strokeWidth="4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <path
            d="M38 110 Q44 132 70 128"
            fill="none"
            stroke="#2A1B24"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <circle
            cx="72"
            cy="128"
            r="4.5"
            fill="#FF4D5E"
            stroke="#2A1B24"
            strokeWidth="4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <g className="drop">
            <path
              d="M156 66 Q162 76 156 80 Q150 76 156 66 Z"
              fill="#8FD8FF"
              stroke="#2A1B24"
              strokeWidth="2.5"
            />
          </g>
        </g>
        <g className="dots">
          <circle cx="158" cy="22" r="5" fill="#FF4D5E" />
          <circle cx="174" cy="14" r="5" fill="#FF4D5E" />
          <circle cx="190" cy="8" r="5" fill="#FF4D5E" />
        </g>
      </g>
    </svg>
  );
}

const PopoMascot = memo(PopoMascotInner);
export default PopoMascot;
