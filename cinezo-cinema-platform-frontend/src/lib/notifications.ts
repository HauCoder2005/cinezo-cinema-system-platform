import { toast, ExternalToast } from "sonner";
import { userFacingMessage } from "@/lib/user-messages";

export const notify = {
  success: (message: string, options?: ExternalToast) => toast.success(userFacingMessage(message, "success"), options),
  error: (message: string, options?: ExternalToast) => toast.error(userFacingMessage(message, "error"), options),
  warning: (message: string, options?: ExternalToast) => toast.warning(userFacingMessage(message, "warning"), options),
  info: (message: string, options?: ExternalToast) => toast.info(userFacingMessage(message, "info"), options),
  loading: (message: string, options?: ExternalToast) => toast.loading(userFacingMessage(message, "loading"), options),
  dismiss: (id?: string | number) => toast.dismiss(id),
};

export default notify;
