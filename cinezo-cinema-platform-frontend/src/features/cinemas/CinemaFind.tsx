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
  IconArrowUpRight,
  IconBuilding,
  IconClose,
  IconMapPin,
  IconPhone,
  IconReset,
  IconSearch,
  IconTicket,
} from "@/components/icons/CinezoIcons";
import { ClientPagination } from "@/components/common/client";
import { isRecordActive } from "@/utils/format";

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
    <main className="min-h-[calc(100vh-120px)] bg-[var(--cz-canvas)] py-5 sm:py-10">
      <PageContainer>
        {/* Clean Editorial Page Header */}
        <header className="mb-5 flex flex-col justify-between gap-3.5 border-b border-[var(--cz-border)] pb-4 sm:mb-8 sm:gap-5 sm:pb-6 lg:flex-row lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <IconBuilding size={22} className="shrink-0 text-[var(--cz-text)] sm:h-[26px] sm:w-[26px]" />
              <h1 className="font-heading text-xl font-bold tracking-tight text-[var(--cz-text)] sm:text-3xl">
                <span className="sm:hidden">Cụm Rạp</span>
                <span className="hidden sm:inline">Hệ Thống Cụm Rạp</span>
              </h1>
              {!isLoading && !isError && (
                <span className="inline-flex items-center rounded-full border border-[var(--cz-border)] bg-[var(--cz-window)] px-2.5 py-0.5 text-xs font-semibold text-[var(--cz-text-muted)]">
                  {total} cụm rạp
                </span>
              )}
            </div>
            <p className="mt-1.5 hidden text-sm text-[var(--cz-text-muted)] sm:block">
              Tìm cụm rạp Cinezo gần bạn nhất — phòng chiếu 2D, 3D, IMAX cùng vào rạp bằng mã QR tức thì.
            </p>
          </div>

          {/* Compact Search Input */}
          <div className="relative w-full lg:w-80">
            <IconSearch
              size={15}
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
              className="h-10 w-full rounded-[8px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] pl-10 pr-9 text-sm font-medium text-[var(--cz-text)] placeholder:text-[var(--cz-text-subtle)] transition-colors focus:border-[var(--cz-brand-blue)] focus:outline-none"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setPage(1);
                }}
                aria-label="Xóa từ khóa tìm rạp"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-[5px] p-1 text-[var(--cz-text-muted)] transition-colors hover:bg-[var(--cz-subtle)] hover:text-[var(--cz-text)]"
              >
                <IconClose size={13} />
              </button>
            )}
          </div>
        </header>

        {/* States */}
        {isLoading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-[380px] animate-pulse rounded-[10px] border border-[var(--cz-border)] bg-[var(--cz-subtle)]"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-[10px] border border-[var(--cz-danger)]/40 bg-[var(--cz-window)] px-6 py-16 text-center">
            <IconBuilding size={28} className="mx-auto mb-3 text-[var(--cz-danger)]" />
            <p className="font-heading text-lg font-bold text-[var(--cz-text)]">
              Không thể tải danh sách cụm rạp
            </p>
            <p className="mt-1 text-sm text-[var(--cz-text-muted)]">
              Vui lòng kiểm tra kết nối máy chủ rồi thử lại.
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-5 inline-flex h-10 items-center gap-2 rounded-[8px] bg-[var(--cz-brand-blue)] px-5 text-sm font-bold text-white transition-colors hover:bg-[var(--cz-brand-blue-hover)]"
            >
              <IconReset size={15} />
              Tải lại ngay
            </button>
          </div>
        ) : cinemas.length === 0 ? (
          <div className="rounded-[10px] border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-6 py-16 text-center">
            <IconBuilding size={28} className="mx-auto mb-3 text-[var(--cz-text-muted)]" />
            <p className="font-heading text-lg font-bold text-[var(--cz-text)]">
              Không tìm thấy cụm rạp phù hợp
            </p>
            <p className="mt-1 text-sm text-[var(--cz-text-muted)]">
              Thử nhập tên quận, thành phố hoặc xóa từ khóa tìm kiếm.
            </p>
            {searchTerm && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setPage(1);
                }}
                className="mt-5 inline-flex h-10 items-center rounded-[8px] border border-[var(--cz-brand-blue)] px-5 text-sm font-bold text-[var(--cz-brand-blue)] transition-colors hover:bg-[var(--cz-brand-blue)] hover:text-white"
              >
                Xem tất cả rạp
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3.5 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
              {cinemas.map((cinema, idx) => {
                const isHighlighted = highlightedId > 0 && cinema.id === highlightedId;
                const fallbackImg = FALLBACK_CINEMA_IMAGES[idx % FALLBACK_CINEMA_IMAGES.length];
                const mapsQuery = encodeURIComponent(
                  `${cinema.name} ${cinema.address || ""}`.trim(),
                );

                return (
                  <article
                    key={cinema.id}
                    className={`group flex h-full flex-col overflow-hidden rounded-[10px] border bg-[var(--cz-window)] shadow-[var(--cz-shadow-window)] transition-all duration-200 hover:-translate-y-0.5 ${
                      isHighlighted
                        ? "border-[var(--cz-brand-blue)] ring-2 ring-[var(--cz-brand-blue)]/25"
                        : "border-[var(--cz-border)] hover:border-[var(--cz-border-strong)]"
                    }`}
                  >
                    {/* Crisp 16:10 Cinema Photo */}
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-[var(--cz-subtle)] sm:aspect-[16/10]">
                      <ResilientImage
                        src={cinema.imageUrl}
                        fallback={fallbackImg}
                        alt={cinema.name}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                      <div className="absolute left-3 top-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold backdrop-blur-md ${
                            !isRecordActive(cinema.isActive)
                              ? "bg-amber-500/90 text-slate-950"
                              : "bg-zinc-950/70 text-white"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              !isRecordActive(cinema.isActive) ? "bg-slate-950" : "bg-emerald-400"
                            }`}
                          />
                          {!isRecordActive(cinema.isActive) ? "Tạm bảo trì" : "Đang mở cửa"}
                        </span>
                      </div>
                    </div>

                    {/* Cinema Details */}
                    <div className="flex flex-1 flex-col p-3.5 sm:p-5">
                      <h2 className="font-heading text-base font-bold text-[var(--cz-text)] transition-colors group-hover:text-[var(--cz-brand-blue)] sm:text-xl">
                        {cinema.name}
                      </h2>

                      <div className="mt-2 space-y-1.5 text-xs text-[var(--cz-text-muted)] sm:mt-3 sm:space-y-2 sm:text-sm">
                        <p className="flex items-start gap-2">
                          <IconMapPin
                            size={14}
                            className="mt-0.5 shrink-0 text-[var(--cz-text-subtle)] sm:h-[15px] sm:w-[15px]"
                          />
                          <span className="line-clamp-1 leading-snug sm:line-clamp-none">
                            {cinema.address || "Đang cập nhật địa chỉ"}
                          </span>
                        </p>

                        {cinema.phone && (
                          <p className="flex items-center gap-2">
                            <IconPhone
                              size={13}
                              className="shrink-0 text-[var(--cz-text-subtle)] sm:h-[14px] sm:w-[14px]"
                            />
                            <span className="font-mono text-xs font-medium text-[var(--cz-text)] sm:text-[13px]">
                              {cinema.phone}
                            </span>
                          </p>
                        )}
                      </div>

                      {cinema.description && (
                        <p className="mt-3 hidden line-clamp-2 text-xs leading-relaxed text-[var(--cz-text-muted)] sm:block sm:text-sm">
                          {cinema.description}
                        </p>
                      )}

                      {/* Actions */}
                      <div className="mt-auto flex items-center gap-2 pt-3.5 sm:gap-2.5 sm:pt-5">
                        <Link
                          href="/movies"
                          className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[8px] bg-[var(--cz-accent)] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[var(--cz-accent-hover)] sm:h-10 sm:gap-2 sm:px-4 sm:text-sm"
                        >
                          <IconTicket size={14} className="sm:h-[15px] sm:w-[15px]" />
                          <span className="sm:hidden">Lịch chiếu</span>
                          <span className="hidden sm:inline">Xem lịch chiếu</span>
                        </Link>
                        {cinema.address && (
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-9 items-center justify-center gap-1 rounded-[8px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-3 text-xs font-semibold text-[var(--cz-text)] transition-colors hover:border-[var(--cz-brand-blue)] hover:text-[var(--cz-brand-blue)] sm:h-10 sm:gap-1.5 sm:px-3.5 sm:text-sm"
                          >
                            Bản đồ
                            <IconArrowUpRight size={13} />
                          </a>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <ClientPagination
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
              ariaLabel="Phân trang cụm rạp"
              className="mt-10"
            />
          </>
        )}
      </PageContainer>
    </main>
  );
}
