"use client";

import React, { useState } from "react";
import { CreditCard, Printer, QrCode } from "lucide-react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Divider from "@mui/material/Divider";
import AppButton from "@/components/common/AppButton";
import type { IComboItem } from "@/types/data/combo/type";
import type { SelectedShowtimeContext } from "./ShowtimeScheduleBoard";

interface PosOrderSummaryProps {
  selectedContext: SelectedShowtimeContext | null;
  selectedDate: string;
  selectedSeats: string[];
  seatsSubtotal: number;
  combos: IComboItem[];
  products: IComboItem[];
  selectedComboQtys: Record<number, number>;
  selectedProductQtys: Record<number, number>;
  onUpdateComboQty: (comboId: number, delta: number) => void;
  onUpdateProductQty: (productId: number, delta: number) => void;
  concessionsSubtotal: number;
  totalSubtotal: number;
  paymentMethod: "CASH" | "MOMO";
  onPaymentMethodChange: (method: "CASH" | "MOMO") => void;
  onSubmit: () => void;
  isSubmitting: boolean;
}

export default function PosOrderSummary({
  selectedContext,
  selectedDate,
  selectedSeats,
  seatsSubtotal,
  combos,
  products,
  selectedComboQtys,
  selectedProductQtys,
  onUpdateComboQty,
  onUpdateProductQty,
  concessionsSubtotal,
  totalSubtotal,
  paymentMethod,
  onPaymentMethodChange,
  onSubmit,
  isSubmitting,
}: PosOrderSummaryProps) {
  const [concessionTab, setConcessionTab] = useState<"COMBO" | "SINGLE">(
    "COMBO",
  );

  const activeItems = concessionTab === "COMBO" ? combos : products;
  const activeQtys =
    concessionTab === "COMBO" ? selectedComboQtys : selectedProductQtys;
  const activeUpdater =
    concessionTab === "COMBO" ? onUpdateComboQty : onUpdateProductQty;

  return (
    <Paper
      elevation={0}
      sx={{
        p: 2.5,
        borderRadius: "6px",
        border: "1px solid",
        borderColor: "divider",
        bgcolor: "background.paper",
        display: "flex",
        flexDirection: "column",
        gap: 2,
      }}
    >
      <Typography
        variant="h6"
        sx={{
          fontWeight: 800,
          pb: 1.25,
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        Tóm Tắt Đơn Hàng
      </Typography>

      {/* Active showtime info */}
      {selectedContext && (
        <Box
          sx={{
            p: 1.5,
            borderRadius: "6px",
            border: "1px solid",
            borderColor: "divider",
            bgcolor: "background.default",
          }}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 800 }} noWrap>
            {selectedContext.movieTitle}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
            {selectedContext.showtime.startTime} ·{" "}
            {selectedContext.showtime.roomName} · {selectedDate}
          </Typography>
        </Box>
      )}

      {/* Selected seats */}
      <Box>
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            mb: 0.75,
          }}
        >
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontWeight: 700, textTransform: "uppercase" }}
          >
            Ghế đã chọn ({selectedSeats.length})
          </Typography>
          {seatsSubtotal > 0 && (
            <Typography variant="caption" color="primary.main" sx={{ fontWeight: 800 }}>
              {seatsSubtotal.toLocaleString("vi-VN")}đ
            </Typography>
          )}
        </Box>

        {selectedSeats.length > 0 ? (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
            {selectedSeats.map((code) => (
              <Box
                key={code}
                sx={{
                  px: 1,
                  py: 0.35,
                  borderRadius: "4px",
                  bgcolor: "rgba(217, 87, 99, 0.14)",
                  color: "primary.main",
                  border: "1px solid",
                  borderColor: "primary.main",
                  fontSize: "0.75rem",
                  fontWeight: 800,
                }}
              >
                {code}
              </Box>
            ))}
          </Box>
        ) : (
          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
            Chưa chọn ghế nào
          </Typography>
        )}
      </Box>

      {/* Combos & Single products */}
      <Box>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            mb: 1,
          }}
        >
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontWeight: 700, textTransform: "uppercase" }}
          >
            Combo &amp; Bắp Nước
          </Typography>

          {products.length > 0 && (
            <Box sx={{ display: "flex", gap: 0.5 }}>
              {(
                [
                  { id: "COMBO", label: `Combo (${combos.length})` },
                  { id: "SINGLE", label: `Món lẻ (${products.length})` },
                ] as const
              ).map((tab) => {
                const active = concessionTab === tab.id;
                return (
                  <Box
                    key={tab.id}
                    component="button"
                    type="button"
                    onClick={() => setConcessionTab(tab.id)}
                    sx={{
                      px: 1,
                      py: 0.35,
                      borderRadius: "4px",
                      border: "1px solid",
                      borderColor: active ? "primary.main" : "divider",
                      bgcolor: active ? "primary.main" : "transparent",
                      color: active ? "#fff" : "text.secondary",
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {tab.label}
                  </Box>
                );
              })}
            </Box>
          )}
        </Box>

        <Box
          sx={{
            maxHeight: 240,
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: 1,
            pr: 0.5,
          }}
        >
          {activeItems.length === 0 ? (
            <Typography variant="caption" color="text.secondary">
              Chưa có sản phẩm nào.
            </Typography>
          ) : (
            activeItems.map((item) => {
              const qty = activeQtys[item.id] ?? 0;
              return (
                <Box
                  key={item.id}
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    p: 1.25,
                    borderRadius: "5px",
                    border: "1px solid",
                    borderColor: qty > 0 ? "primary.main" : "divider",
                    bgcolor: "background.default",
                  }}
                >
                  <Box sx={{ minWidth: 0, pr: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>
                      {item.name}
                    </Typography>
                    <Typography
                      variant="caption"
                      color="primary.main"
                      sx={{ fontWeight: 700 }}
                    >
                      {item.price.toLocaleString("vi-VN")}đ
                    </Typography>
                  </Box>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexShrink: 0 }}>
                    <AppButton
                      size="small"
                      variantType="outline"
                      onClick={() => activeUpdater(item.id, -1)}
                      disabled={qty <= 0}
                      sx={{ minWidth: 30, px: 0 }}
                    >
                      -
                    </AppButton>
                    <Typography
                      variant="body2"
                      sx={{ fontWeight: 800, minWidth: 18, textAlign: "center" }}
                    >
                      {qty}
                    </Typography>
                    <AppButton
                      size="small"
                      variantType="primary"
                      onClick={() => activeUpdater(item.id, 1)}
                      sx={{ minWidth: 30, px: 0 }}
                    >
                      +
                    </AppButton>
                  </Box>
                </Box>
              );
            })
          )}
        </Box>
      </Box>

      <Divider />

      {/* Totals breakdown */}
      <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
        <Box sx={{ display: "flex", justifyContent: "space-between" }}>
          <Typography variant="caption" color="text.secondary">
            Tiền vé ({selectedSeats.length} ghế)
          </Typography>
          <Typography variant="caption" sx={{ fontWeight: 700 }}>
            {seatsSubtotal.toLocaleString("vi-VN")}đ
          </Typography>
        </Box>
        {concessionsSubtotal > 0 && (
          <Box sx={{ display: "flex", justifyContent: "space-between" }}>
            <Typography variant="caption" color="text.secondary">
              Combo &amp; Bắp nước
            </Typography>
            <Typography variant="caption" sx={{ fontWeight: 700 }}>
              {concessionsSubtotal.toLocaleString("vi-VN")}đ
            </Typography>
          </Box>
        )}
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            mt: 0.75,
          }}
        >
          <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
            Tổng Thanh Toán
          </Typography>
          <Typography variant="h5" color="primary.main" sx={{ fontWeight: 800 }}>
            {totalSubtotal.toLocaleString("vi-VN")}đ
          </Typography>
        </Box>
      </Box>

      {/* Payment method */}
      <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.25 }}>
        <AppButton
          variantType={paymentMethod === "CASH" ? "primary" : "outline"}
          onClick={() => onPaymentMethodChange("CASH")}
          startIcon={<CreditCard size={17} />}
        >
          Tiền mặt
        </AppButton>
        <AppButton
          variantType={paymentMethod === "MOMO" ? "primary" : "outline"}
          onClick={() => onPaymentMethodChange("MOMO")}
          startIcon={<QrCode size={17} />}
        >
          Chuyển khoản
        </AppButton>
      </Box>

      <AppButton
        variantType="primary"
        size="large"
        startIcon={<Printer size={18} />}
        onClick={onSubmit}
        disabled={selectedSeats.length === 0 || !selectedContext || isSubmitting}
        fullWidth
      >
        {isSubmitting ? "Đang xuất vé..." : "Xuất Vé & Thanh Toán"}
      </AppButton>
    </Paper>
  );
}
