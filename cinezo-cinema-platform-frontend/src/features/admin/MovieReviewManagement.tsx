"use client";

import React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Button from "@mui/material/Button";
import { notify } from "@/lib/notifications";
import {
  IconEye,
  IconEyeOff,
  IconInfo,
  IconReset,
  IconSearch,
  IconStar,
} from "@/components/icons/CinezoIcons";
import { MovieReviewAdmin } from "@/types/data/movie-reviews-admin/movie-review-admin";
import type {
  IAdminReviewFilterState,
  IAdminReviewMovieOption,
  IAdminReviewRow,
} from "@/types/data/movie-reviews-admin/type";

function formatDateTime(v?: string | null) {
  if (!v) return "-";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString("vi-VN");
}

function initials(name: string) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/);
  const a = parts[0]?.[0] ?? "";
  const b = parts[parts.length - 1]?.[0] ?? "";
  return (a + b).toUpperCase() || "U";
}

function Stars({ value }: { value: number }) {
  const v = Math.max(0, Math.min(5, Math.floor(value || 0)));
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <IconStar key={i} size={16} filled={i < v} />
      ))}
    </div>
  );
}

function normalizeHidden(v: unknown): boolean {
  return v === true || v === 1 || v === "1";
}

function readHidden(row: Record<string, unknown>): boolean {
  const raw = row?.hidden ?? row?.isHidden ?? row?.is_hidden;
  return normalizeHidden(raw);
}

function StatusPill({ hidden }: { hidden: boolean }) {
  return (
    <span
      className={
        hidden
          ? "inline-flex items-center gap-1.5 rounded-full border border-[var(--cz-danger)]/30 bg-[var(--cz-danger-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--cz-danger)]"
          : "inline-flex items-center gap-1.5 rounded-full border border-[var(--cz-success)]/30 bg-[var(--cz-success-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--cz-success)]"
      }
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {hidden ? "Đã ẩn" : "Đang hiện"}
    </span>
  );
}

type ConfirmPayload = {
  id: number;
  nextHidden: boolean;
  prevHidden: boolean;
  rawHidden: unknown;
  row?: IAdminReviewRow;
};

const defaultFilter: IAdminReviewFilterState = {
  page: 1,
  perPage: 10,
  movieId: null,
  rating: null,
  hidden: null,
  keyword: "",
};

export default function MovieReviewManagement() {
  const qc = useQueryClient();

  const [filters, setFilters] =
    React.useState<IAdminReviewFilterState>(defaultFilter);
  const [keywordInput, setKeywordInput] = React.useState("");

  const [openView, setOpenView] = React.useState(false);
  const [viewRow, setViewRow] = React.useState<IAdminReviewRow | null>(null);

  const [openConfirm, setOpenConfirm] = React.useState(false);
  const [confirmData, setConfirmData] = React.useState<ConfirmPayload | null>(
    null,
  );

  const [pendingId, setPendingId] = React.useState<number | null>(null);
  const toastLoadingIdRef = React.useRef<string | number | null>(null);

  React.useEffect(() => {
    const t = window.setTimeout(() => {
      setFilters((prev) => ({
        ...prev,
        page: 1,
        keyword: keywordInput.trim(),
      }));
    }, 350);

    return () => window.clearTimeout(t);
  }, [keywordInput]);

  const qMovies = useQuery({
    ...MovieReviewAdmin.getMovies(),
  });

  const qReviews = useQuery({
    ...MovieReviewAdmin.getAll({
      page: filters.page,
      perPage: filters.perPage,
      movieId: filters.movieId,
      rating: filters.rating,
      hidden: filters.hidden,
      keyword: filters.keyword,
    }),
  });

  const movies: IAdminReviewMovieOption[] = qMovies.data?.data ?? [];
  const rows: IAdminReviewRow[] = qReviews.data?.data ?? [];
  const meta = qReviews.data?.meta;

  const total = Number(meta?.total ?? 0);
  const perPage = Number(meta?.perPage ?? filters.perPage);
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(Number(meta?.page ?? filters.page), totalPages);
  const showingFrom = total === 0 ? 0 : (page - 1) * perPage + 1;
  const showingTo = total === 0 ? 0 : Math.min(page * perPage, total);
  const shouldShowPagination = totalPages > 1;

  const isLoading = qMovies.isLoading || qReviews.isLoading;
  const isError = qMovies.isError || qReviews.isError;

  const selectedMovieTitle =
    filters.movieId != null
      ? movies.find((m) => m.movieId === filters.movieId)?.movieTitle ?? ""
      : "Tất cả phim";

  const updateFilters = (patch: Partial<IAdminReviewFilterState>) => {
    setFilters((prev) => ({
      ...prev,
      ...patch,
      page: patch.page ?? 1,
    }));
  };

  const setPage = (nextPage: number) => {
    setFilters((prev) => ({
      ...prev,
      page: Math.min(Math.max(1, nextPage), totalPages),
    }));
  };

  const resetFilters = () => {
    setKeywordInput("");
    setFilters(defaultFilter);
  };

  const listPredicate = (q: { queryKey: readonly unknown[] }) =>
    Array.isArray(q.queryKey) &&
    q.queryKey[0] === MovieReviewAdmin.queryKeys.list;

  const mSetVisibility = useMutation({
    mutationFn: async (p: {
      id: number;
      nextHidden: boolean;
      prevHidden: boolean;
      rawHidden: unknown;
    }) => {
      if (!Number.isFinite(p.id)) {
        throw new Error("Invalid review id: " + String(p.id));
      }

      setPendingId(p.id);

      return p.nextHidden
        ? MovieReviewAdmin.hide(p.id).queryFn()
        : MovieReviewAdmin.unhide(p.id).queryFn();
    },

    onMutate: async (p) => {
      await qc.cancelQueries({ predicate: listPredicate });
      const prev = qc.getQueriesData({ predicate: listPredicate });

      qc.setQueriesData({ predicate: listPredicate }, (old: any) => {
        if (!old?.data || !Array.isArray(old.data)) return old;
        return {
          ...old,
          data: old.data.map((r: IAdminReviewRow) =>
            r.id === p.id ? ({ ...r, hidden: p.nextHidden } as any) : r,
          ),
        };
      });

      return { prev };
    },

    onError: (_e, _p, ctx) => {
      if (ctx?.prev) {
        for (const [key, data] of ctx.prev) qc.setQueryData(key, data);
      }
    },

    onSuccess: async () => {
      await qc.invalidateQueries({ predicate: listPredicate });
      await qc.refetchQueries({ predicate: listPredicate });
    },

    onSettled: () => {
      setPendingId(null);
    },
  });

  const openConfirmToggle = (payload: ConfirmPayload) => {
    setConfirmData(payload);
    setOpenConfirm(true);
  };

  const closeConfirm = () => {
    setOpenConfirm(false);
    setConfirmData(null);
  };

  const runToggle = (payload: ConfirmPayload) => {
    const loadingText = payload.nextHidden
      ? "Đang ẩn đánh giá..."
      : "Đang hiện đánh giá...";
    toastLoadingIdRef.current = notify.loading(loadingText);

    mSetVisibility.mutate(
      {
        id: payload.id,
        nextHidden: payload.nextHidden,
        prevHidden: payload.prevHidden,
        rawHidden: payload.rawHidden,
      },
      {
        onSuccess: (res: any) => {
          const serverMsg = String(res?.message ?? "").trim();
          const fallbackMsg = payload.nextHidden
            ? "Đã ẩn đánh giá thành công"
            : "Đã hiện đánh giá thành công";

          const msg =
            serverMsg &&
            !/^ok$/i.test(serverMsg) &&
            !/success$/i.test(serverMsg) &&
            serverMsg.length >= 3
              ? serverMsg
              : fallbackMsg;

          notify.success(msg);
        },

        onError: (err: any) => {
          const msg =
            String(err?.message ?? "").trim() ||
            (payload.nextHidden
              ? "Ẩn đánh giá thất bại"
              : "Hiện đánh giá thất bại");

          notify.error(msg);
        },

        onSettled: () => {
          if (toastLoadingIdRef.current != null) {
            notify.dismiss(toastLoadingIdRef.current);
            toastLoadingIdRef.current = null;
          }
        },
      },
    );
  };

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex w-full max-w-[460px] min-w-0 items-center gap-2 rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-3 py-2 focus-within:border-[var(--cz-brand-blue)]">
            <IconSearch size={16} className="shrink-0 text-[var(--cz-text-subtle)]" />
            <input
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
              placeholder="Tìm khách hàng, email, phim, nội dung..."
              className="w-full min-w-0 bg-transparent text-sm text-[var(--cz-text)] outline-none placeholder:text-[var(--cz-text-subtle)]"
            />
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap lg:justify-end">
            <select
              value={filters.movieId ?? ""}
              onChange={(e) =>
                updateFilters({
                  movieId: e.target.value ? Number(e.target.value) : null,
                })
              }
              title={selectedMovieTitle}
              className="h-10 min-w-[200px] rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-3 text-sm font-medium text-[var(--cz-text)] outline-none focus:border-[var(--cz-brand-blue)]"
            >
              <option value="">Tất cả phim</option>
              {movies.map((m) => (
                <option key={m.movieId} value={String(m.movieId)}>
                  {m.movieTitle}
                </option>
              ))}
            </select>

            <select
              value={filters.rating ?? ""}
              onChange={(e) =>
                updateFilters({
                  rating: e.target.value ? Number(e.target.value) : null,
                })
              }
              className="h-10 min-w-[150px] rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-3 text-sm font-medium text-[var(--cz-text)] outline-none focus:border-[var(--cz-brand-blue)]"
            >
              <option value="">Mọi xếp hạng</option>
              <option value="5">5 sao</option>
              <option value="4">4 sao</option>
              <option value="3">3 sao</option>
              <option value="2">2 sao</option>
              <option value="1">1 sao</option>
            </select>
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[var(--cz-border)] pt-3.5">
          {[
            { k: "ALL", label: "Tất cả" },
            { k: "VISIBLE", label: "Đang hiển thị" },
            { k: "HIDDEN", label: "Đã ẩn" },
          ].map((t) => {
            const active =
              (t.k === "ALL" && filters.hidden === null) ||
              (t.k === "VISIBLE" && filters.hidden === false) ||
              (t.k === "HIDDEN" && filters.hidden === true);

            return (
              <button
                key={t.k}
                type="button"
                onClick={() =>
                  updateFilters({
                    hidden:
                      t.k === "ALL" ? null : t.k === "VISIBLE" ? false : true,
                  })
                }
                className={
                  active
                    ? "rounded-[6px] bg-[var(--cz-accent)] px-3.5 py-1.5 text-xs font-bold text-white transition"
                    : "rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--cz-text-muted)] transition hover:border-[var(--cz-border-strong)] hover:text-[var(--cz-text)]"
                }
              >
                {t.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={resetFilters}
            className="ml-auto inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--cz-text-muted)] transition hover:border-[var(--cz-border-strong)] hover:text-[var(--cz-text)]"
          >
            <IconReset size={14} />
            Đặt lại bộ lọc
          </button>
        </div>
      </div>

      {/* Reviews Table */}
      <div className="overflow-hidden rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-window)]">
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse">
            <thead>
              <tr className="border-b border-[var(--cz-border)] bg-[var(--cz-elevated)] text-left text-xs font-bold text-[var(--cz-text-muted)]">
                <th className="px-4 py-3.5">Khách hàng</th>
                <th className="px-4 py-3.5">Phim</th>
                <th className="px-4 py-3.5">Xếp hạng</th>
                <th className="px-4 py-3.5">Nội dung đánh giá</th>
                <th className="px-4 py-3.5">Ngày đăng</th>
                <th className="px-4 py-3.5">Trạng thái</th>
                <th className="sticky right-0 bg-[var(--cz-elevated)] px-4 py-3.5 text-right">
                  Hành động
                </th>
              </tr>
            </thead>

            <tbody>
              {isLoading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center text-sm text-[var(--cz-text-muted)]"
                  >
                    Đang tải danh sách đánh giá...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center text-sm font-medium text-[var(--cz-danger)]"
                  >
                    Không thể tải dữ liệu đánh giá phim.
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center text-sm text-[var(--cz-text-muted)]"
                  >
                    Chưa có đánh giá nào phù hợp với bộ lọc.
                  </td>
                </tr>
              ) : (
                rows.map((r: any) => {
                  const hidden = readHidden(r);
                  const nextHidden = !hidden;

                  return (
                    <tr
                      key={r.id}
                      className="border-t border-[var(--cz-border)] transition-colors hover:bg-[var(--cz-elevated)]/50"
                    >
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex items-center gap-3">
                          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-[7px] bg-[var(--cz-elevated)] text-xs font-bold text-[var(--cz-text)] border border-[var(--cz-border)]">
                            {initials(r.userFullName)}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[var(--cz-text)]">
                              {r.userFullName}
                            </div>
                            <div className="truncate text-xs text-[var(--cz-text-muted)]">
                              {r.userEmail}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top text-sm font-semibold text-[var(--cz-text)]">
                        <div className="max-w-[240px] break-words">
                          {r.movieTitle}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <Stars value={r.rating} />
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="max-w-[380px] truncate text-sm text-[var(--cz-text-muted)]">
                          {r.comment ?? ""}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top text-xs font-medium text-[var(--cz-text-muted)] tabular-nums">
                        {formatDateTime(r.createdAt)}
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <StatusPill hidden={hidden} />
                      </td>

                      <td className="sticky right-0 bg-[var(--cz-window)] px-4 py-3.5 align-top">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setViewRow(r);
                              setOpenView(true);
                            }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] text-[var(--cz-text-muted)] transition hover:border-[var(--cz-border-strong)] hover:text-[var(--cz-text)]"
                            title="Xem chi tiết"
                            aria-label="Xem chi tiết đánh giá"
                          >
                            <IconInfo size={16} />
                          </button>

                          <button
                            type="button"
                            disabled={pendingId === r.id}
                            onClick={() => {
                              const rawHidden =
                                r?.hidden ?? r?.isHidden ?? r?.is_hidden;

                              openConfirmToggle({
                                id: r.id,
                                nextHidden,
                                prevHidden: hidden,
                                rawHidden,
                                row: r,
                              });
                            }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] text-[var(--cz-text-muted)] transition hover:border-[var(--cz-border-strong)] hover:text-[var(--cz-text)] disabled:opacity-50"
                            title={hidden ? "Hiện lại đánh giá" : "Ẩn đánh giá"}
                            aria-label={hidden ? "Hiện lại đánh giá" : "Ẩn đánh giá"}
                          >
                            {hidden ? (
                              <IconEye size={16} />
                            ) : (
                              <IconEyeOff size={16} />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-3 border-t border-[var(--cz-border)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs font-medium text-[var(--cz-text-muted)] tabular-nums">
            Hiển thị {showingFrom} – {showingTo} trong tổng số {total} đánh giá
          </div>

          {shouldShowPagination ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPage(page - 1)}
                disabled={page <= 1}
                className="rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--cz-text)] disabled:opacity-45"
              >
                Trước
              </button>

              <div className="rounded-[6px] border border-[var(--cz-border)] px-3 py-1.5 text-xs font-bold text-[var(--cz-text)] tabular-nums">
                {page} / {totalPages}
              </div>

              <button
                type="button"
                onClick={() => setPage(page + 1)}
                disabled={page >= totalPages}
                className="rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--cz-text)] disabled:opacity-45"
              >
                Sau
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* View Detail Dialog */}
      <Dialog
        open={openView}
        onClose={() => setOpenView(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Chi tiết đánh giá</DialogTitle>
        <DialogContent dividers>
          <div className="space-y-2.5 text-sm text-[var(--cz-text)]">
            <div>
              <span className="font-bold text-[var(--cz-text-muted)]">Khách hàng: </span>
              {viewRow?.userFullName}
            </div>
            <div>
              <span className="font-bold text-[var(--cz-text-muted)]">Email: </span>
              {viewRow?.userEmail}
            </div>
            <div>
              <span className="font-bold text-[var(--cz-text-muted)]">Phim: </span>
              {viewRow?.movieTitle}
            </div>

            <div className="flex items-center gap-2">
              <span className="font-bold text-[var(--cz-text-muted)]">Đánh giá: </span>
              {viewRow ? <Stars value={viewRow.rating} /> : null}
            </div>

            <div>
              <span className="font-bold text-[var(--cz-text-muted)]">Ngày đăng: </span>
              {formatDateTime(viewRow?.createdAt)}
            </div>

            <div>
              <span className="font-bold text-[var(--cz-text-muted)]">Trạng thái: </span>
              {viewRow ? (readHidden(viewRow as unknown as Record<string, unknown>) ? "Đã ẩn" : "Đang hiển thị") : "-"}
            </div>

            <div className="pt-1">
              <span className="font-bold text-[var(--cz-text-muted)]">Nội dung:</span>
              <div className="mt-1.5 whitespace-pre-wrap rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] p-3 text-[var(--cz-text)]">
                {viewRow?.comment ?? ""}
              </div>
            </div>
          </div>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 1.5 }}>
          <Button onClick={() => setOpenView(false)} variant="outlined" size="small">
            Đóng
          </Button>
        </DialogActions>
      </Dialog>

      {/* Confirm Toggle Visibility Dialog */}
      <Dialog
        open={openConfirm}
        onClose={closeConfirm}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Xác nhận thao tác</DialogTitle>

        <DialogContent dividers>
          <div className="space-y-2.5 text-sm text-[var(--cz-text)]">
            <div>
              {confirmData?.nextHidden ? (
                <>
                  Bạn có chắc chắn muốn{" "}
                  <b className="text-[var(--cz-danger)]">ẩn</b> đánh giá này khỏi giao diện
                  người dùng không?
                </>
              ) : (
                <>
                  Bạn có chắc chắn muốn{" "}
                  <b className="text-[var(--cz-success)]">hiện</b> lại đánh giá này không?
                </>
              )}
            </div>

            {confirmData?.row ? (
              <div className="rounded-[6px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] p-3">
                <div className="font-bold text-[var(--cz-text)]">
                  {confirmData.row.movieTitle ?? "-"}
                </div>
                <div className="text-xs text-[var(--cz-text-muted)]">
                  {confirmData.row.userFullName ?? "-"} •{" "}
                  {confirmData.row.userEmail ?? "-"}
                </div>
                <div className="mt-2 line-clamp-3 text-sm text-[var(--cz-text-muted)]">
                  {confirmData.row.comment ?? ""}
                </div>
              </div>
            ) : null}
          </div>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 1.5 }}>
          <Button onClick={closeConfirm} variant="outlined" size="small">
            Huỷ
          </Button>

          <Button
            onClick={() => {
              if (!confirmData) return;
              closeConfirm();
              runToggle(confirmData);
            }}
            variant="contained"
            size="small"
            color={confirmData?.nextHidden ? "error" : "success"}
            disabled={confirmData?.id != null && pendingId === confirmData.id}
          >
            {confirmData?.nextHidden ? "Ẩn đánh giá" : "Hiện lại"}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
