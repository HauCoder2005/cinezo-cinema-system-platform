import { ChevronDown } from "lucide-react";

import { Section } from "../../components/ui/Section";
import { Tag } from "../../components/ui/Tag";
import { groupErrorsByTag } from "../../lib/errors";
import { errorInsight } from "../../lib/insights";
import type { ErrorCell, Evaluation } from "../../types";

const AGENT_SHORT: Record<string, string> = {
  customer: "Khách hàng",
  business: "Quản lý rạp",
};

function formatTagHeading(tag: string): string {
  return tag.length > 0 ? tag[0]!.toUpperCase() + tag.slice(1) : tag;
}

function agentBreakdown(counts: Record<string, number>): string {
  return Object.entries(counts)
    .map(([agent, count]) => `${count} ${(AGENT_SHORT[agent] ?? agent).toLowerCase()}`)
    .join(" · ");
}

function CellContent({ cell, header, column }: { cell: ErrorCell; header: string; column: number }) {
  const isId = column === 0 || header.toLowerCase() === "sample id";
  const isAgent = header.toLowerCase() === "agent";
  const display = isAgent ? (AGENT_SHORT[cell.text] ?? cell.text) : cell.text;

  return (
    <div>
      {isId ? (
        <code className="break-all font-mono text-[12px] text-ink">{display}</code>
      ) : (
        <span className="break-words text-ink">{display}</span>
      )}
      {cell.tags.length > 0 && (
        <span className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-muted">
          <span>sai</span>
          {cell.tags.map((tag) => (
            <Tag key={tag} tone="danger">
              {tag}
            </Tag>
          ))}
        </span>
      )}
    </div>
  );
}

/** Lỗi tiêu biểu gom theo từng nhãn lỗi; mặc định đóng, bấm mở mới hiện danh sách mẫu. */
export function ErrorsSection({ evaluation }: { evaluation: Evaluation | null }) {
  const errors = evaluation?.errors;
  if (!errors || errors.rows.length === 0) return null;

  const { groups, hasMultiTagRows } = groupErrorsByTag(errors.headers, errors.rows);

  return (
    <Section title="Lỗi tiêu biểu" aside={`${errors.rows.length} mẫu · ${groups.length} nhãn lỗi`}>
      <p className="mb-3 text-sm text-muted">{errorInsight(errors.rows, errors.headers)}</p>

      <div className="space-y-2">
        {groups.map((group) => {
          const breakdown = agentBreakdown(group.agentCounts);
          return (
            <details key={group.tag} className="overflow-hidden rounded-xl border border-line bg-panel">
              <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 hover:bg-soft/60">
                <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="font-semibold text-ink">{formatTagHeading(group.tag)}</span>
                  {breakdown && <span className="text-xs text-muted">{breakdown}</span>}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Tag tone="neutral">{group.rows.length} mẫu</Tag>
                  <ChevronDown className="disclosure-chevron size-4 text-muted" aria-hidden="true" />
                </div>
              </summary>

              {/* Bảng trên desktop */}
              <div className="hidden overflow-x-auto border-t border-line sm:block">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-line bg-soft/50 text-left text-[11px] text-muted">
                      {errors.headers.map((header) => (
                        <th key={header} className="px-3.5 py-2 font-medium whitespace-nowrap">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {group.rows.map((row, rowIndex) => (
                      <tr
                        key={`${group.tag}-${row[0]?.text ?? rowIndex}-${rowIndex}`}
                        className="border-b border-line align-top last:border-0"
                      >
                        {row.map((cell, colIndex) => (
                          <td key={colIndex} className="px-3.5 py-2.5">
                            <CellContent cell={cell} header={errors.headers[colIndex] ?? ""} column={colIndex} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Danh sách gọn cho màn hình 390px */}
              <div className="divide-y divide-line border-t border-line sm:hidden">
                {group.rows.map((row, rowIndex) => (
                  <dl
                    key={`${group.tag}-m-${row[0]?.text ?? rowIndex}-${rowIndex}`}
                    className="space-y-1.5 px-3.5 py-3 text-xs"
                  >
                    {row.map((cell, colIndex) => (
                      <div key={colIndex} className="flex flex-col gap-0.5">
                        <dt className="text-[11px] font-medium text-muted">{errors.headers[colIndex]}</dt>
                        <dd>
                          <CellContent cell={cell} header={errors.headers[colIndex] ?? ""} column={colIndex} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                ))}
              </div>
            </details>
          );
        })}
      </div>

      {hasMultiTagRows && (
        <p className="mt-2.5 text-xs text-muted">
          Một mẫu có thể đồng thời vi phạm nhiều tiêu chí nên xuất hiện ở các nhãn tương ứng. Bấm từng nhãn để xem chi
          tiết.
        </p>
      )}
    </Section>
  );
}
