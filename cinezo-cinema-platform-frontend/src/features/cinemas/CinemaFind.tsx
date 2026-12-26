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
import { ClientPagination } from "@/components/common/client";
import { isRecordActive } from "@/utils/format";
import {
  ArrowUpRight,
  Building2,
  MapPin,
  Phone,
  RotateCcw,
  Search,
  Ticket,
  X,
} from "lucide-react";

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
    <main className="min-h-[calc(100vh-120px)] bg-[var(--cz-canvas)] py-8 sm:py-10">
      <PageContainer>
        {/* Clean Editorial Page Header */}
        <header className="mb-8 flex flex-col justify-between gap-5 border-b border-[var(--cz-border)] pb-6 lg:flex-row lg:items-end">
          <div className="flex items-start gap-3.5">
            <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[var(--cz-border)] bg-[var(--cz-window)] text-[var(--cz-brand-blue)] shadow-xs">
              <Building2 className="h-5 w-5" strokeWidth={1.85} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-heading text-2xl font-bold tracking-tight text-[var(--cz-text)] sm:text-3xl">
                  Hệ Thống Cụm Rạp
                </h1>
                {!isLoading && !isError && (
                  <span className="inline-flex items-center rounded-full border border-[var(--cz-border)] bg-[var(--cz-window)] px-2.5 py-0.5 text-xs font-semibold text-[var(--cz-text-muted)]">
                    {total} cụm rạp
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-[var(--cz-text-muted)]">
                Tìm cụm rạp Cinezo gần bạn nhất — phòng chiếu 2D, 3D, IMAX cùng check-in QR tức thì.
              </p>
            </div>
          </div>

          {/* Compact Search Input */}
          <div className="relative w-full lg:w-80">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cz-text-subtle)]"
              strokeWidth={1.85}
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
                <X className="h-3.5 w-3.5" strokeWidth={2} />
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
            <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--cz-danger-soft)] text-[var(--cz-danger)]">
              <Building2 className="h-5 w-5" strokeWidth={1.85} />
            </div>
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
              <RotateCcw className="h-4 w-4" strokeWidth={2} />
              Tải lại ngay
            </button>
          </div>
        ) : cinemas.length === 0 ? (
          <div className="rounded-[10px] border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-6 py-16 text-center">
            <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--cz-border)] bg-[var(--cz-elevated)] text-[var(--cz-text-muted)]">
              <Building2 className="h-5 w-5" strokeWidth={1.85} />
            </div>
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
                    className={`group flex h-full flex-col overflow-hidden rounded-[10px] border bg-[var(--cz-window)] shadow-[var(--cz-shadow-window)] transition-all duration-200 hover:-translate-y-0.5 ${
                      isHighlighted
                        ? "border-[var(--cz-brand-blue)] ring-2 ring-[var(--cz-brand-blue)]/25"
                        : "border-[var(--cz-border)] hover:border-[var(--cz-border-strong)]"
                    }`}
                  >
                    {/* Crisp 16:10 Cinema Photo */}
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--cz-subtle)]">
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
                    <div className="flex flex-1 flex-col p-5">
                      <h2 className="font-heading text-lg font-bold text-[var(--cz-text)] transition-colors group-hover:text-[var(--cz-brand-blue)] sm:text-xl">
                        {cinema.name}
                      </h2>

                      <div className="mt-3 space-y-2 text-sm text-[var(--cz-text-muted)]">
                        <p className="flex items-start gap-2">
                          <MapPin
                            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--cz-text-subtle)]"
                            strokeWidth={1.85}
                          />
                          <span className="leading-snug">
                            {cinema.address || "Đang cập nhật địa chỉ"}
                          </span>
                        </p>

                        {cinema.phone && (
                          <p className="flex items-center gap-2">
                            <Phone
                              className="h-4 w-4 shrink-0 text-[var(--cz-text-subtle)]"
                              strokeWidth={1.85}
                            />
                            <span className="font-mono text-[13px] font-medium text-[var(--cz-text)]">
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
                          className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-[8px] bg-[var(--cz-accent)] px-4 text-sm font-bold text-white transition-colors hover:bg-[var(--cz-accent-hover)]"
                        >
                          <Ticket className="h-4 w-4" strokeWidth={1.85} />
                          Xem lịch chiếu
                        </Link>
                        {cinema.address && (
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[8px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-3.5 text-sm font-semibold text-[var(--cz-text)] transition-colors hover:border-[var(--cz-brand-blue)] hover:text-[var(--cz-brand-blue)]"
                          >
                            Bản đồ
                            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} />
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
