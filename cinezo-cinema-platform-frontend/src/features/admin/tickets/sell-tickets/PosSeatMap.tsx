"use client";

import React, { useMemo } from "react";
import { IconReset, IconSeat } from "@/components/icons/CinezoIcons";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import AppButton from "@/components/common/AppButton";
import {
  CinemaAuditoriumMap,
  isSeatAvailable,
} from "@/components/common/CinemaSeatButton";
import type { ISeatMap } from "@/types/data/seat/type";
import type { SelectedShowtimeContext } from "./ShowtimeScheduleBoard";

interface PosSeatMapProps {
  selectedContext: SelectedShowtimeContext | null;
  seatMapData?: ISeatMap;
  isLoading: boolean;
  selectedSeats: string[];
  onToggleSeat: (_seatCode: string) => void;
  onClearSeats: () => void;
}

export default function PosSeatMap({
  selectedContext,
  seatMapData,
  isLoading,
  selectedSeats,
  onToggleSeat,
  onClearSeats,
}: PosSeatMapProps) {
  const stats = useMemo(() => {
    let total = 0;
    let available = 0;

    seatMapData?.seatMap?.forEach((row) => {
      row.seats?.forEach((seat) => {
        total += 1;
        if (isSeatAvailable(seat)) {
          available += 1;
        }
      });
    });

    return { total, available };
  }, [seatMapData]);

  return (
    <Paper
      elevation={0}
      sx={{
        p: { xs: 2, sm: 3 },
        borderRadius: "8px",
        border: "1px solid",
        borderColor: "divider",
        bgcolor: "background.paper",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        minHeight: 440,
      }}
    >
      {/* Header info bar */}
      <Box
        sx={{
          width: "100%",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1,
          mb: 2.5,
          pb: 1.5,
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Box sx={{ color: "var(--cz-brand-blue)", display: "inline-flex" }}>
            <IconSeat size={18} />
          </Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
            Sơ Đồ Ghế
            {selectedContext ? ` · ${selectedContext.showtime.roomName}` : ""}
          </Typography>
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          {selectedContext && stats.total > 0 && (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ fontWeight: 700 }}
            >
              Còn{" "}
              <Box
                component="span"
                sx={{ color: "success.main", fontWeight: 800 }}
              >
                {stats.available}
              </Box>{" "}
              / {stats.total} ghế trống
            </Typography>
          )}

          {selectedSeats.length > 0 && (
            <AppButton
              size="small"
              variantType="outline"
              startIcon={<IconReset size={13} />}
              onClick={onClearSeats}
              sx={{ height: 28, px: 1.25, fontSize: "0.75rem" }}
            >
              Bỏ chọn ({selectedSeats.length})
            </AppButton>
          )}
        </Box>
      </Box>

      {/* Seat Matrix */}
      {!selectedContext ? (
        <Box sx={{ py: 10, textAlign: "center" }}>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ fontWeight: 600 }}
          >
            Chọn một suất chiếu ở thanh phía trên để mở sơ đồ ghế.
          </Typography>
        </Box>
      ) : isLoading || !seatMapData?.seatMap?.length ? (
        <Box sx={{ py: 10, textAlign: "center" }}>
          <Typography variant="body2" color="text.secondary">
            Đang tải sơ đồ ghế...
          </Typography>
        </Box>
      ) : (
        <CinemaAuditoriumMap
          rows={seatMapData.seatMap}
          selectedSeats={selectedSeats}
          onToggleSeat={onToggleSeat}
          seatSize="sm"
        />
      )}
    </Paper>
  );
}
