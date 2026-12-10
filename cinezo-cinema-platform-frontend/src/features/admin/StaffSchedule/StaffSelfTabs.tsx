"use client";

import Link from "next/link";
import React from "react";
import { CalendarDays, CalendarPlus, ArrowLeftRight } from "lucide-react";

export type StaffSelfTabKey = "request" | "view" | "swaps";

const STAFF_TABS: Array<{
  key: StaffSelfTabKey;
  href: string;
  label: string;
  icon: React.ReactNode;
}> = [
  {
    key: "request",
    href: "/admin/staff-schedules/my/request",
    label: "Đăng ký lịch tuần sau",
    icon: <CalendarPlus size={15} />,
  },
  {
    key: "view",
    href: "/admin/staff-schedules/my",
    label: "Lịch làm rạp",
    icon: <CalendarDays size={15} />,
  },
  {
    key: "swaps",
    href: "/admin/staff-schedules/my/swaps",
    label: "Nhờ làm thay",
    icon: <ArrowLeftRight size={15} />,
  },
];

export default function StaffSelfTabs({ active }: { active: StaffSelfTabKey }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {STAFF_TABS.map((tab) => {
        const isActive = tab.key === active;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`inline-flex items-center gap-1.5 rounded-[6px] border px-3.5 py-2 text-xs font-bold transition ${
              isActive
                ? "border-[var(--cz-accent)] bg-[var(--cz-accent)] text-white"
                : "border-[var(--cz-border)] bg-[var(--cz-elevated)] text-[var(--cz-text)] hover:border-[var(--cz-accent)] hover:bg-[var(--cz-subtle)]"
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
