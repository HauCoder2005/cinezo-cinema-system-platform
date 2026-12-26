"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, Typography, Switch } from "@mui/material";
import AppDialog from "@/components/common/AppDialog";
import AppButton from "@/components/common/AppButton";
import AppInput from "@/components/common/AppInput";
import AppSelect from "@/components/common/AppSelect";
import AppLoader from "@/components/common/AppLoader";
import AppStatusBadge from "@/components/common/AppStatusBadge";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";
import SeatLayoutBuilder from "./SeatLayoutBuilder";
import { useUpdateSeatLayoutMutation, useUpdateRoomMutation, Room } from "../room";
import { notify } from "@/lib/notifications";

type SeatType = "STANDARD" | "VIP" | "COUPLE";

interface SeatPrices extends Record<string, number> {
  STANDARD: number;
  VIP: number;
  COUPLE: number;
}

const DEFAULT_SEAT_PRICES: SeatPrices = {
  STANDARD: 60000,
  VIP: 90000,
  COUPLE: 150000,
};

const sleep = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const convertToUISeatLayout = (seatMap: any[]): any[] => {
  return seatMap.map((row) => {
    const seats = (row.seats || []).map((seat: any) => ({
      col: seat.number,
      type: seat.type || "STANDARD",
    }));

    return {
      row: row.rowLabel,
      type: row.seats?.[0]?.type || "STANDARD",
      seats,
    };
  });
};

const extractSeatPrices = (seatMap: any[]): SeatPrices => {
  const prices: SeatPrices = { ...DEFAULT_SEAT_PRICES };
  for (const row of seatMap) {
    for (const seat of row.seats || []) {
      const seatType = seat.type as SeatType | undefined;
      const price = Number(seat.price);
      if (
        seatType &&
        (seatType === "STANDARD" || seatType === "VIP" || seatType === "COUPLE") &&
        Number.isFinite(price) &&
        price > 0
      ) {
        prices[seatType] = price;
      }
    }
  }
  return prices;
};

const convertToBackendSeatLayout = (layout: any[], prices: SeatPrices) => {
  return layout.map((row) => {
    const rowLabel = row.row;

    const seats = row.seats.map((seat: any) => {
      const number = seat.col;
      const seatType = (seat.type || "STANDARD") as SeatType;

      return {
        id: null,
        number,
        code: `${rowLabel}${number}`,
        type: seatType,
        status: "AVAILABLE",
        price: prices[seatType],
      };
    });

    return {
      rowLabel,
      seats,
    };
  });
};

interface RoomDetailModalProps {
  open: boolean;
  onClose: () => void;
  roomId: number;
  cinemaId: number;
}

const roomTypes = ["2D", "3D", "IMAX", "4DX"];

const seatPriceMeta: Record<SeatType, { label: string; dotColor: string }> = {
  STANDARD: { label: "Ghế thường", dotColor: "var(--cz-seat-std-text)" },
  VIP: { label: "Ghế VIP", dotColor: "var(--cz-seat-vip-text)" },
  COUPLE: { label: "Ghế đôi", dotColor: "var(--cz-seat-couple-text)" },
};

export default function RoomDetailModal({
  open,
  onClose,
  roomId,
  cinemaId,
}: RoomDetailModalProps) {
  const [isInitializing, setIsInitializing] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState("2D");
  const [status, setStatus] = useState<number>(1);

  const [seatLayout, setSeatLayout] = useState<string>("[]");
  const [initialSeatLayout, setInitialSeatLayout] = useState<string>("[]");

  const [totalSeats, setTotalSeats] = useState(0);
  const [hasChanges, setHasChanges] = useState(false);
  const [seatPrices, setSeatPrices] = useState<SeatPrices>(DEFAULT_SEAT_PRICES);

  const updateSeatMutation = useUpdateSeatLayoutMutation();
  const updateRoomMutation = useUpdateRoomMutation();

  const loadRoomDetail = useCallback(async () => {
    if (!roomId) return;

    setIsInitializing(true);

    try {
      let room: any = null;

      for (let attempt = 0; attempt < 6; attempt += 1) {
        try {
          const response = await Room.api.get<any>({
            url: `/rooms/${roomId}`,
          });

          room =
            (response as any)?.data?.data || (response as any)?.data || null;

          if (room) break;
        } catch (error) {
          if (attempt === 5) throw error;
          await sleep(500);
        }
      }

      if (!room) return;

      setName(room.name || "");
      setType(room.type || "2D");
      setStatus(room.status ?? 1);
      setTotalSeats(room.totalSeats || 0);

      const rawLayout = room.seatLayout || "[]";

      let parsed: any[] = [];
      try {
        parsed = JSON.parse(rawLayout);
      } catch {
        parsed = [];
      }

      const uiLayout = convertToUISeatLayout(parsed);
      const uiString = JSON.stringify(uiLayout);

      setSeatPrices(extractSeatPrices(parsed));
      setSeatLayout(uiString);
      setInitialSeatLayout(uiString);
      setHasChanges(false);
    } catch (err) {
      console.error("Fetch room error:", err);
      notify.error("Không thể tải chi tiết phòng", {
        description: "Vui lòng thử lại sau ít giây.",
      });
    } finally {
      setIsInitializing(false);
    }
  }, [roomId]);

  useEffect(() => {
    if (open && roomId) {
      void loadRoomDetail();
    }
  }, [open, roomId, loadRoomDetail]);

  const initialSeatLayoutRef = useRef(initialSeatLayout);
  initialSeatLayoutRef.current = initialSeatLayout;

  const handleSeatChange = useCallback((layout: string, total: number) => {
    setSeatLayout(layout);
    setTotalSeats(total);
    setHasChanges(layout !== initialSeatLayoutRef.current);
  }, []);

  const handleSaveLayout = () => {
    if (isInitializing) return;

    const layoutToUse = hasChanges ? seatLayout : initialSeatLayout;

    let parsedLayout: any[] = [];
    try {
      parsedLayout = JSON.parse(layoutToUse);
    } catch {
      parsedLayout = [];
    }

    const seatMap = convertToBackendSeatLayout(parsedLayout, seatPrices);

    updateSeatMutation.mutate(
      {
        roomId,
        layout: JSON.stringify(seatMap),
        seatPrices,
        totalSeats,
      },
      {
        onSuccess: () => {
          notify.success("Đã lưu sơ đồ ghế.");
          setSeatLayout(layoutToUse);
          setInitialSeatLayout(layoutToUse);
          setHasChanges(false);
          void loadRoomDetail();
        },
        onError: () => {
          notify.error("Không thể lưu sơ đồ ghế. Vui lòng thử lại.");
        },
      },
    );
  };

  const handleSaveRoomInfo = () => {
    if (isInitializing) return;

    if (!name.trim()) {
      notify.error("Vui lòng nhập tên phòng chiếu.");
      return;
    }

    let parsedLayout: any[] = [];
    try {
      parsedLayout = JSON.parse(seatLayout);
    } catch {
      parsedLayout = [];
    }

    const seatMap = convertToBackendSeatLayout(parsedLayout, seatPrices);

    updateRoomMutation.mutate(
      {
        id: roomId,
        payload: {
          cinemaId,
          name: name.trim(),
          type,
          totalSeats,
          seatLayout: JSON.stringify(seatMap),
          status,
        },
      },
      {
        onSuccess: () => {
          notify.success("Đã cập nhật phòng chiếu.");
          void loadRoomDetail();
        },
        onError: (error: any) => {
          notify.error("Không thể cập nhật phòng chiếu.", {
            description: error?.message || "Unknown error",
          });
        },
      },
    );
  };

  const parsedLayout = useMemo<any[]>(() => {
    try {
      return seatLayout && seatLayout !== "[]" ? JSON.parse(seatLayout) : [];
    } catch {
      return [];
    }
  }, [seatLayout]);

  const isSaving = updateRoomMutation.isPending || updateSeatMutation.isPending;

  const actions = (
    <Box
      sx={{
        width: "100%",
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 1.5,
      }}
    >
      <Typography variant="caption" color="text.secondary">
        {hasChanges
          ? "Sơ đồ ghế có thay đổi chưa lưu."
          : `Tổng cộng ${totalSeats} ghế trong sơ đồ hiện tại.`}
      </Typography>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
        <AppButton variantType="ghost" onClick={onClose} disabled={isSaving}>
          Đóng
        </AppButton>
        <AppButton
          variantType="outline"
          onClick={handleSaveRoomInfo}
          loading={updateRoomMutation.isPending}
          disabled={isInitializing || updateSeatMutation.isPending}
        >
          Lưu thông tin phòng
        </AppButton>
        <AppButton
          variantType="primary"
          onClick={handleSaveLayout}
          loading={updateSeatMutation.isPending}
          disabled={isInitializing || updateRoomMutation.isPending}
        >
          Lưu sơ đồ ghế
        </AppButton>
      </Box>
    </Box>
  );

  return (
    <AppDialog
      open={open}
      onClose={isSaving ? undefined : onClose}
      title={name ? `Chỉnh sửa phòng: ${name}` : "Chỉnh sửa phòng chiếu & sơ đồ ghế"}
      subtitle="Cấu hình thông tin phòng chiếu, giá vé theo loại ghế và sơ đồ hàng ghế trực quan."
      actions={actions}
      maxWidth={false}
      PaperProps={{
        sx: {
          width: "min(96vw, 1380px)",
          maxWidth: "none",
          maxHeight: "92vh",
        },
      }}
    >
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
        {/* TOP STRIP: ROOM INFO + SEAT PRICING SIDE BY SIDE */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", lg: "5fr 7fr" },
            gap: 2,
            alignItems: "stretch",
          }}
        >
          {/* ROOM INFO CARD */}
          <AdminSection sx={{ display: "flex", flexDirection: "column" }}>
            <AdminSectionBlock
              sx={{
                py: 1.25,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 1,
              }}
            >
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Thông tin phòng
              </Typography>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <AppStatusBadge
                  status={status === 1 ? "success" : "neutral"}
                  label={status === 1 ? "HOẠT ĐỘNG" : "TẠM NGƯNG"}
                />
                <Switch
                  size="small"
                  checked={status === 1}
                  onChange={(e) => setStatus(e.target.checked ? 1 : 0)}
                  inputProps={{ "aria-label": "Trạng thái hoạt động phòng" }}
                />
              </Box>
            </AdminSectionBlock>
            <AdminSectionBlock noBorder sx={{ py: 2, flex: 1 }}>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", sm: "1fr 140px" },
                  gap: 2,
                }}
              >
                <AppInput
                  size="small"
                  label="Tên phòng"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  InputLabelProps={{ shrink: true }}
                />

                <AppSelect
                  size="small"
                  label="Loại phòng"
                  value={type}
                  onChange={(e) => setType(String(e.target.value))}
                  options={roomTypes.map((t) => ({ value: t, label: t }))}
                />
              </Box>
            </AdminSectionBlock>
          </AdminSection>

          {/* SEAT PRICING CARD */}
          <AdminSection sx={{ display: "flex", flexDirection: "column" }}>
            <AdminSectionBlock
              sx={{
                py: 1.25,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 1,
              }}
            >
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Giá vé cơ bản theo loại ghế
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Đơn vị: VNĐ / ghế
              </Typography>
            </AdminSectionBlock>
            <AdminSectionBlock noBorder sx={{ py: 2, flex: 1 }}>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" },
                  gap: 2,
                }}
              >
                {(["STANDARD", "VIP", "COUPLE"] as SeatType[]).map((seatType) => (
                  <AppInput
                    key={seatType}
                    size="small"
                    type="number"
                    label={seatPriceMeta[seatType].label}
                    value={seatPrices[seatType]}
                    onChange={(e) =>
                      setSeatPrices({
                        ...seatPrices,
                        [seatType]: Math.max(0, Number(e.target.value)),
                      })
                    }
                    startAdornment={
                      <Box
                        sx={{
                          width: 8,
                          height: 8,
                          borderRadius: "999px",
                          bgcolor: seatPriceMeta[seatType].dotColor,
                          flexShrink: 0,
                        }}
                      />
                    }
                    endAdornment={
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ fontWeight: 700 }}
                      >
                        đ
                      </Typography>
                    }
                    InputLabelProps={{ shrink: true }}
                  />
                ))}
              </Box>
            </AdminSectionBlock>
          </AdminSection>
        </Box>

        {/* FULL-WIDTH SEAT LAYOUT BUILDER */}
        <Box sx={{ minWidth: 0 }}>
          {isInitializing ? (
            <AdminSection sx={{ p: 5 }}>
              <AppLoader message="Đang đồng bộ dữ liệu phòng và danh sách ghế..." />
            </AdminSection>
          ) : (
            <SeatLayoutBuilder
              key={`${roomId}-${initialSeatLayout}`}
              initialLayout={parsedLayout}
              onChange={handleSeatChange}
            />
          )}
        </Box>
      </Box>
    </AppDialog>
  );
}
