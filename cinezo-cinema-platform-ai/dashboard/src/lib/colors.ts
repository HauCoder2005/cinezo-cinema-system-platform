/** Màu theo thực thể, cố định trong mọi biểu đồ (luôn đi kèm nhãn chữ hoặc chú thích). */
export const SERIES = {
  base: "#F47230",
  lora: "#257DE0",
  previous: "#8E6CEF",
  train: "#257DE0",
  eval: "#F47230",
} as const;

/** Đường biểu diễn 3 metric chính của LoRA qua các release (khác kiểu nét để không phụ thuộc màu). */
export const PROGRESSION_METRICS = [
  { name: "Hành vi", color: SERIES.lora, strokeDasharray: undefined },
  { name: "Tập tool", color: "#0D9488", strokeDasharray: "6 3" },
  { name: "Đối số", color: "var(--metric-args)", strokeDasharray: "2 3" },
] as const;
