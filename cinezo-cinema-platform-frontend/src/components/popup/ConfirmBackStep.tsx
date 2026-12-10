import {  WarningAmber } from "@mui/icons-material";
import { Dialog, Fade } from "@mui/material";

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
      closeAfterTransition
      slotProps={{
        backdrop: {
          timeout: 500,
          className: "bg-black/90 backdrop-blur-sm", 
        },
      }}
      PaperProps={{
        className:
          "bg-[var(--cz-window)] text-[var(--cz-text)] border border-[var(--cz-border)] rounded-[var(--cz-radius-window)] max-w-sm w-full m-4 shadow-[var(--cz-shadow-popover)] overflow-hidden font-sans",
        style: { backgroundColor: "var(--cz-window)", backgroundImage: "none" },
      }}
    >
      <Fade in={open}>
        <div className="relative p-8 flex flex-col items-center">
          <div className="mb-6">
            <div className="w-16 h-16 rounded-full bg-[var(--cz-accent-soft)] flex items-center justify-center">
              <WarningAmber
                sx={{ color: "var(--cz-accent)", fontSize: 40 }}
              />
            </div>
          </div>

          <div className="text-center mb-8">
            <h3 className="text-2xl font-bold text-[var(--cz-text)] mb-4 tracking-tight">
              Xác nhận quay lại
            </h3>
            <p className="text-[var(--cz-text-muted)] text-[15px] leading-relaxed">
              Nếu quay trở lại, ghế của bạn sẽ không được giữ nữa. Bạn có chắc
              chắn muốn thoát khỏi quy trình đặt vé không?
            </p>
          </div>

          <div className="w-full flex flex-col gap-3">
            <button
              type="button"
              onClick={onClose} 
              className="w-full cursor-pointer py-3.5 px-6 rounded-[var(--cz-radius-control)] bg-[var(--cz-accent)] text-white font-bold text-sm transition-all hover:bg-[var(--cz-accent-hover)] active:scale-[0.98] flex items-center justify-center gap-2"
            >
              Tiếp tục đặt vé
            </button>

            <button
              type="button"
              onClick={onConfirm} 
              className="w-full cursor-pointer py-3.5 px-6 rounded-[var(--cz-radius-control)] bg-[var(--cz-elevated)] text-[var(--cz-text-muted)] font-bold text-sm border border-[var(--cz-border)] transition-all hover:bg-[var(--cz-subtle)] hover:text-[var(--cz-text)] active:scale-[0.98]"
            >
              Thoát
            </button>
          </div>
        </div>
      </Fade>
    </Dialog>
  );
}
