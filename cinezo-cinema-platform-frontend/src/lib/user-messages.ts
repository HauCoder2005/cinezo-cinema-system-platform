type MessageKind = "success" | "error" | "warning" | "info" | "loading";

const fallbackByKind: Record<MessageKind, string> = {
  success: "Thao tác thành công.",
  error: "Không thể hoàn tất thao tác. Vui lòng thử lại.",
  warning: "Vui lòng kiểm tra lại thông tin.",
  info: "Có thông tin mới cho bạn.",
  loading: "Đang xử lý...",
};

const knownMessages: Record<string, string> = {
  "all seats held successfully": "Đã giữ ghế thành công.",
  "all seats are unavailable": "Các ghế bạn chọn không còn trống. Vui lòng chọn ghế khác.",
  "some seats held successfully, others unavailable": "Một số ghế không còn trống. Vui lòng chọn lại.",
  "success": "Thao tác thành công.",
  "network error": "Không thể kết nối. Vui lòng kiểm tra mạng và thử lại.",
  "request failed with status code 500": "Hệ thống đang gặp sự cố. Vui lòng thử lại sau.",
};

export function userFacingMessage(
  value: unknown,
  kind: MessageKind = "error",
  fallback = fallbackByKind[kind],
): string {
  if (typeof value !== "string" || !value.trim()) return fallback;
  const message = value.trim();
  const known = knownMessages[message.toLowerCase()];
  if (known) return known;
  // English API/transport text is not safe to present as a user-facing sentence.
  // Product messages are written in Vietnamese with accents; retain their detail.
  if (/[A-Za-z]/.test(message) && !/[À-ỹđĐ]/u.test(message)) return fallback;
  return message;
}

export function httpErrorMessage(status?: number, value?: unknown): string {
  const fallback =
    status === 401 ? "Vui lòng đăng nhập để tiếp tục." :
    status === 403 ? "Bạn không có quyền thực hiện thao tác này." :
    status === 404 ? "Không tìm thấy thông tin bạn yêu cầu." :
    status === 409 ? "Dữ liệu vừa thay đổi. Vui lòng tải lại và thử lại." :
    status === 408 || status === 504 ? "Kết nối quá thời gian. Vui lòng thử lại." :
    status != null && status >= 500 ? "Hệ thống đang gặp sự cố. Vui lòng thử lại sau." :
    status == null ? "Không thể kết nối. Vui lòng kiểm tra mạng và thử lại." :
    fallbackByKind.error;
  if (status != null && status >= 500) return fallback;
  return userFacingMessage(value, "error", fallback);
}
