import type { ErrorCell } from "../types";

const CODE_LABELS: Record<string, string> = {
  behavior: "hành vi",
  tool_set: "tập tool",
  arguments: "đối số",
  partial_progress: "partial",
  refuse_reason: "lý do từ chối",
  wrong_reason: "sai lý do từ chối",
  intent: "intent",
  slot_f1: "slot",
  missing_call: "thiếu lời gọi",
  extra_call: "thừa lời gọi",
  value_mismatch: "sai giá trị đối số",
  missing_arg: "thiếu đối số",
  extra_arg: "thừa đối số",
  missing_slot: "thiếu slot",
  extra_slot: "thừa slot",
};

const STRUCTURED_ERROR = /(?:^|;\s*)[^:]*:\s*([a-z][a-z0-9_]*)\s*\(/gi;

/** Trích các nhãn lỗi của một mẫu (hỗ trợ cả định dạng RC6 có tags lẫn RC7 ghi lỗi có cấu trúc). */
export function rowErrorTags(row: ErrorCell[], headers: string[]): string[] {
  const loraIndex = headers.findIndex((header) => header === "LoRA");
  if (loraIndex >= 0) {
    const loraTags = row[loraIndex]?.tags ?? [];
    if (loraTags.length > 0) return [...new Set(loraTags)];
  }

  const explicit = new Set<string>();
  for (const cell of row) {
    for (const tag of cell.tags) explicit.add(tag);
  }
  if (explicit.size > 0) return [...explicit];

  const parsed = new Set<string>();
  for (const cell of row) {
    for (const match of cell.text.matchAll(STRUCTURED_ERROR)) {
      const code = match[1]?.toLowerCase();
      if (code) parsed.add(CODE_LABELS[code] ?? code);
    }
  }
  if (parsed.size > 0) return [...parsed];

  return ["khác"];
}

export interface ErrorTagGroup {
  tag: string;
  rows: ErrorCell[][];
  agentCounts: Record<string, number>;
}

export interface GroupedErrors {
  groups: ErrorTagGroup[];
  hasMultiTagRows: boolean;
  sourceNote: "lora" | "all";
}

/** Gom danh sách mẫu lỗi theo từng nhãn, sắp theo số mẫu giảm dần. */
export function groupErrorsByTag(headers: string[], rows: ErrorCell[][]): GroupedErrors {
  const loraIndex = headers.findIndex((header) => header === "LoRA");
  const agentIndex = headers.findIndex((header) => header.toLowerCase() === "agent");
  const map = new Map<string, ErrorTagGroup>();
  let hasMultiTagRows = false;

  for (const row of rows) {
    const tags = rowErrorTags(row, headers);
    if (tags.length > 1) hasMultiTagRows = true;
    const agent = agentIndex >= 0 ? (row[agentIndex]?.text ?? "") : "";
    for (const tag of tags) {
      let group = map.get(tag);
      if (!group) {
        group = { tag, rows: [], agentCounts: {} };
        map.set(tag, group);
      }
      group.rows.push(row);
      if (agent) {
        group.agentCounts[agent] = (group.agentCounts[agent] ?? 0) + 1;
      }
    }
  }

  const groups = [...map.values()].sort(
    (a, b) => b.rows.length - a.rows.length || a.tag.localeCompare(b.tag, "vi"),
  );
  return {
    groups,
    hasMultiTagRows,
    sourceNote: loraIndex >= 0 ? "lora" : "all",
  };
}
