"use client";

import React, { useState } from "react";
import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import { Package, Tag } from "lucide-react";

import AppDialog from "@/components/common/AppDialog";
import AppButton from "@/components/common/AppButton";
import SingleForm from "./SingleForm";
import ComboForm from "./ComboForm";

const FORM_ID_SINGLE = "add-concession-single-form";
const FORM_ID_COMBO = "add-concession-combo-form";

export default function AddConcessionModal({
  open,
  onClose,
  refetchCombo,
}: {
  open: boolean;
  onClose: () => void;
  refetchCombo: () => void;
}) {
  const [type, setType] = useState<"single" | "combo">("combo");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleClose = () => {
    if (isSubmitting) return;
    setType("combo");
    onClose();
  };

  const activeFormId = type === "single" ? FORM_ID_SINGLE : FORM_ID_COMBO;

  const actions = (
    <>
      <AppButton variantType="ghost" onClick={handleClose} disabled={isSubmitting}>
        Hủy
      </AppButton>
      <AppButton
        type="submit"
        form={activeFormId}
        variantType="primary"
        loading={isSubmitting}
      >
        {type === "single" ? "Lưu món mới" : "Lưu combo mới"}
      </AppButton>
    </>
  );

  return (
    <AppDialog
      open={open}
      onClose={handleClose}
      title="Thêm sản phẩm F&B mới"
      subtitle="Chọn loại sản phẩm và cấu hình thông tin bán tại quầy."
      actions={actions}
      maxWidth={false}
      PaperProps={{
        sx: {
          width: type === "combo" ? "min(96vw, 1340px)" : "min(94vw, 1020px)",
          maxWidth: "none",
        },
      }}
    >
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <Box
              component="button"
              type="button"
              onClick={() => setType("single")}
              sx={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                gap: 1.75,
                p: 2,
                textAlign: "left",
                cursor: "pointer",
                borderRadius: "8px",
                border: "1px solid",
                borderColor: type === "single" ? "primary.main" : "divider",
                bgcolor:
                  type === "single" ? "var(--cz-accent-soft)" : "background.default",
                transition: "all 150ms ease",
                "&:hover": {
                  borderColor: "primary.main",
                },
              }}
            >
              <Box
                sx={{
                  width: 40,
                  height: 40,
                  borderRadius: "8px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  bgcolor: type === "single" ? "primary.main" : "action.hover",
                  color: type === "single" ? "primary.contrastText" : "text.secondary",
                }}
              >
                <Package size={19} />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  variant="subtitle2"
                  sx={{
                    fontWeight: 700,
                    color: type === "single" ? "primary.main" : "text.primary",
                  }}
                >
                  Sản phẩm lẻ
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Món ăn hoặc nước uống bán riêng
                </Typography>
              </Box>
            </Box>
          </Grid>

          <Grid size={{ xs: 12, sm: 6 }}>
            <Box
              component="button"
              type="button"
              onClick={() => setType("combo")}
              sx={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                gap: 1.75,
                p: 2,
                textAlign: "left",
                cursor: "pointer",
                borderRadius: "8px",
                border: "1px solid",
                borderColor: type === "combo" ? "primary.main" : "divider",
                bgcolor:
                  type === "combo" ? "var(--cz-accent-soft)" : "background.default",
                transition: "all 150ms ease",
                "&:hover": {
                  borderColor: "primary.main",
                },
              }}
            >
              <Box
                sx={{
                  width: 40,
                  height: 40,
                  borderRadius: "8px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  bgcolor: type === "combo" ? "primary.main" : "action.hover",
                  color: type === "combo" ? "primary.contrastText" : "text.secondary",
                }}
              >
                <Tag size={19} />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  variant="subtitle2"
                  sx={{
                    fontWeight: 700,
                    color: type === "combo" ? "primary.main" : "text.primary",
                  }}
                >
                  Combo
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Gói sản phẩm bán kèm với giá ưu đãi
                </Typography>
              </Box>
            </Box>
          </Grid>
        </Grid>

        {type === "single" ? (
          <SingleForm
            formId={FORM_ID_SINGLE}
            hideFooter
            onPendingChange={setIsSubmitting}
            onClose={handleClose}
            refetchCombo={refetchCombo}
            type="create"
            combo={undefined}
          />
        ) : (
          <ComboForm
            formId={FORM_ID_COMBO}
            hideFooter
            onPendingChange={setIsSubmitting}
            onClose={handleClose}
            refetchCombo={refetchCombo}
            type="create"
            combo={undefined}
          />
        )}
      </Box>
    </AppDialog>
  );
}
