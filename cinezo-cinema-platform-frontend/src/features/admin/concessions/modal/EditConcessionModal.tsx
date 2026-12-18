"use client";

import React, { useState } from "react";

import AppDialog from "@/components/common/AppDialog";
import AppButton from "@/components/common/AppButton";
import AppEmptyState from "@/components/common/AppEmptyState";
import SingleForm from "./SingleForm";
import ComboForm from "./ComboForm";
import { ICombo, IComboItem } from "@/types/data/concession/type";

const FORM_ID_SINGLE = "edit-concession-single-form";
const FORM_ID_COMBO = "edit-concession-combo-form";

export default function EditComboModal({
  open,
  onClose,
  refetchCombo,
  combo,
  type,
  comboItem,
}: {
  open: boolean;
  onClose: () => void;
  refetchCombo: () => void;
  combo: ICombo | null;
  type: "single" | "combo";
  comboItem: IComboItem[];
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const canRenderSingle = type === "single" && !!combo;
  const canRenderCombo = type === "combo" && !!combo;
  const activeFormId = canRenderSingle ? FORM_ID_SINGLE : FORM_ID_COMBO;

  const handleClose = () => {
    if (isSubmitting) return;
    onClose();
  };

  const actions =
    canRenderSingle || canRenderCombo ? (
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
          {type === "single" ? "Lưu thay đổi" : "Cập nhật combo"}
        </AppButton>
      </>
    ) : (
      <AppButton variantType="ghost" onClick={handleClose}>
        Đóng
      </AppButton>
    );

  return (
    <AppDialog
      open={open}
      onClose={handleClose}
      title={type === "single" ? "Chỉnh sửa sản phẩm lẻ" : "Chỉnh sửa combo"}
      subtitle={
        combo?.name
          ? `Cập nhật thông tin cho "${combo.name}"`
          : "Cập nhật thông tin sản phẩm và lưu thay đổi."
      }
      actions={actions}
      maxWidth={false}
      PaperProps={{
        sx: {
          width: type === "combo" ? "min(96vw, 1340px)" : "min(94vw, 1020px)",
          maxWidth: "none",
        },
      }}
    >
      {canRenderSingle ? (
        <SingleForm
          formId={FORM_ID_SINGLE}
          hideFooter
          onPendingChange={setIsSubmitting}
          onClose={handleClose}
          refetchCombo={refetchCombo}
          type="edit"
          combo={combo}
        />
      ) : canRenderCombo ? (
        <ComboForm
          formId={FORM_ID_COMBO}
          hideFooter
          onPendingChange={setIsSubmitting}
          onClose={handleClose}
          refetchCombo={refetchCombo}
          type="edit"
          combo={combo}
          comboItem={comboItem || []}
        />
      ) : (
        <AppEmptyState
          title="Không có dữ liệu để chỉnh sửa"
          description="Vui lòng chọn một sản phẩm hoặc combo từ danh sách."
          minHeight={180}
        />
      )}
    </AppDialog>
  );
}
