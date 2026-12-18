"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useDebounce } from "use-debounce";
import type { IPaginateResponse } from "@/types/core/api-types";
import { Cinema } from "@/types/data/cinema/cinema";
import { ICinema } from "@/types/data/cinema/type";
import { PageContainer } from "@/components/ui/SectionWindow";
import ResilientImage from "@/components/common/ResilientImage";
import {
  IconBuilding,
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconMapPin,
  IconPhone,
  IconReset,
  IconSearch,
  IconTicket,
} from "@/components/icons/CinezoIcons";

const FALLBACK_CINEMA_IMAGES = [
  "/cinemas/cinema-1.jpeg",
  "/cinemas/cinema-2.jpeg",
  "/cinemas/cinema-3.jpeg",
  "/cinemas/cinema-4.jpeg",
  "/cinemas/cinema-5.jpeg",
];

interface CinemaFindProps {
  initialData?: IPaginateResponse<ICinema> | null;
}

export default function CinemaFind({ initialData }: CinemaFindProps) {
  const [highlightedId, setHighlightedId] = useState(0);

  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get("cinemaId") || 0);
    if (id > 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setHighlightedId(id);
    }
  }, []);

  const [page, setPage] = useState(1);
  const perPage = 6;

  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch] = useDebounce(searchTerm, 260);

  const { data, isLoading, isError, refetch } = useQuery({
    ...Cinema.getCinemaPublic({
      page,
      perPage,
      search: debouncedSearch.trim() || undefined,
    }),
    initialData:
      page === 1 && !debouncedSearch.trim() ? (initialData ?? undefined) : undefined,
  });

  const cinemas: ICinema[] = useMemo(() => {
    const raw = data as any;
    if (Array.isArray(raw?.data)) return raw.data;
    if (Array.isArray(raw?.data?.data)) return raw.data.data;
    if (Array.isArray(raw)) return raw;
    return [];
  }, [data]);

  const total: number = (data as any)?.meta?.total ?? cinemas.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));

  return (
    <main className="min-h-[calc(100vh-120px)] bg-[var(--cz-canvas)] py-8 sm:py-12">
      <PageContainer>
        {/* Page Header Banner */}
        <div className="mb-8 rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-6 shadow-[var(--cz-shadow-window)] sm:p-8">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div className="flex items-start gap-3.5">
              <span className="mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] text-[var(--cz-accent)]">
                <IconBuilding size={22} />
              </span>
              <div>
                <h1 className="font-heading text-2xl font-bold text-[var(--cz-text)] sm:text-3xl lg:text-4xl">
                  Hệ Thống Cụm Rạp Cinezo
                </h1>
                <p className="mt-1 text-sm text-[var(--cz-text-muted)] sm:text-base">
                  Tìm cụm rạp Cinezo gần bạn nhất — màn ảnh sắc nét, âm thanh sống động và đặt ghế tức thì.
                </p>
              </div>
            </div>

            {/* Search Input */}
            <div className="relative w-full lg:w-96">
              <IconSearch
                size={18}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cz-text-subtle)]"
              />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm theo tên rạp hoặc địa chỉ..."
                aria-label="Tìm kiếm cụm rạp"
                className="h-11 w-full rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] pl-10 pr-9 text-sm font-medium text-[var(--cz-text)] placeholder:text-[var(--cz-text-subtle)] focus:border-[var(--cz-brand-blue)] focus:outline-none"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    setPage(1);
                  }}
                  aria-label="Xóa từ khóa tìm rạp"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-[4px] p-1 text-[var(--cz-text-muted)] hover:bg-[var(--cz-subtle)]"
                >
                  <IconClose size={15} />
                </button>
              )}
            </div>
          </div>

          {/* Highlight Specs Strip */}
          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[var(--cz-border)] pt-5 text-xs font-bold text-[var(--cz-text-muted)] sm:text-sm">
            <span className="rounded-[4px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-3 py-1.5 text-[var(--cz-text)]">
              Tổng số cụm rạp: <strong className="text-[var(--cz-brand-blue)]">{total}</strong>
            </span>
            <span className="rounded-[4px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] px-3 py-1.5">
              Phòng chiếu 2D · 3D · IMAX
            </span>
            <span className="rounded-[4px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] px-3 py-1.5">
              Âm thanh Dolby Atmos
            </span>
            <span className="rounded-[4px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] px-3 py-1.5">
              Check-in QR không cần in vé
            </span>
          </div>
        </div>

        {/* States */}
        {isLoading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-[390px] animate-pulse rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-subtle)]"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-[8px] border border-[var(--cz-danger)] bg-[var(--cz-window)] py-16 text-center">
            <p className="font-heading text-xl font-bold text-[var(--cz-text)]">
              Không thể tải danh sách cụm rạp
            </p>
            <p className="mt-1.5 text-sm text-[var(--cz-text-muted)]">
              Vui lòng kiểm tra kết nối máy chủ rồi thử lại.
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-5 inline-flex items-center gap-2 rounded-[6px] bg-[var(--cz-accent)] px-6 py-2.5 text-sm font-bold text-white hover:bg-[var(--cz-accent-hover)]"
            >
              <IconReset size={16} />
              Tải lại ngay
            </button>
          </div>
        ) : cinemas.length === 0 ? (
          <div className="rounded-[8px] border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-window)] py-16 text-center">
            <p className="font-heading text-xl font-bold text-[var(--cz-text)]">
              Không tìm thấy cụm rạp phù hợp
            </p>
            <p className="mt-1.5 text-sm text-[var(--cz-text-muted)]">
              Thử nhập tên quận, thành phố hoặc xóa từ khóa tìm kiếm.
            </p>
            {searchTerm && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setPage(1);
                }}
                className="mt-5 rounded-[6px] border border-[var(--cz-brand-blue)] px-5 py-2.5 text-sm font-bold text-[var(--cz-brand-blue)] hover:border-[var(--cz-brand-blue-fill)] hover:bg-[var(--cz-brand-blue-fill)] hover:text-white"
              >
                Xem tất cả rạp
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {cinemas.map((cinema, idx) => {
                const isHighlighted = highlightedId > 0 && cinema.id === highlightedId;
                const fallbackImg = FALLBACK_CINEMA_IMAGES[idx % FALLBACK_CINEMA_IMAGES.length];
                const mapsQuery = encodeURIComponent(
                  `${cinema.name} ${cinema.address || ""}`.trim(),
                );

                return (
                  <article
                    key={cinema.id}
                    className={`group flex h-full flex-col overflow-hidden rounded-[8px] border bg-[var(--cz-window)] shadow-[var(--cz-shadow-window)] transition-transform duration-200 hover:-translate-y-1 ${
                      isHighlighted
                        ? "border-[var(--cz-brand-blue)] ring-2 ring-[var(--cz-brand-blue)]/30"
                        : "border-[var(--cz-border)] hover:border-[var(--cz-border-strong)]"
                    }`}
                  >
                    {/* Crisp 16:10 Cinema Photo */}
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--cz-subtle)]">
                      <ResilientImage
                        src={cinema.imageUrl}
                        fallback={fallbackImg}
                        alt={cinema.name}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                      <div className="absolute left-3 top-3 flex items-center gap-2">
                        <span
                          className={`rounded-[4px] px-2.5 py-1 text-xs font-bold shadow-sm ${
                            cinema.isActive === false
                              ? "bg-amber-500 text-slate-950"
                              : "bg-emerald-600 text-white"
                          }`}
                        >
                          {cinema.isActive === false ? "Tạm bảo trì" : "Đang mở cửa"}
                        </span>
                      </div>
                    </div>

                    {/* Cinema Details */}
                    <div className="flex flex-1 flex-col p-5 sm:p-6">
                      <h2 className="font-heading text-xl font-bold text-[var(--cz-brand-blue)] transition-colors group-hover:text-[var(--cz-accent)]">
                        {cinema.name}
                      </h2>

                      <div className="mt-3 space-y-2.5 text-sm text-[var(--cz-text-muted)]">
                        <p className="flex items-start gap-2.5">
                          <IconMapPin size={17} className="mt-0.5 shrink-0 text-[var(--cz-accent)]" />
                          <span className="leading-snug">
                            {cinema.address || "Đang cập nhật địa chỉ"}
                          </span>
                        </p>

                        {cinema.phone && (
                          <p className="flex items-center gap-2.5">
                            <IconPhone size={16} className="shrink-0 text-[var(--cz-brand-blue)]" />
                            <span className="font-mono font-semibold text-[var(--cz-text)]">
                              {cinema.phone}
                            </span>
                          </p>
                        )}
                      </div>

                      {cinema.description && (
                        <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[var(--cz-text-muted)] sm:text-sm">
                          {cinema.description}
                        </p>
                      )}

                      {/* Actions */}
                      <div className="mt-auto flex items-center gap-2.5 pt-5">
                        <Link
                          href="/movies"
                          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-[6px] bg-[var(--cz-accent)] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[var(--cz-accent-hover)]"
                        >
                          <IconTicket size={17} className="text-[#FFE066]" />
                          Xem lịch chiếu
                        </Link>
                        {cinema.address && (
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-3.5 py-2 text-sm font-bold text-[var(--cz-text)] transition-colors hover:border-[var(--cz-brand-blue)] hover:text-[var(--cz-brand-blue)]"
                          >
                            <IconMapPin size={15} />
                            Bản đồ
                          </a>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {totalPages > 1 && (
              <nav
                aria-label="Phân trang cụm rạp"
                className="mt-12 flex items-center justify-center gap-2"
              >
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex h-10 items-center gap-1 rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-3.5 text-sm font-bold text-[var(--cz-text)] hover:border-[var(--cz-brand-blue)] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <IconChevronLeft size={16} />
                  Trước
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPage(p)}
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-[6px] border text-sm font-bold ${
                      p === page
                        ? "border-[var(--cz-brand-blue-fill)] bg-[var(--cz-brand-blue-fill)] text-white"
                        : "border-[var(--cz-border-strong)] bg-[var(--cz-window)] text-[var(--cz-text)] hover:border-[var(--cz-brand-blue)]"
                    }`}
                  >
                    {p}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex h-10 items-center gap-1 rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-3.5 text-sm font-bold text-[var(--cz-text)] hover:border-[var(--cz-brand-blue)] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Sau
                  <IconChevronRight size={16} />
                </button>
              </nav>
            )}
          </>
        )}
      </PageContainer>
    </main>
  );
}
