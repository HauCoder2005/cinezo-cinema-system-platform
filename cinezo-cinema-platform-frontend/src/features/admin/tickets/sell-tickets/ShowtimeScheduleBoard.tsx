"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Building2,
  Calendar,
  Clock,
  Eye,
  EyeOff,
  Film,
} from "lucide-react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import FormControl from "@mui/material/FormControl";
import AppButton from "@/components/common/AppButton";
import ResilientImage from "@/components/common/ResilientImage";
import type { ICinema } from "@/types/data/cinema/type";
import type {
  IMovieShowtimeGroup,
  IShowtimePublic,
} from "@/types/data/showtime-public/type";

export interface SelectedShowtimeContext {
  showtime: IShowtimePublic;
  movieId: number;
  movieTitle: string;
  coverUrl: string | null;
}

interface ShowtimeScheduleBoardProps {
  isAdmin: boolean;
  cinemas: ICinema[];
  selectedCinemaId: number | null;
  lockedCinemaName?: string;
  onCinemaChange: (cinemaId: number) => void;
  selectedDate: string;
  todayKey: string;
  onDateChange: (dateKey: string) => void;
  movieGroups: IMovieShowtimeGroup[];
  isLoading: boolean;
  selectedContext: SelectedShowtimeContext | null;
  onSelectShowtime: (context: SelectedShowtimeContext) => void;
}

const WEEKDAY_LABELS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"] as const;

export function toLocalDateKey(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function buildQuickDates(todayKey: string, days = 7) {
  const [y, m, d] = todayKey.split("-").map(Number);
  const base = new Date(y, (m || 1) - 1, d || 1);

  return Array.from({ length: days }, (_, offset) => {
    const dt = new Date(base);
    dt.setDate(base.getDate() + offset);
    const key = toLocalDateKey(dt);
    const ddmm = `${String(dt.getDate()).padStart(2, "0")}/${String(
      dt.getMonth() + 1,
    ).padStart(2, "0")}`;
    const label =
      offset === 0
        ? `Hôm nay (${ddmm})`
        : offset === 1
          ? `Ngày mai (${ddmm})`
          : `${WEEKDAY_LABELS[dt.getDay()]} (${ddmm})`;
    return { key, label };
  });
}

function parseStartTimeMinutes(startTime: string): number | null {
  const match = startTime.match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function isShowtimePast(
  startTime: string,
  selectedDate: string,
  todayKey: string,
): boolean {
  if (selectedDate !== todayKey) return selectedDate < todayKey;
  const slotMinutes = parseStartTimeMinutes(startTime);
  if (slotMinutes == null) return false;
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return slotMinutes < nowMinutes - 15;
}

function formatPriceShort(price: number): string {
  if (!price) return "";
  if (price >= 1000 && price % 1000 === 0) return `${price / 1000}k`;
  return `${price.toLocaleString("vi-VN")}đ`;
}

const compactSelectSx = {
  height: 40,
  borderRadius: "6px",
  bgcolor: "background.default",
  fontSize: "0.875rem",
  fontWeight: 600,
  "& .MuiOutlinedInput-notchedOutline": {
    borderColor: "divider",
  },
  "&:hover .MuiOutlinedInput-notchedOutline": {
    borderColor: "primary.main",
  },
  "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
    borderColor: "primary.main",
    borderWidth: "1px",
  },
};

export default function ShowtimeScheduleBoard({
  isAdmin,
  cinemas,
  selectedCinemaId,
  lockedCinemaName,
  onCinemaChange,
  selectedDate,
  todayKey,
  onDateChange,
  movieGroups,
  isLoading,
  selectedContext,
  onSelectShowtime,
}: ShowtimeScheduleBoardProps) {
  const [selectedMovieId, setSelectedMovieId] = useState<number | null>(null);
  const [hidePastShowtimes, setHidePastShowtimes] = useState(true);

  const quickDates = useMemo(() => buildQuickDates(todayKey, 7), [todayKey]);
  const isToday = selectedDate === todayKey;
  const isCustomDate = !quickDates.some((d) => d.key === selectedDate);

  const activeCinemaName = useMemo(() => {
    if (!isAdmin && lockedCinemaName) return lockedCinemaName;
    return (
      cinemas.find((c) => c.id === selectedCinemaId)?.name ||
      lockedCinemaName ||
      "Chưa chọn rạp"
    );
  }, [cinemas, isAdmin, lockedCinemaName, selectedCinemaId]);

  const availableMovieGroups = useMemo(() => {
    return movieGroups
      .map((group) => {
        const slots = (group.showtimes ?? []).map((st) => ({
          showtime: st,
          isPast: isShowtimePast(st.startTime, selectedDate, todayKey),
        }));
        const visibleSlots =
          isToday && hidePastShowtimes ? slots.filter((s) => !s.isPast) : slots;

        return {
          ...group,
          visibleSlots,
        };
      })
      .filter((group) => group.visibleSlots.length > 0);
  }, [hidePastShowtimes, isToday, movieGroups, selectedDate, todayKey]);

  const totalPastHiddenCount = useMemo(() => {
    if (!isToday || !hidePastShowtimes) return 0;
    return movieGroups.reduce(
      (sum, group) =>
        sum +
        (group.showtimes ?? []).filter((st) =>
          isShowtimePast(st.startTime, selectedDate, todayKey),
        ).length,
      0,
    );
  }, [hidePastShowtimes, isToday, movieGroups, selectedDate, todayKey]);

  const activeMovieGroup = useMemo(() => {
    if (availableMovieGroups.length === 0) return null;
    if (selectedMovieId != null) {
      const matched = availableMovieGroups.find(
        (g) => g.movieId === selectedMovieId,
      );
      if (matched) return matched;
    }
    return availableMovieGroups[0];
  }, [availableMovieGroups, selectedMovieId]);

  // Auto-select the first available showtime of the active movie so the seat map opens immediately
  useEffect(() => {
    if (!activeMovieGroup || activeMovieGroup.visibleSlots.length === 0) return;

    const currentStillValid =
      selectedContext &&
      selectedContext.movieId === activeMovieGroup.movieId &&
      activeMovieGroup.visibleSlots.some(
        (s) => s.showtime.id === selectedContext.showtime.id,
      );

    if (!currentStillValid) {
      onSelectShowtime({
        showtime: activeMovieGroup.visibleSlots[0].showtime,
        movieId: activeMovieGroup.movieId,
        movieTitle: activeMovieGroup.movieTitle,
        coverUrl: activeMovieGroup.coverUrl,
      });
    }
  }, [activeMovieGroup, onSelectShowtime, selectedContext]);

  const handleMovieChange = (nextMovieId: number) => {
    setSelectedMovieId(nextMovieId);
    const nextGroup = availableMovieGroups.find(
      (g) => g.movieId === nextMovieId,
    );
    if (nextGroup && nextGroup.visibleSlots.length > 0) {
      onSelectShowtime({
        showtime: nextGroup.visibleSlots[0].showtime,
        movieId: nextGroup.movieId,
        movieTitle: nextGroup.movieTitle,
        coverUrl: nextGroup.coverUrl,
      });
    }
  };

  const tomorrowKey = quickDates[1]?.key;

  return (
    <Paper
      elevation={0}
      sx={{
        p: 2,
        borderRadius: "6px",
        border: "1px solid",
        borderColor: "divider",
        bgcolor: "background.paper",
        mb: 2.5,
      }}
    >
      {/* Row 1: Compact Selections (Cinema, Date, Movie with live showtimes) */}
      <Grid container spacing={1.5} alignItems="flex-end">
        {/* 1. Rạp */}
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 0.5,
              fontWeight: 700,
              textTransform: "uppercase",
              mb: 0.5,
            }}
          >
            <Building2 size={12} />
            Rạp chiếu
          </Typography>
          {isAdmin && cinemas.length > 0 ? (
            <FormControl fullWidth size="small">
              <Select
                value={selectedCinemaId ?? ""}
                onChange={(e) => {
                  setSelectedMovieId(null);
                  onCinemaChange(Number(e.target.value));
                }}
                sx={compactSelectSx}
              >
                {cinemas.map((cinema) => (
                  <MenuItem key={cinema.id} value={cinema.id}>
                    {cinema.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          ) : (
            <Box
              sx={{
                height: 40,
                px: 1.5,
                borderRadius: "6px",
                border: "1px solid",
                borderColor: "divider",
                bgcolor: "background.default",
                display: "flex",
                alignItems: "center",
              }}
            >
              <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>
                {activeCinemaName}
              </Typography>
            </Box>
          )}
        </Grid>

        {/* 2. Ngày chiếu (mặc định Hôm nay + 7 ngày kế tiếp) */}
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 0.5,
              fontWeight: 700,
              textTransform: "uppercase",
              mb: 0.5,
            }}
          >
            <Calendar size={12} />
            Ngày chiếu
          </Typography>
          <Box sx={{ display: "flex", gap: 0.75 }}>
            <FormControl fullWidth size="small">
              <Select
                value={isCustomDate ? "__custom__" : selectedDate}
                onChange={(e) => {
                  const val = String(e.target.value);
                  if (val !== "__custom__") {
                    setSelectedMovieId(null);
                    onDateChange(val);
                  }
                }}
                sx={compactSelectSx}
              >
                {quickDates.map((d) => (
                  <MenuItem key={d.key} value={d.key}>
                    {d.label}
                  </MenuItem>
                ))}
                {isCustomDate && (
                  <MenuItem value="__custom__">{selectedDate}</MenuItem>
                )}
              </Select>
            </FormControl>

            <Box
              component="label"
              title="Chọn ngày khác"
              sx={{
                width: 40,
                height: 40,
                flexShrink: 0,
                borderRadius: "6px",
                border: "1px solid",
                borderColor: isCustomDate ? "primary.main" : "divider",
                bgcolor: "background.default",
                color: isCustomDate ? "primary.main" : "text.secondary",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                position: "relative",
                "&:hover": { borderColor: "primary.main", color: "primary.main" },
              }}
            >
              <Calendar size={16} />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) {
                    setSelectedMovieId(null);
                    onDateChange(e.target.value);
                  }
                }}
                style={{
                  position: "absolute",
                  inset: 0,
                  opacity: 0,
                  cursor: "pointer",
                }}
              />
            </Box>
          </Box>
        </Grid>

        {/* 3. Chọn Phim (chỉ hiện các phim có lịch chiếu trong ngày) */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              mb: 0.5,
            }}
          >
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 0.5,
                fontWeight: 700,
                textTransform: "uppercase",
              }}
            >
              <Film size={12} />
              Phim có lịch ({availableMovieGroups.length})
            </Typography>

            {isToday && (
              <Box
                component="button"
                type="button"
                onClick={() => setHidePastShowtimes((prev) => !prev)}
                sx={{
                  border: "none",
                  background: "transparent",
                  p: 0,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 0.5,
                  color: hidePastShowtimes ? "primary.main" : "text.secondary",
                  fontSize: "0.72rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {hidePastShowtimes ? <EyeOff size={13} /> : <Eye size={13} />}
                <span>
                  {hidePastShowtimes
                    ? `Đang ẩn suất đã qua${totalPastHiddenCount > 0 ? ` (${totalPastHiddenCount})` : ""}`
                    : "Đang hiện tất cả suất"}
                </span>
              </Box>
            )}
          </Box>

          <FormControl fullWidth size="small" disabled={isLoading || availableMovieGroups.length === 0}>
            <Select
              value={activeMovieGroup?.movieId ?? ""}
              displayEmpty
              onChange={(e) => handleMovieChange(Number(e.target.value))}
              sx={compactSelectSx}
              renderValue={(val) => {
                if (isLoading) return "Đang tải lịch chiếu...";
                const found = availableMovieGroups.find(
                  (g) => g.movieId === Number(val),
                );
                if (!found) return "Không có phim có suất chiếu trong ngày này";
                return (
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>
                      {found.movieTitle}
                    </Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ flexShrink: 0 }}
                    >
                      ({found.visibleSlots.length} suất)
                    </Typography>
                  </Box>
                );
              }}
            >
              {availableMovieGroups.map((group) => (
                <MenuItem key={group.movieId} value={group.movieId}>
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 1.5,
                      width: "100%",
                    }}
                  >
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, minWidth: 0 }}>
                      <Box
                        sx={{
                          width: 26,
                          height: 36,
                          borderRadius: "3px",
                          overflow: "hidden",
                          flexShrink: 0,
                          border: "1px solid",
                          borderColor: "divider",
                        }}
                      >
                        <ResilientImage
                          src={group.coverUrl}
                          alt={group.movieTitle}
                          className="h-full w-full object-cover"
                        />
                      </Box>
                      <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>
                        {group.movieTitle}
                      </Typography>
                    </Box>
                    <Typography
                      variant="caption"
                      color="primary.main"
                      sx={{ fontWeight: 700, flexShrink: 0 }}
                    >
                      {group.visibleSlots.length} suất
                    </Typography>
                  </Box>
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>
      </Grid>

      {/* Row 2: Compact Showtime Slot Pills for the selected movie */}
      <Box
        sx={{
          mt: 1.75,
          pt: 1.5,
          borderTop: "1px solid",
          borderColor: "divider",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 1,
        }}
      >
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{
            fontWeight: 700,
            textTransform: "uppercase",
            display: "inline-flex",
            alignItems: "center",
            gap: 0.5,
            mr: 0.5,
          }}
        >
          <Clock size={13} />
          Suất chiếu:
        </Typography>

        {isLoading ? (
          <Typography variant="caption" color="text.secondary">
            Đang tải khung giờ...
          </Typography>
        ) : !activeMovieGroup ? (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
            <Typography variant="caption" color="text.secondary">
              {totalPastHiddenCount > 0
                ? `Tất cả ${totalPastHiddenCount} suất hôm nay đã qua giờ.`
                : "Chưa có suất chiếu nào trong ngày này."}
            </Typography>
            {totalPastHiddenCount > 0 && (
              <AppButton
                size="small"
                variantType="outline"
                onClick={() => setHidePastShowtimes(false)}
                sx={{ height: 26, px: 1, fontSize: "0.72rem" }}
              >
                Hiện suất đã qua
              </AppButton>
            )}
            {isToday && tomorrowKey && (
              <AppButton
                size="small"
                variantType="primary"
                onClick={() => {
                  setSelectedMovieId(null);
                  onDateChange(tomorrowKey);
                }}
                sx={{ height: 26, px: 1, fontSize: "0.72rem" }}
              >
                Xem ngày mai
              </AppButton>
            )}
          </Box>
        ) : (
          activeMovieGroup.visibleSlots.map(({ showtime, isPast }) => {
            const isSelected = selectedContext?.showtime.id === showtime.id;
            return (
              <Box
                key={showtime.id}
                component="button"
                type="button"
                onClick={() =>
                  onSelectShowtime({
                    showtime,
                    movieId: activeMovieGroup.movieId,
                    movieTitle: activeMovieGroup.movieTitle,
                    coverUrl: activeMovieGroup.coverUrl,
                  })
                }
                sx={{
                  px: 1.5,
                  py: 0.6,
                  borderRadius: "5px",
                  border: "1px solid",
                  borderColor: isSelected ? "primary.main" : "divider",
                  bgcolor: isSelected ? "primary.main" : "background.default",
                  color: isSelected ? "#ffffff" : "text.primary",
                  opacity: isPast && !isSelected ? 0.55 : 1,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 0.75,
                  cursor: "pointer",
                  transition: "all 0.12s ease",
                  "&:hover": { borderColor: "primary.main" },
                }}
              >
                <Typography
                  variant="body2"
                  sx={{ fontWeight: 800, color: "inherit", lineHeight: 1 }}
                >
                  {showtime.startTime}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    opacity: isSelected ? 0.9 : 0.65,
                    color: "inherit",
                    lineHeight: 1,
                  }}
                >
                  {showtime.roomName}
                  {showtime.price ? ` · ${formatPriceShort(showtime.price)}` : ""}
                </Typography>
              </Box>
            );
          })
        )}
      </Box>
    </Paper>
  );
}
