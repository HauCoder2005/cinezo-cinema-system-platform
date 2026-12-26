import { useCallback, useMemo, useState } from "react";
import { notify } from "@/lib/notifications";
import type { AppConfirmDialogProps } from "@/components/common/AppConfirmDialog";

export interface ConfirmOptions {
  onConfirm?: () => void;
  onCancel?: () => void;
  title?: string;
  confirmText?: string;
  cancelText?: string;
  severity?: "danger" | "warning" | "info";
}

const INITIAL_CONFIRM_STATE = {
  open: false,
  message: "",
  options: {} as ConfirmOptions,
};

const notifySuccess = (message: string) => notify.success(message);
const notifyError = (message: string) => notify.error(message);
const notifyInfo = (message: string) => notify.info(message);
const notifyWarning = (message: string) => notify.warning(message);

export function useNotification() {
  const [confirmState, setConfirmState] = useState(INITIAL_CONFIRM_STATE);

  const confirm = useCallback((message: string, options: ConfirmOptions = {}) => {
    setConfirmState({
      open: true,
      message,
      options,
    });
  }, []);

  const handleConfirm = useCallback(() => {
    setConfirmState((prev) => {
      prev.options.onConfirm?.();
      return INITIAL_CONFIRM_STATE;
    });
  }, []);

  const handleCancel = useCallback(() => {
    setConfirmState((prev) => {
      prev.options.onCancel?.();
      return INITIAL_CONFIRM_STATE;
    });
  }, []);

  const confirmDialogProps = useMemo<AppConfirmDialogProps>(
    () => ({
      open: confirmState.open,
      onClose: handleCancel,
      onConfirm: handleConfirm,
      title: confirmState.options.title || "Xác nhận",
      message: confirmState.message,
      confirmText: confirmState.options.confirmText || "Xác nhận",
      cancelText: confirmState.options.cancelText || "Hủy",
      severity: confirmState.options.severity || "warning",
    }),
    [confirmState, handleCancel, handleConfirm],
  );

  return useMemo(
    () => ({
      success: notifySuccess,
      error: notifyError,
      info: notifyInfo,
      warning: notifyWarning,
      confirm,
      confirmDialogProps,
    }),
    [confirm, confirmDialogProps],
  );
}
