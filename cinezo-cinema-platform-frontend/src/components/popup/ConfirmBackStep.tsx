"use client";

import React from "react";
import Dialog from "@mui/material/Dialog";
import { IconWarning } from "@/components/icons/CinezoIcons";

interface ConfirmBackPopupProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export default function ConfirmBackPopup({
  open,
  onClose,
  onConfirm,
}: ConfirmBackPopupProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      slotProps={{
        backdrop: {
          className: "bg-black/80",
        },
        paper: {
          className:
            "bg-[var(--cz-window)] text-[var(--cz-text)] border border-[var(--cz-border)] rounded-[var(--cz-radius-window)] max-w-sm w-full m-4 shadow-[var(--cz-shadow-popover)] overflow-hidden font-sans",
          style: { backgroundColor: "var(--cz-window)", backgroundImage: "none" },
        },
      }}
    >
      <div className="relative flex flex-col items-center p-8">
        <div className="mb-6">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--cz-accent-soft)] text-[var(--cz-accent)]">
            <IconWarning size={36} />
          </div>
        </div>

        <div className="mb-8 text-center">
          <h3 className="mb-4 text-2xl font-bold tracking-tight text-[var(--cz-text)]">
            Xác nhận quay lại
          </h3>
          <p className="text-[15px] leading-relaxed text-[var(--cz-text-muted)]">
            Nếu quay trở lại, ghế của bạn sẽ không được giữ nữa. Bạn có chắc
            chắn muốn thoát khỏi quy trình đặt vé không?
          </p>
        </div>

        <div className="flex w-full flex-col gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-[var(--cz-radius-control)] bg-[var(--cz-accent)] px-6 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[var(--cz-accent-hover)] active:scale-[0.98]"
          >
            Tiếp tục đặt vé
          </button>

          <button
            type="button"
            onClick={onConfirm}
            className="w-full cursor-pointer rounded-[var(--cz-radius-control)] border border-[var(--cz-border)] bg-[var(--cz-elevated)] px-6 py-3.5 text-sm font-bold text-[var(--cz-text-muted)] transition-colors hover:bg-[var(--cz-subtle)] hover:text-[var(--cz-text)] active:scale-[0.98]"
          >
            Thoát
          </button>
        </div>
      </div>
    </Dialog>
  );
}
