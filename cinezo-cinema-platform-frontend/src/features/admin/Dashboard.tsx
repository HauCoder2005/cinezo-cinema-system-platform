/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useId, useMemo, useState, type SyntheticEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { notify } from "@/lib/notifications";
import { resolveMediaUrl } from "@/utils/media";
import Box from "@mui/material/Box";
import Collapse from "@mui/material/Collapse";
import Paper from "@mui/material/Paper";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import Grid from "@mui/material/Grid";
import AppInput from "@/components/common/AppInput";
import AppSelect from "@/components/common/AppSelect";
import AppButton from "@/components/common/AppButton";
import { useThemeMode } from "@/providers/AppThemeProvider";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  PieChart,
  Pie,
} from "recharts";
import {
  IconBarChart,
  IconBuilding,
  IconFilm,
  IconFilter,
  IconReset,
  IconTrendingUp,
} from "@/components/icons/CinezoIcons";
import {
  RevenueAdmin,
  type IAdminRevenueReport,
  type IAdminRevenueReportFilterParams,
} from "@/types/data/revenue";
import { Cinema } from "@/types/data/cinema/cinema";
import { useAuth } from "@/contexts/AuthContext";
import { IResponse } from "@/types/core/api";

type RevenueMovieOption = {
  movieId: number;
  movieTitle: string;
  posterUrl?: string | null;
};

type CinemaOption = {
  id: number;
  name: string;
  imageUrl?: string | null;
};

type BranchPerformanceRow = {
  cinemaId: number;
  cinemaName: string;
  cinemaImageUrl?: string | null;
  totalRevenue: number;
  totalTicketsSold: number;
  totalPaidBookings: number;
  revenueSharePercent: number;
};

type DatePreset = "7d" | "month" | "30d" | "custom";
type ChartMetric = "revenue" | "tickets";
type AdminViewTab = "overview" | "compare";

const CINEMA_PLACEHOLDER = "/cinemas/cinema-1.jpeg";
const POSTER_PLACEHOLDER = "/poster/poster.jpg";

const DONUT_COLORS = [
  "#03599D",
  "#38BDF8",
  "#FF5E6A",
  "#F59E0B",
  "#10B981",
  "#818CF8",
  "#EC4899",
  "#14B8A6",
];

function toDateInputValue(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getPresetDates(preset: Exclude<DatePreset, "custom">) {
  const now = new Date();
  const endDate = toDateInputValue(now);

  if (preset === "7d") {
    const start = new Date(now);
    start.setDate(now.getDate() - 6);
    return { startDate: toDateInputValue(start), endDate };
  }

  if (preset === "30d") {
    const start = new Date(now);
    start.setDate(now.getDate() - 29);
    return { startDate: toDateInputValue(start), endDate };
  }

  const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  return { startDate: toDateInputValue(firstDayOfMonth), endDate };
}

function getDefaultFilters(): IAdminRevenueReportFilterParams {
  const { startDate, endDate } = getPresetDates("month");
  return {
    startDate,
    endDate,
    cinemaId: null,
    movieId: null,
  };
}

function normalizeFilters(
  filters: IAdminRevenueReportFilterParams,
): IAdminRevenueReportFilterParams {
  return {
    startDate: (filters.startDate ?? "").trim(),
    endDate: (filters.endDate ?? "").trim(),
    cinemaId:
      typeof filters.cinemaId === "number" && !Number.isNaN(filters.cinemaId)
        ? filters.cinemaId
        : null,
    movieId:
      typeof filters.movieId === "number" && !Number.isNaN(filters.movieId)
        ? filters.movieId
        : null,
  };
}

function getRoleCode(user: any) {
  const rawRole =
    typeof user?.role === "string"
      ? user.role
      : typeof user?.role?.code === "string"
        ? user.role.code
        : typeof user?.role?.name === "string"
          ? user.role.name
          : "";

  const normalized = String(rawRole).trim().toUpperCase();
  return normalized.startsWith("ROLE_")
    ? normalized.replace(/^ROLE_/, "")
    : normalized;
}

function normalizeNumericId(value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") return Number.isNaN(value) ? null : value;

  const parsed = Number(String(value).trim());
  return Number.isNaN(parsed) ? null : parsed;
}

function getUserCinemaId(user: any) {
  return (
    normalizeNumericId(user?.cinemaId) ??
    normalizeNumericId(user?.cinema?.id) ??
    normalizeNumericId(user?.cinema_id)
  );
}

function getUserCinemaName(user: any) {
  if (typeof user?.cinemaName === "string" && user.cinemaName.trim()) {
    return user.cinemaName.trim();
  }
  if (typeof user?.cinema?.name === "string" && user.cinema.name.trim()) {
    return user.cinema.name.trim();
  }
  return "";
}

function normalizeCinemaResponse(raw: any): CinemaOption[] {
  const list = Array.isArray(raw?.data)
    ? raw.data
    : Array.isArray(raw?.data?.data)
      ? raw.data.data
      : Array.isArray(raw)
        ? raw
        : [];

  return list
    .map((item: any) => ({
      id: Number(item?.id),
      name: String(item?.name ?? "").trim(),
      imageUrl: item?.imageUrl ?? null,
    }))
    .filter((item: CinemaOption) => Number.isFinite(item.id) && item.name);
}

const VI_NUMBER_FORMATTER = new Intl.NumberFormat("vi-VN");
const VI_SHORT_DATE_FORMATTER = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
});

function formatCurrency(value?: number | null) {
  return VI_NUMBER_FORMATTER.format(Math.round(value ?? 0));
}

function formatNumber(value?: number | null) {
  return VI_NUMBER_FORMATTER.format(value ?? 0);
}

function formatCompactAxis(value: number, metric: ChartMetric) {
  if (metric === "tickets") {
    if (value >= 1000) return `${(value / 1000).toFixed(1).replace(/\.0$/, "")}k`;
    return `${value}`;
  }

  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(1).replace(/\.0$/, "")}tỷ`;
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}tr`;
  }
  if (value >= 1_000) {
    return `${Math.round(value / 1_000)}k`;
  }
  return `${value}`;
}

function formatShortDate(value?: string | null) {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return VI_SHORT_DATE_FORMATTER.format(date);
}

function formatDisplayDate(value?: string | null) {
  if (!value) return "--";
  const parts = value.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return value;
}

function EmptyChartState({
  title,
  description,
  minHeight = 190,
}: {
  title: string;
  description?: string;
  minHeight?: number;
}) {
  return (
    <Box
      sx={{
        minHeight,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        p: 3,
        textAlign: "center",
        borderRadius: "8px",
        border: "1px dashed",
        borderColor: "divider",
        bgcolor: "background.default",
      }}
    >
      <Box sx={{ color: "text.disabled", display: "inline-flex" }}>
        <IconTrendingUp size={32} />
      </Box>
      <Typography variant="subtitle2" sx={{ mt: 1.25, fontWeight: 700 }}>
        {title}
      </Typography>
      {description && (
        <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, maxWidth: 320 }}>
          {description}
        </Typography>
      )}
    </Box>
  );
}

function TrendTooltip({
  active,
  payload,
  label,
  titlePrefix = "Ngày ",
}: {
  active?: boolean;
  payload?: Array<{
    payload?: { fullName?: string; revenue?: number; tickets?: number; bookings?: number };
  }>;
  label?: string;
  titlePrefix?: string;
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  const heading = row?.fullName || `${titlePrefix}${label ?? ""}`;

  return (
    <Paper
      elevation={3}
      sx={{
        px: 1.75,
        py: 1.25,
        borderRadius: "8px",
        border: "1px solid",
        borderColor: "divider",
        bgcolor: "background.paper",
      }}
    >
      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, display: "block" }}>
        {heading}
      </Typography>
      <Typography
        variant="subtitle2"
        className="tabular-nums"
        sx={{ fontWeight: 800, mt: 0.25, color: "var(--cz-brand-blue)" }}
      >
        {formatCurrency(row?.revenue)} đ
      </Typography>
      <Typography variant="caption" color="text.secondary" className="tabular-nums">
        {formatNumber(row?.tickets)} vé • {formatNumber(row?.bookings)} đơn
      </Typography>
    </Paper>
  );
}

function DonutTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    payload?: { percentLabel?: string; tickets?: number };
  }>;
}) {
  if (!active || !payload?.length) return null;
  const item = payload[0];

  return (
    <Paper
      elevation={3}
      sx={{
        px: 1.75,
        py: 1.25,
        borderRadius: "8px",
        border: "1px solid",
        borderColor: "divider",
        bgcolor: "background.paper",
      }}
    >
      <Typography variant="caption" sx={{ fontWeight: 700, display: "block" }}>
        {item.name}
      </Typography>
      <Typography
        variant="subtitle2"
        className="tabular-nums"
        sx={{ fontWeight: 800, mt: 0.25, color: "var(--cz-accent)" }}
      >
        {formatCurrency(item.value)} đ
      </Typography>
      <Typography variant="caption" color="text.secondary" className="tabular-nums">
        {item.payload?.percentLabel ?? "0%"}
        {typeof item.payload?.tickets === "number"
          ? ` • ${formatNumber(item.payload.tickets)} vé`
          : ""}
      </Typography>
    </Paper>
  );
}

/**
 * Cột phân tích chi tiết 1 chi nhánh theo bố cục biểu đồ trực diện:
 * 1. Header tên chi nhánh (có bộ chọn đổi nhanh chi nhánh khi so sánh)
 * 2. Biểu đồ đường xu hướng doanh thu theo ngày + tổng tích hợp góc phải
 * 3. Hai thẻ chỉ số gọn đặt dưới biểu đồ (Vé đã bán | Đơn thanh toán)
 * 4. Biểu đồ Donut cơ cấu doanh thu theo phim + chú thích bên cạnh
 */
function BranchComparisonColumn({
  slotLabel,
  selectedCinemaId,
  cinemas,
  onSelectCinema,
  filters,
  isDark,
  accentStroke,
}: {
  slotLabel: string;
  selectedCinemaId: number | null;
  cinemas: CinemaOption[];
  onSelectCinema?: (_cinemaId: number) => void;
  filters: { startDate?: string; endDate?: string; movieId?: number | null };
  isDark: boolean;
  accentStroke: string;
}) {
  const gradId = useId();
  const cinemaName =
    cinemas.find((c) => c.id === selectedCinemaId)?.name || slotLabel;

  const { data: branchResponse, isLoading } = useQuery<IResponse<IAdminRevenueReport>>({
    ...RevenueAdmin.getReport({
      startDate: filters.startDate,
      endDate: filters.endDate,
      cinemaId: selectedCinemaId,
      movieId: filters.movieId ?? null,
    }),
    enabled: selectedCinemaId !== null,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 10,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const report = branchResponse?.data ?? null;
  const summary = report?.summary ?? null;

  const chartSeries = useMemo(
    () =>
      (report?.dailyRevenue ?? []).map((item) => ({
        date: formatShortDate(item.date),
        revenue: Number(item.totalRevenue ?? 0),
        tickets: Number(item.totalTicketsSold ?? 0),
        bookings: Number(item.totalPaidBookings ?? 0),
      })),
    [report?.dailyRevenue],
  );

  const movieDonut = useMemo(() => {
    const rows = (report?.movieRevenueRanking ?? [])
      .filter((m) => Number(m.totalRevenue ?? 0) > 0)
      .sort((a, b) => Number(b.totalRevenue ?? 0) - Number(a.totalRevenue ?? 0))
      .slice(0, 5);

    const total = rows.reduce((acc, r) => acc + Number(r.totalRevenue ?? 0), 0);
    return rows.map((m, idx) => ({
      id: m.movieId,
      name: m.movieTitle,
      value: Number(m.totalRevenue ?? 0),
      tickets: Number(m.totalTicketsSold ?? 0),
      color: DONUT_COLORS[idx % DONUT_COLORS.length],
      percentLabel:
        total > 0 ? `${Math.round((Number(m.totalRevenue ?? 0) / total) * 100)}%` : "0%",
    }));
  }, [report?.movieRevenueRanking]);

  const avgPerTicket = useMemo(() => {
    const rev = Number(summary?.totalRevenue ?? 0);
    const tks = Number(summary?.totalTicketsSold ?? 0);
    return tks > 0 ? Math.round(rev / tks) : 0;
  }, [summary]);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {/* Branch Column Header Bar */}
      <Paper
        elevation={0}
        sx={{
          px: 2,
          py: 1.35,
          borderRadius: "8px",
          border: "1px solid",
          borderColor: "divider",
          bgcolor: "background.paper",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, minWidth: 0 }}>
          <Box sx={{ color: "var(--cz-brand-blue)", display: "inline-flex", flexShrink: 0 }}>
            <IconBuilding size={20} />
          </Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }} noWrap>
            {cinemaName}
          </Typography>
        </Box>

        {onSelectCinema && cinemas.length > 1 && (
          <select
            value={selectedCinemaId ?? ""}
            onChange={(e) => {
              const next = Number(e.target.value);
              if (Number.isFinite(next)) onSelectCinema(next);
            }}
            aria-label={`Chọn ${slotLabel}`}
            className="h-8 max-w-[190px] rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-2.5 text-xs font-semibold text-[var(--cz-text)] outline-none focus:border-[var(--cz-brand-blue)]"
          >
            {cinemas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
      </Paper>

      {/* Tier 1: Daily Revenue Line/Area Chart Card */}
      <Paper
        elevation={0}
        sx={{
          p: 2.25,
          borderRadius: "8px",
          border: "1px solid",
          borderColor: "divider",
          bgcolor: "background.paper",
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 1.5,
            mb: 2,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Box sx={{ color: "var(--cz-brand-blue)", display: "inline-flex", flexShrink: 0 }}>
              <IconBarChart size={18} />
            </Box>
            <Box>
              <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                Doanh thu theo ngày
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {cinemaName}
              </Typography>
            </Box>
          </Box>

          {isLoading ? (
            <Skeleton variant="text" width={110} height={26} />
          ) : (
            <Typography
              variant="subtitle1"
              className="tabular-nums"
              sx={{ fontWeight: 800, color: "text.primary" }}
            >
              {formatCurrency(summary?.totalRevenue)} đ
            </Typography>
          )}
        </Box>

        {isLoading ? (
          <Skeleton variant="rounded" height={210} sx={{ borderRadius: "6px" }} />
        ) : chartSeries.length === 0 ? (
          <EmptyChartState
            title="Chưa có phát sinh doanh thu"
            description="Thử chọn khoảng ngày khác cho chi nhánh này."
            minHeight={210}
          />
        ) : (
          <Box sx={{ height: 210 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartSeries} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={accentStroke} stopOpacity={0.22} />
                    <stop offset="95%" stopColor={accentStroke} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={isDark ? "rgba(255,255,255,0.07)" : "rgba(15,23,42,0.08)"}
                />
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: isDark ? "#A1A1AA" : "#526277" }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCompactAxis(Number(v), "revenue")}
                  tick={{ fontSize: 11, fill: isDark ? "#A1A1AA" : "#526277" }}
                />
                <Tooltip content={<TrendTooltip />} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke={accentStroke}
                  strokeWidth={2.25}
                  fill={`url(#${gradId})`}
                  isAnimationActive={false}
                  activeDot={{ r: 5, fill: "#FF5E6A", stroke: "#FFFFFF", strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </Box>
        )}
      </Paper>

      {/* Tier 2: Two Clean Operational Metric Tiles Underneath Chart */}
      <Grid container spacing={2}>
        <Grid size={{ xs: 6 }}>
          <Paper
            elevation={0}
            sx={{
              p: 2,
              borderRadius: "8px",
              border: "1px solid",
              borderColor: "divider",
              bgcolor: "background.paper",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.85, mb: 1.5 }}>
              <Box sx={{ color: "var(--cz-brand-blue)", display: "inline-flex", flexShrink: 0 }}>
                <IconBarChart size={15} />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: "block", lineHeight: 1.2 }}>
                  Vé đã bán
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block", fontSize: "0.7rem" }}>
                  {avgPerTicket > 0 ? `TB ${formatCurrency(avgPerTicket)} đ/vé` : cinemaName}
                </Typography>
              </Box>
            </Box>
            {isLoading ? (
              <Skeleton variant="text" width="60%" height={38} sx={{ mx: "auto" }} />
            ) : (
              <Typography
                variant="h5"
                className="tabular-nums"
                sx={{ textAlign: "center", fontWeight: 800, py: 0.75 }}
              >
                {formatNumber(summary?.totalTicketsSold)}
              </Typography>
            )}
          </Paper>
        </Grid>

        <Grid size={{ xs: 6 }}>
          <Paper
            elevation={0}
            sx={{
              p: 2,
              borderRadius: "8px",
              border: "1px solid",
              borderColor: "divider",
              bgcolor: "background.paper",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.85, mb: 1.5 }}>
              <Box sx={{ color: "var(--cz-brand-blue)", display: "inline-flex", flexShrink: 0 }}>
                <IconBarChart size={15} />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: "block", lineHeight: 1.2 }}>
                  Đơn thanh toán
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block", fontSize: "0.7rem" }}>
                  {formatNumber(summary?.totalMovies)} phim có doanh thu
                </Typography>
              </Box>
            </Box>
            {isLoading ? (
              <Skeleton variant="text" width="60%" height={38} sx={{ mx: "auto" }} />
            ) : (
              <Typography
                variant="h5"
                className="tabular-nums"
                sx={{ textAlign: "center", fontWeight: 800, py: 0.75 }}
              >
                {formatNumber(summary?.totalPaidBookings)}
              </Typography>
            )}
          </Paper>
        </Grid>
      </Grid>

      {/* Tier 3: Movie Mix Donut Chart Card */}
      <Paper
        elevation={0}
        sx={{
          p: 2.25,
          borderRadius: "8px",
          border: "1px solid",
          borderColor: "divider",
          bgcolor: "background.paper",
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
          <Box sx={{ color: "var(--cz-accent)", display: "inline-flex", flexShrink: 0 }}>
            <IconFilm size={18} />
          </Box>
          <Box>
            <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
              Cơ cấu doanh thu theo phim
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Top phim tại {cinemaName}
            </Typography>
          </Box>
        </Box>

        {isLoading ? (
          <Skeleton variant="rounded" height={175} sx={{ borderRadius: "6px" }} />
        ) : movieDonut.length === 0 ? (
          <EmptyChartState
            title="Chưa có dữ liệu phim"
            minHeight={165}
          />
        ) : (
          <Box
            sx={{
              display: "flex",
              flexDirection: { xs: "column", sm: "row" },
              alignItems: "center",
              gap: 2,
            }}
          >
            <Box sx={{ width: 160, height: 160, flexShrink: 0 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={movieDonut}
                    cx="50%"
                    cy="50%"
                    innerRadius={46}
                    outerRadius={72}
                    dataKey="value"
                    paddingAngle={2}
                    isAnimationActive={false}
                  >
                    {movieDonut.map((entry) => (
                      <Cell key={entry.id} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<DonutTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </Box>

            <Box sx={{ flex: 1, width: "100%", display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
              {movieDonut.map((entry) => (
                <Box
                  key={entry.id}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1.25,
                  }}
                >
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
                    <Box
                      sx={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        bgcolor: entry.color,
                        flexShrink: 0,
                      }}
                    />
                    <Typography variant="caption" sx={{ fontWeight: 600 }} noWrap>
                      {entry.name}
                    </Typography>
                  </Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    className="tabular-nums"
                    sx={{ fontWeight: 700, flexShrink: 0 }}
                  >
                    {entry.percentLabel}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Box>
        )}
      </Paper>
    </Box>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { mode } = useThemeMode();
  const isDark = mode === "dark";
  const overviewGradId = useId();

  const roleCode = useMemo(() => getRoleCode(user), [user]);
  const isAdmin = roleCode === "ADMIN";
  const isManager = roleCode === "MANAGER";
  const managerCinemaId = useMemo(() => getUserCinemaId(user), [user]);
  const managerCinemaNameFromUser = useMemo(() => getUserCinemaName(user), [user]);

  const initialFilters = useMemo(() => getDefaultFilters(), []);

  const getRoleScopedFilters = (
    baseFilters: IAdminRevenueReportFilterParams = getDefaultFilters(),
  ): IAdminRevenueReportFilterParams => {
    if (isManager) {
      return {
        ...baseFilters,
        cinemaId: managerCinemaId ?? null,
      };
    }
    return baseFilters;
  };

  const [draftFilters, setDraftFilters] =
    useState<IAdminRevenueReportFilterParams>(getRoleScopedFilters(initialFilters));
  const [appliedFilters, setAppliedFilters] =
    useState<IAdminRevenueReportFilterParams>(getRoleScopedFilters(initialFilters));
  const [activePreset, setActivePreset] = useState<DatePreset>("month");
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [chartMetric, setChartMetric] = useState<ChartMetric>("revenue");
  const [adminViewTab, setAdminViewTab] = useState<AdminViewTab>("overview");
  const [compareSelection, setCompareSelection] = useState<{
    leftId: number | null;
    rightId: number | null;
  }>({ leftId: null, rightId: null });

  const isDateRangeInvalid = (filters: IAdminRevenueReportFilterParams) => {
    const startDate = (filters.startDate ?? "").trim();
    const endDate = (filters.endDate ?? "").trim();
    if (!startDate || !endDate) return false;
    return startDate > endDate;
  };

  const resolveCinemaImageUrl = (raw?: string | null) =>
    resolveMediaUrl(raw, CINEMA_PLACEHOLDER);

  const resolvePosterUrl = (raw?: string | null) =>
    resolveMediaUrl(raw, POSTER_PLACEHOLDER);

  const handleImageError = (
    e: SyntheticEvent<HTMLImageElement, Event>,
    fallback: string,
  ) => {
    const img = e.currentTarget;
    if (img.dataset.fallbackApplied === "true") return;
    img.dataset.fallbackApplied = "true";
    img.src = fallback;
  };

  const effectiveAppliedFilters = useMemo(() => {
    const normalized = normalizeFilters(appliedFilters);
    if (isManager) {
      return {
        ...normalized,
        cinemaId: managerCinemaId ?? null,
      };
    }
    return normalized;
  }, [appliedFilters, isManager, managerCinemaId]);

  const movieOptionsCinemaId = useMemo(() => {
    if (isManager) return managerCinemaId ?? null;
    return draftFilters.cinemaId ?? null;
  }, [draftFilters.cinemaId, isManager, managerCinemaId]);

  const applyFiltersDirectly = (
    next: IAdminRevenueReportFilterParams,
    options?: { showErrorToast?: boolean },
  ) => {
    const normalized = normalizeFilters(next);
    setDraftFilters(normalized);

    if (isDateRangeInvalid(normalized)) {
      if (options?.showErrorToast !== false) {
        notify.error("Ngày bắt đầu không được lớn hơn ngày kết thúc.");
      }
      return false;
    }

    setAppliedFilters(normalized);
    return true;
  };

  const {
    data: revenueReportResponse,
    isLoading,
    isFetching,
    isError,
    refetch: refetchRevenueReport,
  } = useQuery<IResponse<IAdminRevenueReport>>({
    ...RevenueAdmin.getReport(effectiveAppliedFilters),
    enabled: isAdmin || (isManager && managerCinemaId !== null),
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 10,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: false,
    retry: 1,
  });

  const { data: movieOptionsResponse } = useQuery<IResponse<RevenueMovieOption[]>>({
    ...RevenueAdmin.getMovieOptions(movieOptionsCinemaId),
    enabled: isAdmin || (isManager && managerCinemaId !== null),
    staleTime: 1000 * 60 * 10,
    gcTime: 1000 * 60 * 20,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: false,
    retry: 1,
  });

  const { data: cinemaListRaw } = useQuery<any>({
    ...Cinema.getCinemaPublic({ page: 1, perPage: 100, search: "" }),
    enabled: isAdmin,
    staleTime: 1000 * 60 * 10,
    gcTime: 1000 * 60 * 20,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: false,
    retry: 1,
  });

  const revenueReportData = revenueReportResponse?.data ?? null;
  const movieOptions = useMemo(
    () => movieOptionsResponse?.data ?? [],
    [movieOptionsResponse?.data],
  );

  const resolvedDraftMovieId = useMemo(() => {
    if (draftFilters.movieId == null) return null;
    if (!movieOptions.length) return draftFilters.movieId;
    const existed = movieOptions.some(
      (movie) => movie.movieId === draftFilters.movieId,
    );
    return existed ? draftFilters.movieId : null;
  }, [draftFilters.movieId, movieOptions]);

  const cinemaCatalog = useMemo(() => {
    const fromApi = normalizeCinemaResponse(cinemaListRaw);
    const map = new Map<number, CinemaOption>();

    fromApi.forEach((item) => {
      map.set(item.id, item);
    });

    (revenueReportData?.cinemaRevenueRanking ?? []).forEach((item) => {
      if (!map.has(item.cinemaId)) {
        map.set(item.cinemaId, {
          id: item.cinemaId,
          name: item.cinemaName,
          imageUrl: item.cinemaImageUrl ?? null,
        });
      }
    });

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [cinemaListRaw, revenueReportData?.cinemaRevenueRanking]);

  const managerCinemaName = useMemo(() => {
    if (managerCinemaNameFromUser) return managerCinemaNameFromUser;
    if (managerCinemaId === null) return "Rạp quản lý";

    const matchedCinema = cinemaCatalog.find((item) => item.id === managerCinemaId);
    return (
      matchedCinema?.name ??
      revenueReportData?.cinemaRevenueRanking?.find(
        (item) => item.cinemaId === managerCinemaId,
      )?.cinemaName ??
      `Rạp #${managerCinemaId}`
    );
  }, [
    managerCinemaNameFromUser,
    managerCinemaId,
    cinemaCatalog,
    revenueReportData?.cinemaRevenueRanking,
  ]);

  useEffect(() => {
    if (!isError) return;
    notify.error("Không thể tải dữ liệu báo cáo dashboard.");
  }, [isError]);

  const report = revenueReportData ?? null;
  const summary = report?.summary ?? null;
  const dailyRevenue = useMemo(
    () => report?.dailyRevenue ?? [],
    [report?.dailyRevenue],
  );
  const movieRevenueRanking = useMemo(
    () => report?.movieRevenueRanking ?? [],
    [report?.movieRevenueRanking],
  );
  const cinemaRevenueRanking = useMemo(
    () => report?.cinemaRevenueRanking ?? [],
    [report?.cinemaRevenueRanking],
  );

  // Merge all branches from catalog + revenue ranking so Admin ALWAYS sees every branch
  const allBranches = useMemo<BranchPerformanceRow[]>(() => {
    const revMap = new Map<number, (typeof cinemaRevenueRanking)[number]>();
    cinemaRevenueRanking.forEach((row) => revMap.set(row.cinemaId, row));

    const merged = new Map<number, BranchPerformanceRow>();

    cinemaCatalog.forEach((c) => {
      const matched = revMap.get(c.id);
      merged.set(c.id, {
        cinemaId: c.id,
        cinemaName: matched?.cinemaName || c.name,
        cinemaImageUrl: matched?.cinemaImageUrl ?? c.imageUrl ?? null,
        totalRevenue: Number(matched?.totalRevenue ?? 0),
        totalTicketsSold: Number(matched?.totalTicketsSold ?? 0),
        totalPaidBookings: Number(matched?.totalPaidBookings ?? 0),
        revenueSharePercent: Number(matched?.revenueSharePercent ?? 0),
      });
    });

    cinemaRevenueRanking.forEach((row) => {
      if (!merged.has(row.cinemaId)) {
        merged.set(row.cinemaId, {
          cinemaId: row.cinemaId,
          cinemaName: row.cinemaName,
          cinemaImageUrl: row.cinemaImageUrl ?? null,
          totalRevenue: Number(row.totalRevenue ?? 0),
          totalTicketsSold: Number(row.totalTicketsSold ?? 0),
          totalPaidBookings: Number(row.totalPaidBookings ?? 0),
          revenueSharePercent: Number(row.revenueSharePercent ?? 0),
        });
      }
    });

    const list = Array.from(merged.values()).sort(
      (a, b) => b.totalRevenue - a.totalRevenue || a.cinemaName.localeCompare(b.cinemaName),
    );

    const grandTotal = list.reduce((sum, item) => sum + item.totalRevenue, 0);
    return list.map((item) => ({
      ...item,
      revenueSharePercent:
        item.revenueSharePercent > 0
          ? item.revenueSharePercent
          : grandTotal > 0
            ? Number(((item.totalRevenue / grandTotal) * 100).toFixed(1))
            : 0,
    }));
  }, [cinemaCatalog, cinemaRevenueRanking]);

  const maxBranchRevenue = useMemo(
    () => allBranches.reduce((max, b) => Math.max(max, b.totalRevenue), 0),
    [allBranches],
  );

  // Derived branch IDs for side-by-side comparison (defaults to Top 2 branches)
  const resolvedLeftCinemaId = useMemo(() => {
    if (compareSelection.leftId !== null) return compareSelection.leftId;
    return allBranches[0]?.cinemaId ?? cinemaCatalog[0]?.id ?? null;
  }, [compareSelection.leftId, allBranches, cinemaCatalog]);

  const resolvedRightCinemaId = useMemo(() => {
    if (compareSelection.rightId !== null) return compareSelection.rightId;
    const second =
      allBranches.find((b) => b.cinemaId !== resolvedLeftCinemaId)?.cinemaId ??
      cinemaCatalog.find((c) => c.id !== resolvedLeftCinemaId)?.id ??
      resolvedLeftCinemaId;
    return second ?? null;
  }, [compareSelection.rightId, allBranches, cinemaCatalog, resolvedLeftCinemaId]);

  const chartData = useMemo(
    () =>
      dailyRevenue.map((item) => ({
        date: formatShortDate(item.date),
        revenue: Number(item.totalRevenue ?? 0),
        tickets: Number(item.totalTicketsSold ?? 0),
        bookings: Number(item.totalPaidBookings ?? 0),
      })),
    [dailyRevenue],
  );

  const branchDonutData = useMemo(() => {
    const positiveRows = allBranches.filter((b) => b.totalRevenue > 0);
    if (!positiveRows.length) return [];

    const total = positiveRows.reduce((sum, item) => sum + item.totalRevenue, 0);
    return positiveRows.slice(0, 8).map((item, idx) => ({
      id: item.cinemaId,
      name: item.cinemaName,
      value: item.totalRevenue,
      tickets: item.totalTicketsSold,
      color: DONUT_COLORS[idx % DONUT_COLORS.length],
      percentLabel:
        total > 0 ? `${((item.totalRevenue / total) * 100).toFixed(1)}%` : "0%",
    }));
  }, [allBranches]);

  const topMovies = useMemo(
    () =>
      [...movieRevenueRanking]
        .sort((a, b) => Number(b.totalRevenue ?? 0) - Number(a.totalRevenue ?? 0))
        .slice(0, 6),
    [movieRevenueRanking],
  );

  const branchBarComparison = useMemo(
    () =>
      allBranches.slice(0, 8).map((b, idx) => ({
        name: b.cinemaName.length > 18 ? `${b.cinemaName.slice(0, 18)}…` : b.cinemaName,
        fullName: b.cinemaName,
        revenue: b.totalRevenue,
        tickets: b.totalTicketsSold,
        bookings: b.totalPaidBookings,
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
      })),
    [allBranches],
  );

  const activeAdvancedFilterCount = useMemo(() => {
    let count = 0;
    if (isAdmin && adminViewTab === "overview" && draftFilters.cinemaId != null) count += 1;
    if (draftFilters.movieId != null) count += 1;
    if (activePreset === "custom") count += 1;
    return count;
  }, [isAdmin, adminViewTab, draftFilters.cinemaId, draftFilters.movieId, activePreset]);

  const handleSelectPreset = (preset: Exclude<DatePreset, "custom">) => {
    const range = getPresetDates(preset);
    setActivePreset(preset);
    applyFiltersDirectly({
      ...draftFilters,
      startDate: range.startDate,
      endDate: range.endDate,
    });
  };

  const handleDateChange = (field: "startDate" | "endDate", value: string) => {
    setActivePreset("custom");
    applyFiltersDirectly(
      {
        ...draftFilters,
        [field]: value,
      },
      { showErrorToast: true },
    );
  };

  const handleMovieSelectChange = (value: string) => {
    const parsedValue = value.trim() === "" ? null : Number(value);
    applyFiltersDirectly({
      ...draftFilters,
      movieId:
        parsedValue === null || Number.isNaN(parsedValue) ? null : parsedValue,
    });
  };

  const handleCinemaSelectChange = (value: string) => {
    const parsedValue = value.trim() === "" ? null : Number(value);
    applyFiltersDirectly({
      ...draftFilters,
      cinemaId:
        parsedValue === null || Number.isNaN(parsedValue) ? null : parsedValue,
      movieId: null,
    });
  };

  const handleRefresh = async () => {
    if (isDateRangeInvalid(draftFilters)) {
      notify.error("Ngày bắt đầu không được lớn hơn ngày kết thúc.");
      return;
    }
    await refetchRevenueReport();
    notify.success("Đã cập nhật dữ liệu mới nhất.");
  };

  const handleResetFilters = () => {
    const nextFilters = getRoleScopedFilters(getDefaultFilters());
    setActivePreset("month");
    setDraftFilters(nextFilters);
    setAppliedFilters(nextFilters);
    notify.success("Đã đặt lại bộ lọc mặc định.");
  };

  const handleCompareBranch = (cinemaId: number) => {
    const partner =
      allBranches.find((b) => b.cinemaId !== cinemaId)?.cinemaId ?? cinemaId;
    setCompareSelection({ leftId: cinemaId, rightId: partner });
    setAdminViewTab("compare");
  };

  const primaryStroke = isDark ? "#38BDF8" : "#03599D";
  const secondaryStroke = "#FF5E6A";

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2.25 }}>
      {/* Clean Workspace Top Bar: View Tabs + Date Range & Filter Controls */}
      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", lg: "row" },
          alignItems: { xs: "flex-start", lg: "center" },
          justifyContent: "space-between",
          gap: 1.5,
          pb: 1.5,
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        {/* Left: Role-aware Workspace Navigation Tabs */}
        {isAdmin ? (
          <Box sx={{ display: "flex", alignItems: "center", gap: 2.5 }}>
            {(
              [
                { id: "overview", label: "Toàn bộ chi nhánh" },
                { id: "compare", label: "So sánh chi nhánh" },
              ] as const
            ).map((tab) => {
              const active = adminViewTab === tab.id;
              return (
                <Box
                  key={tab.id}
                  component="button"
                  type="button"
                  onClick={() => setAdminViewTab(tab.id)}
                  sx={{
                    position: "relative",
                    border: 0,
                    bgcolor: "transparent",
                    cursor: "pointer",
                    px: 0.25,
                    pb: 1,
                    mb: -1.65,
                    fontSize: "0.9375rem",
                    fontWeight: active ? 700 : 600,
                    color: active ? "text.primary" : "text.secondary",
                    borderBottom: "2.5px solid",
                    borderColor: active ? "var(--cz-brand-blue)" : "transparent",
                    transition: "color 140ms ease, border-color 140ms ease",
                    "&:hover": { color: "text.primary" },
                  }}
                >
                  {tab.label}
                </Box>
              );
            })}
          </Box>
        ) : (
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              {managerCinemaName}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Báo cáo hoạt động chi nhánh • {formatDisplayDate(appliedFilters.startDate)} – {formatDisplayDate(appliedFilters.endDate)}
            </Typography>
          </Box>
        )}

        {/* Right: Quick Presets + Filter Drawer Toggle + Refresh */}
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
          <Box
            sx={{
              display: "inline-flex",
              p: 0.35,
              borderRadius: "7px",
              border: "1px solid",
              borderColor: "divider",
              bgcolor: "background.paper",
              gap: 0.35,
            }}
          >
            {(
              [
                { id: "7d", label: "7 ngày" },
                { id: "month", label: "Tháng này" },
                { id: "30d", label: "30 ngày" },
              ] as const
            ).map((preset) => {
              const selected = activePreset === preset.id;
              return (
                <Box
                  key={preset.id}
                  component="button"
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  sx={{
                    border: 0,
                    cursor: "pointer",
                    px: 1.4,
                    py: 0.55,
                    borderRadius: "5px",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    bgcolor: selected ? "var(--cz-brand-blue-fill)" : "transparent",
                    color: selected ? "#FFFFFF" : "text.secondary",
                    transition: "background-color 140ms ease, color 140ms ease",
                    "&:hover": {
                      bgcolor: selected ? "var(--cz-brand-blue-fill-hover)" : "action.hover",
                      color: selected ? "#FFFFFF" : "text.primary",
                    },
                  }}
                >
                  {preset.label}
                </Box>
              );
            })}
          </Box>

          <Box
            component="button"
            type="button"
            onClick={() => setFiltersExpanded((prev) => !prev)}
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 0.8,
              height: 35,
              px: 1.4,
              borderRadius: "7px",
              border: "1px solid",
              borderColor:
                filtersExpanded || activeAdvancedFilterCount > 0
                  ? "var(--cz-brand-blue)"
                  : "divider",
              bgcolor: filtersExpanded ? "var(--cz-elevated)" : "background.paper",
              color:
                filtersExpanded || activeAdvancedFilterCount > 0
                  ? "var(--cz-brand-blue)"
                  : "text.primary",
              fontSize: "0.78rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <IconFilter size={15} />
            Bộ lọc
            {activeAdvancedFilterCount > 0 && (
              <Box
                component="span"
                sx={{
                  px: 0.65,
                  borderRadius: "99px",
                  fontSize: "0.68rem",
                  bgcolor: "var(--cz-brand-blue)",
                  color: "#fff",
                  lineHeight: 1.45,
                }}
              >
                {activeAdvancedFilterCount}
              </Box>
            )}
          </Box>

          <Box
            component="button"
            type="button"
            onClick={handleRefresh}
            disabled={isFetching}
            title="Làm mới dữ liệu"
            aria-label="Làm mới dữ liệu"
            sx={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: 35,
              height: 35,
              borderRadius: "7px",
              border: "1px solid",
              borderColor: "divider",
              bgcolor: "background.paper",
              color: "text.secondary",
              cursor: isFetching ? "wait" : "pointer",
              "&:hover": {
                borderColor: "var(--cz-brand-blue)",
                color: "var(--cz-brand-blue)",
              },
            }}
          >
            <Box
              sx={{
                display: "flex",
                animation: isFetching ? "spin 0.9s linear infinite" : "none",
                "@keyframes spin": {
                  from: { transform: "rotate(0deg)" },
                  to: { transform: "rotate(360deg)" },
                },
              }}
            >
              <IconReset size={16} />
            </Box>
          </Box>
        </Box>
      </Box>

      {/* Collapsible Filter Panel */}
      <Collapse in={filtersExpanded} timeout={180} unmountOnExit>
        <Paper
          elevation={0}
          sx={{
            p: 2,
            borderRadius: "8px",
            border: "1px solid",
            borderColor: "divider",
            bgcolor: "background.paper",
          }}
        >
          <Grid container spacing={2} alignItems="center">
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <AppInput
                type="date"
                size="small"
                label="Từ ngày"
                value={draftFilters.startDate ?? ""}
                onChange={(e) => handleDateChange("startDate", e.target.value)}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <AppInput
                type="date"
                size="small"
                label="Đến ngày"
                value={draftFilters.endDate ?? ""}
                onChange={(e) => handleDateChange("endDate", e.target.value)}
              />
            </Grid>
            {isAdmin && adminViewTab === "overview" && (
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <AppSelect
                  size="small"
                  label="Lọc theo chi nhánh"
                  value={draftFilters.cinemaId ?? ""}
                  onChange={(e) => handleCinemaSelectChange(String(e.target.value))}
                  options={[
                    { label: "Tất cả chi nhánh", value: "" },
                    ...cinemaCatalog.map((c) => ({ label: c.name, value: c.id })),
                  ]}
                  sx={{ borderRadius: "6px" }}
                />
              </Grid>
            )}
            <Grid size={{ xs: 12, sm: 6, md: isAdmin && adminViewTab === "overview" ? 3 : 6 }}>
              <AppSelect
                size="small"
                label="Lọc theo phim"
                value={resolvedDraftMovieId ?? ""}
                onChange={(e) => handleMovieSelectChange(String(e.target.value))}
                options={[
                  { label: "Tất cả phim", value: "" },
                  ...movieOptions.map((m) => ({ label: m.movieTitle, value: m.movieId })),
                ]}
                sx={{ borderRadius: "6px" }}
              />
            </Grid>
          </Grid>

          <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1, mt: 1.5 }}>
            <AppButton variantType="ghost" size="small" onClick={handleResetFilters}>
              Đặt lại mặc định
            </AppButton>
            <AppButton variantType="secondary" size="small" onClick={() => setFiltersExpanded(false)}>
              Đóng bộ lọc
            </AppButton>
          </Box>
        </Paper>
      </Collapse>

      {isError && (
        <EmptyChartState
          title="Không thể tải dữ liệu báo cáo"
          description="Kiểm tra kết nối máy chủ rồi nhấn nút làm mới ở góc phải."
        />
      )}

      {/* =====================================================================
       * ADMIN MODE: SIDE-BY-SIDE MULTI-BRANCH COMPARISON (IMAGE 2 LAYOUT)
       * =================================================================== */}
      {isAdmin && adminViewTab === "compare" ? (
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12, lg: 6 }}>
            <BranchComparisonColumn
              slotLabel="Chi nhánh 1"
              selectedCinemaId={resolvedLeftCinemaId}
              cinemas={cinemaCatalog}
              onSelectCinema={(id) =>
                setCompareSelection((prev) => ({ ...prev, leftId: id }))
              }
              filters={effectiveAppliedFilters}
              isDark={isDark}
              accentStroke={primaryStroke}
            />
          </Grid>

          <Grid size={{ xs: 12, lg: 6 }}>
            <BranchComparisonColumn
              slotLabel="Chi nhánh 2"
              selectedCinemaId={resolvedRightCinemaId}
              cinemas={cinemaCatalog}
              onSelectCinema={(id) =>
                setCompareSelection((prev) => ({ ...prev, rightId: id }))
              }
              filters={effectiveAppliedFilters}
              isDark={isDark}
              accentStroke={secondaryStroke}
            />
          </Grid>
        </Grid>
      ) : isAdmin ? (
        /* =====================================================================
         * ADMIN MODE: SYSTEM-WIDE ALL-BRANCHES ANALYTICS (CHART-FIRST)
         * =================================================================== */
        <>
          {/* Row 1: Primary Trend Area Chart + All-Branches Donut Distribution */}
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, lg: 8 }}>
              <Paper
                elevation={0}
                sx={{
                  p: 2.5,
                  height: "100%",
                  borderRadius: "8px",
                  border: "1px solid",
                  borderColor: "divider",
                  bgcolor: "background.paper",
                }}
              >
                <Box
                  sx={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: 1.5,
                    mb: 2.25,
                  }}
                >
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
                    <Box sx={{ color: "var(--cz-brand-blue)", display: "inline-flex", flexShrink: 0 }}>
                      <IconBarChart size={20} />
                    </Box>
                    <Box>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                        {chartMetric === "revenue"
                          ? "Xu hướng doanh thu toàn hệ thống"
                          : "Xu hướng vé bán ra toàn hệ thống"}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {formatDisplayDate(appliedFilters.startDate)} – {formatDisplayDate(appliedFilters.endDate)} • {allBranches.length} chi nhánh
                      </Typography>
                    </Box>
                  </Box>

                  <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                    {isLoading ? (
                      <Skeleton variant="text" width={120} height={28} />
                    ) : (
                      <Box sx={{ textAlign: "right" }}>
                        <Typography
                          variant="h6"
                          className="tabular-nums"
                          sx={{ fontWeight: 800, lineHeight: 1.15 }}
                        >
                          {chartMetric === "revenue"
                            ? `${formatCurrency(summary?.totalRevenue)} đ`
                            : `${formatNumber(summary?.totalTicketsSold)} vé`}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" className="tabular-nums">
                          {formatNumber(summary?.totalPaidBookings)} đơn thanh toán
                        </Typography>
                      </Box>
                    )}

                    <Box
                      sx={{
                        display: "inline-flex",
                        p: 0.3,
                        borderRadius: "6px",
                        bgcolor: "background.default",
                        border: "1px solid",
                        borderColor: "divider",
                      }}
                    >
                      {(
                        [
                          { id: "revenue", label: "Doanh thu" },
                          { id: "tickets", label: "Số vé" },
                        ] as const
                      ).map((tab) => {
                        const active = chartMetric === tab.id;
                        return (
                          <Box
                            key={tab.id}
                            component="button"
                            type="button"
                            onClick={() => setChartMetric(tab.id)}
                            sx={{
                              border: 0,
                              cursor: "pointer",
                              px: 1.25,
                              py: 0.45,
                              borderRadius: "5px",
                              fontSize: "0.74rem",
                              fontWeight: 700,
                              bgcolor: active ? "background.paper" : "transparent",
                              color: active ? "var(--cz-brand-blue)" : "text.secondary",
                            }}
                          >
                            {tab.label}
                          </Box>
                        );
                      })}
                    </Box>
                  </Box>
                </Box>

                {isLoading ? (
                  <Skeleton variant="rounded" height={280} sx={{ borderRadius: "6px" }} />
                ) : chartData.length === 0 ? (
                  <EmptyChartState
                    title="Chưa có dữ liệu doanh thu trong kỳ"
                    description="Chọn khoảng ngày khác hoặc xóa bộ lọc để xem biểu đồ."
                    minHeight={280}
                  />
                ) : (
                  <Box sx={{ height: 280 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData} margin={{ top: 8, right: 10, left: -8, bottom: 0 }}>
                        <defs>
                          <linearGradient id={overviewGradId} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={primaryStroke} stopOpacity={0.24} />
                            <stop offset="95%" stopColor={primaryStroke} stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke={isDark ? "rgba(255,255,255,0.07)" : "rgba(15,23,42,0.08)"}
                        />
                        <XAxis
                          dataKey="date"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 12, fill: isDark ? "#A1A1AA" : "#526277" }}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => formatCompactAxis(Number(v), chartMetric)}
                          tick={{ fontSize: 12, fill: isDark ? "#A1A1AA" : "#526277" }}
                        />
                        <Tooltip content={<TrendTooltip />} />
                        <Area
                          type="monotone"
                          dataKey={chartMetric}
                          stroke={primaryStroke}
                          strokeWidth={2.4}
                          fill={`url(#${overviewGradId})`}
                          isAnimationActive={false}
                          activeDot={{ r: 5.5, fill: "#FF5E6A", stroke: "#FFFFFF", strokeWidth: 2 }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </Box>
                )}
              </Paper>
            </Grid>

            {/* Right: Donut Breakdown Across ALL Cinema Branches */}
            <Grid size={{ xs: 12, lg: 4 }}>
              <Paper
                elevation={0}
                sx={{
                  p: 2.5,
                  height: "100%",
                  borderRadius: "8px",
                  border: "1px solid",
                  borderColor: "divider",
                  bgcolor: "background.paper",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.15, mb: 2 }}>
                  <Box sx={{ color: "var(--cz-brand-blue)", display: "inline-flex", flexShrink: 0 }}>
                    <IconBuilding size={20} />
                  </Box>
                  <Box>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                      Tỷ trọng các chi nhánh
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Phân bổ doanh thu trên toàn hệ thống
                    </Typography>
                  </Box>
                </Box>

                {isLoading ? (
                  <Skeleton variant="rounded" height={260} sx={{ borderRadius: "6px" }} />
                ) : branchDonutData.length === 0 ? (
                  <EmptyChartState
                    title="Chưa có dữ liệu tỷ trọng rạp"
                    minHeight={260}
                  />
                ) : (
                  <Box sx={{ display: "flex", flexDirection: "column", gap: 1.75, flex: 1 }}>
                    <Box sx={{ height: 170 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={branchDonutData}
                            cx="50%"
                            cy="50%"
                            innerRadius={48}
                            outerRadius={76}
                            dataKey="value"
                            paddingAngle={2}
                            isAnimationActive={false}
                          >
                            {branchDonutData.map((entry) => (
                              <Cell key={entry.id} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip content={<DonutTooltip />} />
                        </PieChart>
                      </ResponsiveContainer>
                    </Box>

                    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.9 }}>
                      {branchDonutData.map((entry) => (
                        <Box
                          key={entry.id}
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 1.25,
                          }}
                        >
                          <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
                            <Box
                              sx={{
                                width: 8,
                                height: 8,
                                borderRadius: "50%",
                                bgcolor: entry.color,
                                flexShrink: 0,
                              }}
                            />
                            <Typography variant="caption" sx={{ fontWeight: 600 }} noWrap>
                              {entry.name}
                            </Typography>
                          </Box>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            className="tabular-nums"
                            sx={{ fontWeight: 700, flexShrink: 0 }}
                          >
                            {entry.percentLabel}
                          </Typography>
                        </Box>
                      ))}
                    </Box>
                  </Box>
                )}
              </Paper>
            </Grid>
          </Grid>

          {/* Row 2: Branch-by-Branch Bar Comparison + Top Movies Across All Branches */}
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, lg: 7 }}>
              <Paper
                elevation={0}
                sx={{
                  p: 2.5,
                  height: "100%",
                  borderRadius: "8px",
                  border: "1px solid",
                  borderColor: "divider",
                  bgcolor: "background.paper",
                }}
              >
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1.5,
                    mb: 2,
                  }}
                >
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1.15 }}>
                    <Box sx={{ color: "var(--cz-brand-blue)", display: "inline-flex", flexShrink: 0 }}>
                      <IconBarChart size={20} />
                    </Box>
                    <Box>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                        Biểu đồ so sánh doanh thu từng chi nhánh
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Xếp hạng theo doanh thu trong kỳ lọc
                      </Typography>
                    </Box>
                  </Box>

                  {allBranches.length >= 2 && (
                    <Box
                      component="button"
                      type="button"
                      onClick={() => setAdminViewTab("compare")}
                      sx={{
                        border: "1px solid",
                        borderColor: "divider",
                        bgcolor: "background.default",
                        color: "var(--cz-brand-blue)",
                        borderRadius: "6px",
                        px: 1.35,
                        py: 0.6,
                        fontSize: "0.75rem",
                        fontWeight: 700,
                        cursor: "pointer",
                        "&:hover": { borderColor: "var(--cz-brand-blue)" },
                      }}
                    >
                      So sánh 2 chi nhánh
                    </Box>
                  )}
                </Box>

                {isLoading ? (
                  <Skeleton variant="rounded" height={240} sx={{ borderRadius: "6px" }} />
                ) : branchBarComparison.length === 0 ? (
                  <EmptyChartState title="Chưa có dữ liệu chi nhánh" minHeight={240} />
                ) : (
                  <Box sx={{ height: 240 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={branchBarComparison}
                        margin={{ top: 6, right: 8, left: -8, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke={isDark ? "rgba(255,255,255,0.07)" : "rgba(15,23,42,0.08)"}
                        />
                        <XAxis
                          dataKey="name"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 11, fill: isDark ? "#A1A1AA" : "#526277" }}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => formatCompactAxis(Number(v), "revenue")}
                          tick={{ fontSize: 11, fill: isDark ? "#A1A1AA" : "#526277" }}
                        />
                        <Tooltip content={<TrendTooltip titlePrefix="" />} />
                        <Bar dataKey="revenue" radius={[5, 5, 0, 0]} maxBarSize={42} isAnimationActive={false}>
                          {branchBarComparison.map((entry, idx) => (
                            <Cell key={`branch-bar-${idx}`} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </Box>
                )}
              </Paper>
            </Grid>

            {/* Right: Top Movies Across All Branches */}
            <Grid size={{ xs: 12, lg: 5 }}>
              <Paper
                elevation={0}
                sx={{
                  p: 2.5,
                  height: "100%",
                  borderRadius: "8px",
                  border: "1px solid",
                  borderColor: "divider",
                  bgcolor: "background.paper",
                }}
              >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.15, mb: 2 }}>
                  <Box sx={{ color: "var(--cz-accent)", display: "inline-flex", flexShrink: 0 }}>
                    <IconFilm size={20} />
                  </Box>
                  <Box>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                      Top phim toàn hệ thống
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Doanh thu và lượng vé bán ra theo phim
                    </Typography>
                  </Box>
                </Box>

                {isLoading ? (
                  <Skeleton variant="rounded" height={240} sx={{ borderRadius: "6px" }} />
                ) : topMovies.length === 0 ? (
                  <EmptyChartState title="Chưa có dữ liệu phim" minHeight={240} />
                ) : (
                  <Box sx={{ display: "flex", flexDirection: "column", gap: 1.35 }}>
                    {topMovies.map((movie, idx) => {
                      const topRev = Number(topMovies[0]?.totalRevenue ?? 0);
                      const rev = Number(movie.totalRevenue ?? 0);
                      const pct = topRev > 0 ? Math.max(6, Math.round((rev / topRev) * 100)) : 0;

                      return (
                        <Box key={movie.movieId} sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
                          <Box
                            sx={{
                              width: 30,
                              height: 42,
                              borderRadius: "4px",
                              overflow: "hidden",
                              border: "1px solid",
                              borderColor: "divider",
                              bgcolor: "background.default",
                              flexShrink: 0,
                            }}
                          >
                            <img
                              src={resolvePosterUrl(movie.posterUrl)}
                              alt={movie.movieTitle}
                              style={{ width: "100%", height: "100%", objectFit: "cover" }}
                              loading="lazy"
                              onError={(e) => handleImageError(e, POSTER_PLACEHOLDER)}
                            />
                          </Box>

                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
                              <Typography variant="caption" sx={{ fontWeight: 700 }} noWrap>
                                {movie.movieTitle}
                              </Typography>
                              <Typography
                                variant="caption"
                                className="tabular-nums"
                                sx={{ fontWeight: 800, flexShrink: 0 }}
                              >
                                {formatCurrency(rev)} đ
                              </Typography>
                            </Box>
                            <Box
                              sx={{
                                mt: 0.5,
                                height: 5,
                                borderRadius: "99px",
                                bgcolor: "background.default",
                                overflow: "hidden",
                              }}
                            >
                              <Box
                                sx={{
                                  width: `${pct}%`,
                                  height: "100%",
                                  borderRadius: "99px",
                                  bgcolor: idx === 0 ? "#FF5E6A" : primaryStroke,
                                }}
                              />
                            </Box>
                            <Typography variant="caption" color="text.secondary" className="tabular-nums" sx={{ fontSize: "0.7rem" }}>
                              {formatNumber(movie.totalTicketsSold)} vé • {formatNumber(movie.totalPaidBookings)} đơn
                            </Typography>
                          </Box>
                        </Box>
                      );
                    })}
                  </Box>
                )}
              </Paper>
            </Grid>
          </Grid>

          {/* Row 3: Detailed All-Branches Performance Table */}
          <Paper
            elevation={0}
            sx={{
              borderRadius: "8px",
              border: "1px solid",
              borderColor: "divider",
              bgcolor: "background.paper",
              overflow: "hidden",
            }}
          >
            <Box
              sx={{
                px: 2.5,
                py: 1.75,
                borderBottom: "1px solid",
                borderColor: "divider",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 1.5,
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.15 }}>
                <Box sx={{ color: "var(--cz-brand-blue)", display: "inline-flex", flexShrink: 0 }}>
                  <IconBuilding size={20} />
                </Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  Chi tiết toàn bộ các chi nhánh ({allBranches.length})
                </Typography>
              </Box>
              <Typography variant="caption" color="text.secondary">
                Nhấn &ldquo;So sánh&rdquo; để xem biểu đồ chi tiết 2 chi nhánh cạnh nhau
              </Typography>
            </Box>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse">
                <thead>
                  <tr className="border-b border-[var(--cz-border)] bg-[var(--cz-elevated)] text-left text-xs font-bold text-[var(--cz-text-muted)]">
                    <th className="px-4 py-3">Chi nhánh</th>
                    <th className="px-4 py-3">Tỷ trọng doanh thu</th>
                    <th className="px-4 py-3 text-right">Doanh thu</th>
                    <th className="px-4 py-3 text-right">Vé đã bán</th>
                    <th className="px-4 py-3 text-right">Đơn thanh toán</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-sm text-[var(--cz-text-muted)]">
                        Đang tải số liệu các chi nhánh...
                      </td>
                    </tr>
                  ) : allBranches.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-sm text-[var(--cz-text-muted)]">
                        Chưa có chi nhánh nào trong hệ thống.
                      </td>
                    </tr>
                  ) : (
                    allBranches.map((branch, idx) => {
                      const barPct =
                        maxBranchRevenue > 0
                          ? Math.max(branch.totalRevenue > 0 ? 4 : 0, Math.round((branch.totalRevenue / maxBranchRevenue) * 100))
                          : 0;
                      const dotColor = DONUT_COLORS[idx % DONUT_COLORS.length];

                      return (
                        <tr
                          key={branch.cinemaId}
                          className="border-t border-[var(--cz-border)] transition-colors hover:bg-[var(--cz-elevated)]/50"
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <img
                                src={resolveCinemaImageUrl(branch.cinemaImageUrl)}
                                alt={branch.cinemaName}
                                className="h-9 w-12 shrink-0 rounded-[5px] border border-[var(--cz-border)] object-cover"
                                loading="lazy"
                                onError={(e) => handleImageError(e, CINEMA_PLACEHOLDER)}
                              />
                              <div className="min-w-0">
                                <div className="truncate text-sm font-bold text-[var(--cz-text)]">
                                  {branch.cinemaName}
                                </div>
                                <div className="text-xs text-[var(--cz-text-muted)]">
                                  Mã rạp #{branch.cinemaId}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <div className="h-2 w-36 overflow-hidden rounded-full bg-[var(--cz-elevated)]">
                                <div
                                  className="h-full rounded-full"
                                  style={{ width: `${barPct}%`, backgroundColor: dotColor }}
                                />
                              </div>
                              <span className="text-xs font-bold text-[var(--cz-text-muted)] tabular-nums">
                                {branch.revenueSharePercent.toFixed(1)}%
                              </span>
                            </div>
                          </td>

                          <td className="px-4 py-3 text-right text-sm font-extrabold text-[var(--cz-text)] tabular-nums">
                            {formatCurrency(branch.totalRevenue)} đ
                          </td>

                          <td className="px-4 py-3 text-right text-sm font-semibold text-[var(--cz-text)] tabular-nums">
                            {formatNumber(branch.totalTicketsSold)}
                          </td>

                          <td className="px-4 py-3 text-right text-sm font-semibold text-[var(--cz-text-muted)] tabular-nums">
                            {formatNumber(branch.totalPaidBookings)}
                          </td>

                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleCompareBranch(branch.cinemaId)}
                              className="rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-3 py-1.5 text-xs font-bold text-[var(--cz-text)] transition hover:border-[var(--cz-brand-blue)] hover:text-[var(--cz-brand-blue)]"
                            >
                              So sánh
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Paper>
        </>
      ) : (
        /* =====================================================================
         * MANAGER MODE: SINGLE MANAGED BRANCH (CHART-FIRST, NO CLICHÉ 4-KPI ROW)
         * =================================================================== */
        <BranchComparisonColumn
          slotLabel={managerCinemaName}
          selectedCinemaId={managerCinemaId}
          cinemas={
            managerCinemaId !== null
              ? [{ id: managerCinemaId, name: managerCinemaName }]
              : []
          }
          filters={effectiveAppliedFilters}
          isDark={isDark}
          accentStroke={primaryStroke}
        />
      )}
    </Box>
  );
}
