"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Typography,
  Switch,
  FormControlLabel,
} from "@mui/material";
import AppDialog from "@/components/common/AppDialog";
import AppButton from "@/components/common/AppButton";
import AppInput from "@/components/common/AppInput";
import AppSelect from "@/components/common/AppSelect";
import AppLoader from "@/components/common/AppLoader";
import { AdminSection, AdminSectionBlock } from "@/components/common/AdminSection";
import SeatLayoutBuilder from "./SeatLayoutBuilder";
import { useUpdateSeatLayoutMutation, useUpdateRoomMutation } from "../room";
import { Room } from "../room";
import { notify } from "@/lib/notifications";

type SeatType = "STANDARD" | "VIP" | "COUPLE";

interface SeatPrices extends Record<string, number> {
  STANDARD: number;
  VIP: number;
  COUPLE: number;
}

const sleep = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const convertToUISeatLayout = (seatMap: any[]): any[] => {
  return seatMap.map((row) => {
    const seats = row.seats.map((seat: any) => ({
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

const convertToBackendSeatLayout = (layout: any[], prices: SeatPrices) => {
  return layout.map((row) => {
    const rowLabel = row.row;

    const seats = row.seats.map((seat: any) => {
      const number = seat.col;
      const seatType = seat.type || "STANDARD";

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

export default function RoomDetailModal({
  open,
  onClose,
  roomId,
  cinemaId,
}: RoomDetailModalProps) {
  const [isInitializing, setIsInitializing] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState("2D");

  // ✅ NEW: status state (0 | 1)
  const [status, setStatus] = useState<number>(1);

  const [seatLayout, setSeatLayout] = useState<string>("[]");
  const [initialSeatLayout, setInitialSeatLayout] = useState<string>("[]");

  const [totalSeats, setTotalSeats] = useState(0);
  const [hasChanges, setHasChanges] = useState(false);

  const [seatPrices, setSeatPrices] = useState<SeatPrices>({
    STANDARD: 60000,
    VIP: 90000,
    COUPLE: 150000,
  });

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

  // ================= FETCH ROOM =================
  useEffect(() => {
    if (open && roomId) {
      void loadRoomDetail();
    }
  }, [open, roomId, loadRoomDetail]);

  // ================= HANDLE CHANGE =================
  const initialSeatLayoutRef = useRef(initialSeatLayout);
  initialSeatLayoutRef.current = initialSeatLayout;

  const handleSeatChange = useCallback((layout: string, total: number) => {
    setSeatLayout(layout);
    setTotalSeats(total);
    setHasChanges(layout !== initialSeatLayoutRef.current);
  }, []);

  // ================= SAVE LAYOUT =================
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

  // ================= SAVE ROOM =================
  const handleSaveRoomInfo = () => {
    if (isInitializing) return;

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
          name,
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

  // ================= PARSE FOR BUILDER =================
  const parsedLayout = useMemo<any[]>(() => {
    try {
      return seatLayout && seatLayout !== "[]" ? JSON.parse(seatLayout) : [];
    } catch {
      return [];
    }
  }, [seatLayout]);

  const seatPriceLabels: Record<SeatType, string> = {
    STANDARD: "Ghế thường",
    VIP: "Ghế VIP",
    COUPLE: "Ghế đôi",
  };

  const actions = (
    <>
      <AppButton
        variantType="ghost"
        onClick={onClose}
        disabled={updateRoomMutation.isPending || updateSeatMutation.isPending}
      >
        Đóng
      </AppButton>
      <AppButton
        variantType="outline"
        onClick={handleSaveRoomInfo}
        loading={updateRoomMutation.isPending}
        disabled={isInitializing}
      >
        Lưu thông tin phòng
      </AppButton>
      <AppButton
        variantType="primary"
        onClick={handleSaveLayout}
        loading={updateSeatMutation.isPending}
        disabled={isInitializing}
      >
        Lưu sơ đồ ghế
      </AppButton>
    </>
  );

  return (
    <AppDialog
      open={open}
      onClose={
        updateRoomMutation.isPending || updateSeatMutation.isPending
          ? undefined
          : onClose
      }
      title={name ? `Chỉnh sửa phòng: ${name}` : "Chỉnh sửa phòng chiếu & sơ đồ ghế"}
      subtitle="Cấu hình thông tin phòng chiếu, thiết kế hàng ghế và giá cơ bản theo loại ghế."
      actions={actions}
      maxWidth={false}
      PaperProps={{
        sx: {
          width: "min(96vw, 1460px)",
          maxWidth: "none",
        },
      }}
    >
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "280px minmax(0, 1fr) 260px" },
          gap: 2.5,
          alignItems: "start",
        }}
      >
        {/* LEFT: ROOM SETTINGS */}
        <AdminSection>
          <AdminSectionBlock sx={{ py: 1.5 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Thông tin phòng
            </Typography>
          </AdminSectionBlock>
          <AdminSectionBlock noBorder>
            <Box display="flex" flexDirection="column" gap={2}>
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

              <FormControlLabel
                control={
                  <Switch
                    checked={status === 1}
                    onChange={(e) => setStatus(e.target.checked ? 1 : 0)}
                  />
                }
                label={status === 1 ? "Đang hoạt động" : "Tạm ngưng"}
              />
            </Box>
          </AdminSectionBlock>
        </AdminSection>

        {/* CENTER: SEAT LAYOUT BUILDER */}
        <Box sx={{ minWidth: 0, maxHeight: { lg: "66vh" }, overflowY: "auto", pr: { lg: 0.5 } }}>
          {isInitializing ? (
            <AdminSection sx={{ p: 4 }}>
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

        {/* RIGHT: SEAT PRICES & SUMMARY */}
        <AdminSection>
          <AdminSectionBlock sx={{ py: 1.5 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Giá vé theo loại ghế
            </Typography>
          </AdminSectionBlock>
          <AdminSectionBlock noBorder>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              {(["STANDARD", "VIP", "COUPLE"] as SeatType[]).map((seatType) => (
                <AppInput
                  key={seatType}
                  size="small"
                  type="number"
                  label={seatPriceLabels[seatType]}
                  value={seatPrices[seatType]}
                  onChange={(e) =>
                    setSeatPrices({
                      ...seatPrices,
                      [seatType]: Number(e.target.value),
                    })
                  }
                  endAdornment={
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                      VNĐ
                    </Typography>
                  }
                  InputLabelProps={{ shrink: true }}
                />
              ))}

              <Box
                sx={{
                  mt: 0.5,
                  p: 1.75,
                  borderRadius: "6px",
                  border: "1px solid",
                  borderColor: "divider",
                  bgcolor: "background.default",
                }}
              >
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                  Tổng số ghế
                </Typography>
                <Typography
                  variant="h4"
                  className="tabular-nums"
                  sx={{ fontWeight: 800, color: "primary.main", mt: 0.25 }}
                >
                  {totalSeats}
                </Typography>
              </Box>
            </Box>
          </AdminSectionBlock>
        </AdminSection>
      </Box>
    </AppDialog>
  );
}
