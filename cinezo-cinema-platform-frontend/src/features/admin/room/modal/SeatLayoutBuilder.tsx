"use client";

import React, { useEffect, useMemo, useState } from "react";
import { LayoutGrid, Minus, Monitor, Plus, Trash2 } from "lucide-react";
import { Box, MenuItem, Select, Typography } from "@mui/material";

import AppButton from "@/components/common/AppButton";
import AppIconButton from "@/components/common/AppIconButton";
import { CinemaSeatIcon } from "@/components/common/cinema-seat/CinemaSeatIcon";
import type { CinemaSeatVariant } from "@/components/common/cinema-seat/types";
import { RowDTO, SEAT_PRESETS, SeatType } from "./seatPresets";

const seatTone: Record<
  SeatType,
  { bg: string; border: string; text: string; variant: CinemaSeatVariant }
> = {
  STANDARD: {
    bg: "var(--cz-seat-std-bg)",
    border: "var(--cz-seat-std-stroke)",
    text: "var(--cz-seat-std-text)",
    variant: "standard",
  },
  VIP: {
    bg: "var(--cz-seat-vip-bg)",
    border: "var(--cz-seat-vip-stroke)",
    text: "var(--cz-seat-vip-text)",
    variant: "vip",
  },
  COUPLE: {
    bg: "var(--cz-seat-couple-bg)",
    border: "var(--cz-seat-couple-stroke)",
    text: "var(--cz-seat-couple-text)",
    variant: "couple",
  },
};

const seatLabels: Record<SeatType, string> = {
  STANDARD: "Thường",
  VIP: "VIP",
  COUPLE: "Đôi",
};

function normalizeRows(inputRows: RowDTO[]): RowDTO[] {
  return inputRows.map((row, rIndex) => {
    const newRowLabel = String.fromCharCode(65 + rIndex);
    const rowType = (row.type || "STANDARD") as SeatType;

    return {
      ...row,
      row: newRowLabel,
      type: rowType,
      seats: row.seats.map((seat, cIndex) => ({
        ...seat,
        col: cIndex + 1,
        type: (seat.type || rowType) as SeatType,
      })),
    };
  });
}

export default function SeatLayoutBuilder({
  initialLayout,
  onChange,
}: {
  initialLayout: RowDTO[];
  onChange: (_layout: string, _total: number) => void;
}) {
  const [rows, setRows] = useState<RowDTO[]>(() =>
    normalizeRows(initialLayout || []),
  );
  const [presetValue, setPresetValue] = useState<string>("");

  useEffect(() => {
    const total = rows.reduce((sum, row) => sum + row.seats.length, 0);
    onChange(JSON.stringify(rows), total);
  }, [rows, onChange]);

  const addRow = () => {
    setRows((prev) => {
      const colCount =
        prev.find((r) => r.type !== "COUPLE")?.seats.length ||
        prev[0]?.seats.length ||
        10;

      const nextRow: RowDTO = {
        row: "",
        type: "STANDARD",
        seats: Array.from({ length: colCount }, (_, i) => ({
          col: i + 1,
          type: "STANDARD",
        })),
      };

      return normalizeRows([...prev, nextRow]);
    });
  };

  const removeRow = (index: number) => {
    setRows((prev) => normalizeRows(prev.filter((_, i) => i !== index)));
  };

  const changeRowType = (rowIndex: number, nextType: SeatType) => {
    setRows((prev) =>
      normalizeRows(
        prev.map((row, idx) => {
          if (idx !== rowIndex) return row;

          const currentCount = row.seats.length;
          let nextSeatCount = currentCount;

          if (row.type !== "COUPLE" && nextType === "COUPLE") {
            nextSeatCount = Math.max(1, Math.floor(currentCount / 2));
          } else if (row.type === "COUPLE" && nextType !== "COUPLE") {
            nextSeatCount = Math.max(1, currentCount * 2);
          }

          return {
            ...row,
            type: nextType,
            seats: Array.from({ length: nextSeatCount }, (_, i) => ({
              col: i + 1,
              type: nextType,
            })),
          };
        }),
      ),
    );
  };

  const addSeatToRow = (rowIndex: number) => {
    setRows((prev) =>
      normalizeRows(
        prev.map((row, idx) => {
          if (idx !== rowIndex) return row;
          return {
            ...row,
            seats: [
              ...row.seats,
              {
                col: row.seats.length + 1,
                type: row.type,
              },
            ],
          };
        }),
      ),
    );
  };

  const removeSeatFromRow = (rowIndex: number) => {
    setRows((prev) =>
      normalizeRows(
        prev.map((row, idx) => {
          if (idx !== rowIndex || row.seats.length <= 1) return row;
          return {
            ...row,
            seats: row.seats.slice(0, -1),
          };
        }),
      ),
    );
  };

  const applyPreset = (indexStr: string) => {
    const index = Number(indexStr);
    if (!Number.isFinite(index) || !SEAT_PRESETS[index]) return;
    const preset = SEAT_PRESETS[index].layout();
    setRows(normalizeRows(preset));
    setPresetValue("");
  };

  const summary = useMemo(() => {
    return rows.reduce(
      (acc, row) => {
        acc.total += row.seats.length;
        acc[row.type] += row.seats.length;
        return acc;
      },
      {
        STANDARD: 0,
        VIP: 0,
        COUPLE: 0,
        total: 0,
      },
    );
  }, [rows]);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {/* TOOLBAR */}
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
          borderRadius: "8px",
          border: "1px solid",
          borderColor: "divider",
          bgcolor: "background.default",
          px: 2,
          py: 1.5,
        }}
      >
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 1.25,
          }}
        >
          <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, mr: 0.5 }}>
            <LayoutGrid size={16} color="var(--cz-accent)" />
            <Typography
              variant="subtitle2"
              sx={{ fontWeight: 700, color: "text.primary", whiteSpace: "nowrap" }}
            >
              Sơ đồ ghế
            </Typography>
          </Box>

          <Select
            size="small"
            displayEmpty
            value={presetValue}
            onChange={(e) => applyPreset(String(e.target.value))}
            sx={{
              minWidth: 230,
              height: 36,
              borderRadius: "6px",
              bgcolor: "background.paper",
              color: "text.primary",
              fontWeight: 600,
              fontSize: "0.8125rem",
              "& .MuiOutlinedInput-notchedOutline": {
                borderColor: "divider",
              },
              "& .MuiSelect-select": {
                py: 0.75,
              },
            }}
          >
            <MenuItem disabled value="">
              Áp dụng mẫu sơ đồ...
            </MenuItem>
            {SEAT_PRESETS.map((preset, index) => (
              <MenuItem key={preset.name} value={String(index)}>
                {preset.name}
              </MenuItem>
            ))}
          </Select>

          <AppButton
            variantType="primary"
            size="small"
            startIcon={<Plus size={15} />}
            onClick={addRow}
            sx={{ height: 36, px: 1.75 }}
          >
            Thêm hàng
          </AppButton>
        </Box>

        {/* LIVE SUMMARY METRICS */}
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 1,
          }}
        >
          {[
            { label: "Hàng", value: rows.length, highlight: false },
            { label: "Thường", value: summary.STANDARD, highlight: false },
            { label: "VIP", value: summary.VIP, highlight: false },
            { label: "Đôi", value: summary.COUPLE, highlight: false },
            { label: "Tổng ghế", value: summary.total, highlight: true },
          ].map((item) => (
            <Box
              key={item.label}
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 0.75,
                borderRadius: "6px",
                border: "1px solid",
                borderColor: item.highlight ? "primary.main" : "divider",
                bgcolor: item.highlight ? "var(--cz-accent-soft)" : "background.paper",
                px: 1.25,
                py: 0.6,
              }}
            >
              <Typography
                variant="caption"
                sx={{
                  fontWeight: 600,
                  color: item.highlight ? "primary.main" : "text.secondary",
                  whiteSpace: "nowrap",
                }}
              >
                {item.label}:
              </Typography>
              <Typography
                variant="caption"
                className="tabular-nums"
                sx={{
                  fontWeight: 800,
                  fontSize: "0.8125rem",
                  color: item.highlight ? "primary.main" : "text.primary",
                }}
              >
                {item.value}
              </Typography>
            </Box>
          ))}
        </Box>
      </Box>

      {/* AUDITORIUM CANVAS */}
      <Box
        sx={{
          borderRadius: "8px",
          border: "1px solid",
          borderColor: "divider",
          bgcolor: "var(--cz-canvas)",
          p: { xs: 1.5, sm: 2.25 },
        }}
      >
        {/* SCREEN HEADER */}
        <Box
          sx={{
            mx: "auto",
            mb: 2.5,
            maxWidth: 520,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 0.75,
          }}
        >
          <Box
            sx={{
              width: "100%",
              height: 6,
              borderRadius: "999px",
              bgcolor: "primary.main",
              opacity: 0.85,
              boxShadow: "0 4px 18px rgba(244, 63, 94, 0.35)",
            }}
          />
          <Box
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 0.75,
              px: 1.5,
              py: 0.35,
              borderRadius: "999px",
              bgcolor: "var(--cz-accent-soft)",
              border: "1px solid",
              borderColor: "primary.main",
            }}
          >
            <Monitor size={13} color="var(--cz-accent)" />
            <Typography
              sx={{
                fontSize: "0.6875rem",
                letterSpacing: "0.18em",
                fontWeight: 800,
                textTransform: "uppercase",
                color: "primary.main",
              }}
            >
              Màn hình chiếu
            </Typography>
          </Box>
        </Box>

        {/* SEAT ROWS */}
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          {rows.map((row, rowIndex) => {
            const tone = seatTone[row.type];
            const isCouple = row.type === "COUPLE";

            return (
              <Box
                key={`${row.row}-${rowIndex}`}
                sx={{
                  display: "flex",
                  flexDirection: { xs: "column", md: "row" },
                  alignItems: { xs: "stretch", md: "center" },
                  gap: { xs: 1.25, md: 1.5 },
                  borderRadius: "8px",
                  border: "1px solid",
                  borderColor: "divider",
                  bgcolor: "background.paper",
                  px: 1.5,
                  py: 1,
                }}
              >
                {/* LEFT: ROW LABEL + TYPE + COUNT */}
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    flexShrink: 0,
                    width: { md: 218 },
                  }}
                >
                  <Box
                    sx={{
                      display: "inline-flex",
                      height: 32,
                      width: 32,
                      flexShrink: 0,
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: "6px",
                      border: "1px solid",
                      borderColor: "primary.main",
                      bgcolor: "var(--cz-accent-soft)",
                      fontSize: "0.875rem",
                      fontWeight: 800,
                      color: "primary.main",
                    }}
                  >
                    {row.row}
                  </Box>

                  <Select
                    size="small"
                    value={row.type}
                    onChange={(e) =>
                      changeRowType(rowIndex, e.target.value as SeatType)
                    }
                    sx={{
                      width: 102,
                      height: 32,
                      borderRadius: "6px",
                      bgcolor: "background.default",
                      color: "text.primary",
                      fontWeight: 700,
                      fontSize: "0.75rem",
                      "& .MuiSelect-select": {
                        py: 0.5,
                        px: 1.25,
                      },
                      "& .MuiOutlinedInput-notchedOutline": {
                        borderColor: "divider",
                      },
                    }}
                  >
                    <MenuItem value="STANDARD">Thường</MenuItem>
                    <MenuItem value="VIP">VIP</MenuItem>
                    <MenuItem value="COUPLE">Đôi</MenuItem>
                  </Select>

                  <Typography
                    variant="caption"
                    className="tabular-nums"
                    sx={{
                      minWidth: 56,
                      fontWeight: 700,
                      color: "text.secondary",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {row.seats.length} ghế
                  </Typography>
                </Box>

                {/* CENTER: SINGLE-LINE CENTERED SEAT STRIP */}
                <Box
                  sx={{
                    flex: 1,
                    minWidth: 0,
                    overflowX: "auto",
                    py: 0.25,
                  }}
                >
                  <Box
                    sx={{
                      display: "flex",
                      flexWrap: "nowrap",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 0.75,
                      width: "max-content",
                      minWidth: "100%",
                      px: 0.5,
                    }}
                  >
                    {row.seats.map((seat, seatIndex) => (
                      <Box
                        key={`${row.row}-${seat.col}-${seatIndex}`}
                        title={`Ghế ${row.row}${seat.col} (${seatLabels[row.type]})`}
                        sx={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <CinemaSeatIcon
                          variant={tone.variant}
                          state="available"
                          label={`${row.row}${seat.col}`}
                          width={isCouple ? 64 : 38}
                          height={34}
                        />
                      </Box>
                    ))}
                  </Box>
                </Box>

                {/* RIGHT: ROW CONTROLS */}
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: { xs: "flex-end", md: "flex-end" },
                    gap: 0.5,
                    flexShrink: 0,
                    pl: { md: 1 },
                    borderLeft: { md: "1px solid" },
                    borderColor: { md: "divider" },
                  }}
                >
                  <AppIconButton
                    title="Thêm 1 ghế"
                    onClick={() => addSeatToRow(rowIndex)}
                    sx={{
                      border: "1px solid",
                      borderColor: "divider",
                      bgcolor: "background.default",
                      color: "text.primary",
                      width: 30,
                      height: 30,
                    }}
                  >
                    <Plus size={15} />
                  </AppIconButton>

                  <AppIconButton
                    title="Bớt 1 ghế"
                    disabled={row.seats.length <= 1}
                    onClick={() => removeSeatFromRow(rowIndex)}
                    sx={{
                      border: "1px solid",
                      borderColor: "divider",
                      bgcolor: "background.default",
                      color: "text.primary",
                      width: 30,
                      height: 30,
                    }}
                  >
                    <Minus size={15} />
                  </AppIconButton>

                  <AppIconButton
                    title="Xóa hàng này"
                    color="error"
                    onClick={() => removeRow(rowIndex)}
                    sx={{
                      width: 30,
                      height: 30,
                    }}
                  >
                    <Trash2 size={15} />
                  </AppIconButton>
                </Box>
              </Box>
            );
          })}

          {rows.length === 0 ? (
            <Box
              sx={{
                borderRadius: "8px",
                border: "1px dashed",
                borderColor: "divider",
                bgcolor: "background.paper",
                px: 3,
                py: 5,
                textAlign: "center",
              }}
            >
              <Typography
                variant="subtitle1"
                sx={{ fontWeight: 700, color: "text.primary" }}
              >
                Chưa có sơ đồ ghế
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ mt: 0.75 }}
              >
                Chọn một mẫu sơ đồ ở thanh công cụ hoặc bấm &quot;Thêm hàng&quot; để bắt đầu thiết kế phòng chiếu.
              </Typography>
            </Box>
          ) : null}
        </Box>

        {/* LEGEND */}
        <Box
          sx={{
            mt: 2,
            pt: 1.5,
            borderTop: "1px solid",
            borderColor: "divider",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "center",
            gap: 1.5,
          }}
        >
          {(["STANDARD", "VIP", "COUPLE"] as SeatType[]).map((type) => (
            <Box
              key={type}
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 0.75,
                borderRadius: "6px",
                border: `1px solid ${seatTone[type].border}`,
                bgcolor: seatTone[type].bg,
                px: 1.25,
                py: 0.5,
              }}
            >
              <Box
                sx={{
                  height: 8,
                  width: 8,
                  borderRadius: "999px",
                  bgcolor: seatTone[type].text,
                }}
              />
              <Typography
                variant="caption"
                className="tabular-nums"
                sx={{
                  fontWeight: 700,
                  color: seatTone[type].text,
                }}
              >
                Ghế {seatLabels[type]}: {summary[type]}
              </Typography>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
