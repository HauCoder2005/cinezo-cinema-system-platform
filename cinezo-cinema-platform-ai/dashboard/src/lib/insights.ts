/** Nhận xét tự động sinh từ số liệu, hiển thị ngắn gọn dưới từng bảng và biểu đồ. */
import { rowErrorTags } from "./errors";
import { dec, delta, epochNum, pct } from "./format";
import type { AgentResult, ErrorCell, LossRow } from "../types";

const join = (items: string[]) =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} và ${items.at(-1)}`;

export function agentInsight(agent: AgentResult): string {
  const paired = agent.metrics.filter((m) => m.base && m.lora);
  if (paired.length === 0) return "Chưa đủ số liệu của cả model gốc lẫn LoRA để so sánh.";
  const changes = paired.map((m) => ({ name: m.name, change: m.lora!.percent - m.base!.percent, lora: m.lora! }));
  const best = changes.reduce((a, b) => (b.change > a.change ? b : a));
  const flat = changes.filter((c) => Math.abs(c.change) < 0.05).map((c) => c.name);
  const worse = changes.filter((c) => c.change <= -0.05).map((c) => c.name);
  const weak = agent.metrics
    .filter((m) => m.lora && m.lora.percent < 50)
    .map((m) => `${m.name} ${pct(m.lora!.percent)}`);
  const small = agent.metrics
    .filter((m) => (m.lora ?? m.base) && (m.lora ?? m.base)!.n < 15)
    .map((m) => m.name);
  const parts = [`Fine-tune giúp nhiều nhất ở ${best.name} (${delta(best.change)}, lên ${pct(best.lora.percent)}).`];
  if (worse.length) parts.push(`Giảm so với model gốc: ${join(worse)}.`);
  if (flat.length) parts.push(`Không đổi: ${join(flat)}.`);
  if (weak.length) parts.push(`Còn yếu, dưới 50%: ${join(weak)}.`);
  if (small.length) parts.push(`${join(small)} có dưới 15 mẫu nên dao động mạnh, đọc thận trọng.`);
  return parts.join(" ");
}

export function lossInsight(losses: LossRow[], bestEpoch: number | null, smoke: boolean): string {
  const evals = losses.filter((row) => row.eval_loss !== null);
  const last = evals.at(-1);
  const best = evals.find((row) => row.epoch === bestEpoch) ?? null;
  if (smoke) return "Smoke test chỉ chạy vài bước để kiểm tra pipeline; không dùng loss này để đánh giá model.";
  if (!last) return "Chưa có eval loss.";
  if (best && last.epoch !== best.epoch && (last.eval_loss ?? 0) > (best.eval_loss ?? 0)) {
    return (
      `Eval loss thấp nhất ở epoch ${epochNum(best.epoch)} (${dec(best.eval_loss ?? 0)}) rồi tăng lên ${dec(last.eval_loss ?? 0)} ` +
      `ở epoch ${epochNum(last.epoch)} trong khi train loss vẫn giảm: model bắt đầu học thuộc. Trainer giữ checkpoint epoch ${epochNum(best.epoch)}.`
    );
  }
  return `Eval loss giảm đến epoch cuối (${dec(last.eval_loss ?? 0)}): chưa thấy dấu hiệu học thuộc.`;
}

export function errorInsight(rows: ErrorCell[][], headers: string[] = []): string {
  const counts = new Map<string, number>();
  for (const row of rows) {
    for (const tag of rowErrorTags(row, headers)) {
      if (tag === "khác") continue;
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2);
  if (top.length === 0) return "Chưa tách được nhãn lỗi cụ thể từ các mẫu tiêu biểu.";
  return `Lỗi gặp nhiều nhất: ${join(top.map(([tag, n]) => `${tag} (${n} mẫu)`))}. Gom theo mẫu hình trước khi sửa từng câu.`;
}
