"use client";

import Link from "next/link";
import React from "react";
import Box from "@mui/material/Box";
import {
  ApprovalRounded,
  AssessmentRounded,
  ChecklistRtl,
  FactCheckRounded,
  ViewWeek,
} from "@mui/icons-material";

type ManagerScheduleRole = "ADMIN" | "MANAGER" | string;

interface ManagerScheduleTabsProps {
  activeHref: string;
  role: ManagerScheduleRole;
}

interface ManagerScheduleTabItem {
  href: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  roles: string[];
}

const managerScheduleTabs: ManagerScheduleTabItem[] = [
  {
    href: "/admin/staff-schedules",
    label: "Xem bảng lịch",
    description: "Theo dõi lịch tuần của nhân viên trong chi nhánh.",
    icon: <ViewWeek fontSize="small" />,
    roles: ["ADMIN", "MANAGER"],
  },
  {
    href: "/admin/staff-schedules/registrations",
    label: "Lịch nhân viên đăng ký",
    description: "Duyệt nhanh các ca staff đã tự đăng ký theo tuần.",
    icon: <FactCheckRounded fontSize="small" />,
    roles: ["MANAGER"],
  },
  {
    href: "/admin/staff-schedules/assign",
    label: "Phân công và duyệt",
    description: "Tạo mới hoặc chỉnh lại lịch khi cần thao tác thủ công.",
    icon: <ChecklistRtl fontSize="small" />,
    roles: ["ADMIN", "MANAGER"],
  },
  {
    href: "/admin/staff-schedules/swaps",
    label: "Duyệt làm thay",
    description: "Kiểm tra và phản hồi các yêu cầu đổi ca của staff.",
    icon: <ApprovalRounded fontSize="small" />,
    roles: ["MANAGER"],
  },
  {
    href: "/admin/staff-schedules/stats",
    label: "Thống kê lịch làm",
    description: "So sánh số ca đã chốt và nhịp làm việc giữa nhân viên.",
    icon: <AssessmentRounded fontSize="small" />,
    roles: ["MANAGER"],
  },
] as const;

export default function ManagerScheduleTabs({
  activeHref,
  role,
}: ManagerScheduleTabsProps) {
  const normalizedRole = String(role || "").toUpperCase();
  const tabs = managerScheduleTabs.filter((item) =>
    item.roles.includes(normalizedRole),
  );

  return (
    <Box
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 1,
      }}
    >
      {tabs.map((item) => {
        const active = activeHref === item.href;

        return (
          <Link
            key={item.href}
            href={item.href}
            title={item.description}
            style={{ textDecoration: "none" }}
          >
            <Box
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 1,
                px: 1.75,
                py: 0.9,
                borderRadius: "6px",
                border: "1px solid",
                borderColor: active ? "primary.main" : "divider",
                bgcolor: active ? "primary.main" : "background.default",
                color: active ? "#ffffff" : "text.primary",
                fontSize: "0.85rem",
                fontWeight: 700,
                transition: "all 140ms ease",
                "&:hover": {
                  borderColor: "primary.main",
                  bgcolor: active ? "primary.dark" : "action.hover",
                },
              }}
            >
              {item.icon}
              <span>{item.label}</span>
            </Box>
          </Link>
        );
      })}
    </Box>
  );
}
