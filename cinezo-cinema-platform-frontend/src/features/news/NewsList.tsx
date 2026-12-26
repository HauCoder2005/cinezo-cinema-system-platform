"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useDebounce } from "use-debounce";
import { Post, IPost, type IPostPageResponse } from "@/types/data/post";
import { formatDateVi } from "@/utils/format";
import { PageContainer } from "@/components/ui/SectionWindow";
import ResilientImage from "@/components/common/ResilientImage";
import { ClientPagination } from "@/components/common/client";
import {
  ArrowRight,
  Calendar,
  Newspaper,
  RotateCcw,
  Search,
  X,
} from "lucide-react";

interface NewsListProps {
  initialData?: IPostPageResponse | null;
  initialPage?: number;
  initialPerPage?: number;
}

export default function NewsList({
  initialData,
  initialPage = 1,
  initialPerPage = 7,
}: NewsListProps) {
  const pathname = usePathname();
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch] = useDebounce(searchTerm, 220);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [sortKey, setSortKey] = useState<"newest" | "oldest">("newest");

  const [currentPage, setCurrentPage] = useState(Math.max(1, initialPage));
  const perPage = Math.max(1, initialPerPage);

  const updateQuery = useCallback(
    (next: { page?: string | number }) => {
      const nextPage = Math.max(1, Number(next.page || 1));
      setCurrentPage(nextPage);
      if (typeof window !== "undefined") {
        const qs = new URLSearchParams();
        if (nextPage > 1) qs.set("page", String(nextPage));
        if (perPage !== 7) qs.set("pageSize", String(perPage));
        const str = qs.toString();
        window.history.replaceState(null, "", str ? `${pathname}?${str}` : pathname);
      }
    },
    [pathname, perPage],
  );

  const { data, isLoading, isError, refetch } = useQuery({
    ...Post.getPosts(debouncedSearch.trim(), currentPage, perPage),
    initialData:
      currentPage === initialPage &&
      perPage === initialPerPage &&
      !debouncedSearch.trim()
        ? (initialData ?? undefined)
        : undefined,
  });

  const posts: IPost[] = useMemo(() => data?.data ?? [], [data]);
  const totalItems = Number(data?.totalItems ?? posts.length);
  const totalPages = Math.max(
    1,
    Number(data?.totalPages || Math.ceil(totalItems / perPage)),
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    posts.forEach((p) => {
      if (p.category && p.category.trim()) set.add(p.category.trim());
    });
    return Array.from(set);
  }, [posts]);

  const filteredPosts = useMemo(() => {
    let list = [...posts];

    if (selectedCategory) {
      list = list.filter(
        (p) => (p.category || "").trim().toLowerCase() === selectedCategory.toLowerCase(),
      );
    }

    if (debouncedSearch.trim()) {
      const q = debouncedSearch.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.title?.toLowerCase().includes(q) ||
          p.excerpt?.toLowerCase().includes(q) ||
          p.category?.toLowerCase().includes(q),
      );
    }

    if (sortKey === "oldest") {
      list.reverse();
    }

    return list;
  }, [posts, selectedCategory, debouncedSearch, sortKey]);

  const showSpotlight =
    currentPage === 1 && !debouncedSearch.trim() && !selectedCategory && filteredPosts.length >= 2;
  const spotlightPost = showSpotlight ? filteredPosts[0] : null;
  const gridPosts = showSpotlight ? filteredPosts.slice(1) : filteredPosts;

  const hasFilters = Boolean(searchTerm.trim() || selectedCategory);

  return (
    <main className="min-h-[calc(100vh-120px)] bg-[var(--cz-canvas)] py-8 sm:py-10">
      <PageContainer>
        {/* Clean Editorial Page Header */}
        <header className="mb-7 flex flex-col justify-between gap-5 border-b border-[var(--cz-border)] pb-6 lg:flex-row lg:items-end">
          <div className="flex items-start gap-3.5">
            <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[var(--cz-border)] bg-[var(--cz-window)] text-[var(--cz-brand-blue)] shadow-xs">
              <Newspaper className="h-5 w-5" strokeWidth={1.85} />
            </div>
            <div>
              <h1 className="font-heading text-2xl font-bold tracking-tight text-[var(--cz-text)] sm:text-3xl">
                Tin Mới & Ưu Đãi
              </h1>
              <p className="mt-1 text-sm text-[var(--cz-text-muted)]">
                Cập nhật tin điện ảnh nóng hổi, lịch sự kiện và khuyến mãi vé bắp nước độc quyền.
              </p>
            </div>
          </div>

          {/* Search & Sort Controls */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-64 lg:w-72">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cz-text-subtle)]"
                strokeWidth={1.85}
              />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm bài viết, ưu đãi..."
                aria-label="Tìm kiếm bài viết"
                className="h-10 w-full rounded-[8px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] pl-10 pr-9 text-sm font-medium text-[var(--cz-text)] placeholder:text-[var(--cz-text-subtle)] transition-colors focus:border-[var(--cz-brand-blue)] focus:outline-none"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  aria-label="Xóa từ khóa"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-[5px] p-1 text-[var(--cz-text-muted)] transition-colors hover:bg-[var(--cz-subtle)] hover:text-[var(--cz-text)]"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
              )}
            </div>

            <div className="inline-flex h-10 shrink-0 items-center rounded-[8px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] p-1">
              <button
                type="button"
                onClick={() => setSortKey("newest")}
                className={`h-full rounded-[5px] px-3 text-xs font-semibold transition-colors sm:text-sm ${
                  sortKey === "newest"
                    ? "bg-[var(--cz-brand-blue)] text-white"
                    : "text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
                }`}
              >
                Mới nhất
              </button>
              <button
                type="button"
                onClick={() => setSortKey("oldest")}
                className={`h-full rounded-[5px] px-3 text-xs font-semibold transition-colors sm:text-sm ${
                  sortKey === "oldest"
                    ? "bg-[var(--cz-brand-blue)] text-white"
                    : "text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
                }`}
              >
                Cũ nhất
              </button>
            </div>
          </div>
        </header>

        {/* Minimal Category Filter Row */}
        {categories.length > 0 && (
          <div className="mb-7 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory("")}
              className={`rounded-[8px] border px-3.5 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                selectedCategory === ""
                  ? "border-[var(--cz-brand-blue)] bg-[var(--cz-brand-blue)] text-white"
                  : "border-[var(--cz-border-strong)] bg-[var(--cz-window)] text-[var(--cz-text-muted)] hover:border-[var(--cz-brand-blue)] hover:text-[var(--cz-text)]"
              }`}
            >
              Tất cả bài viết
            </button>
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(active ? "" : cat)}
                  className={`rounded-[8px] border px-3.5 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                    active
                      ? "border-[var(--cz-brand-blue)] bg-[var(--cz-brand-blue)] text-white"
                      : "border-[var(--cz-border-strong)] bg-[var(--cz-window)] text-[var(--cz-text-muted)] hover:border-[var(--cz-brand-blue)] hover:text-[var(--cz-text)]"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        {/* Content States */}
        {isLoading ? (
          <div className="space-y-6">
            <div className="h-[320px] animate-pulse rounded-[10px] bg-[var(--cz-subtle)]" />
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-[320px] animate-pulse rounded-[10px] bg-[var(--cz-subtle)]" />
              ))}
            </div>
          </div>
        ) : isError ? (
          <div className="rounded-[10px] border border-[var(--cz-danger)]/40 bg-[var(--cz-window)] px-6 py-16 text-center">
            <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--cz-danger-soft)] text-[var(--cz-danger)]">
              <Newspaper className="h-5 w-5" strokeWidth={1.85} />
            </div>
            <p className="font-heading text-lg font-bold text-[var(--cz-text)]">
              Không thể tải tin tức & ưu đãi
            </p>
            <p className="mt-1 text-sm text-[var(--cz-text-muted)]">
              Đã có lỗi khi kết nối dữ liệu. Vui lòng thử lại.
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
        ) : filteredPosts.length === 0 ? (
          <div className="rounded-[10px] border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-6 py-16 text-center">
            <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--cz-border)] bg-[var(--cz-elevated)] text-[var(--cz-text-muted)]">
              <Newspaper className="h-5 w-5" strokeWidth={1.85} />
            </div>
            <p className="font-heading text-lg font-bold text-[var(--cz-text)]">
              Chưa có bài viết phù hợp
            </p>
            <p className="mt-1 text-sm text-[var(--cz-text-muted)]">
              {hasFilters
                ? "Thử đổi từ khóa tìm kiếm hoặc chọn danh mục khác."
                : "Các tin tức điện ảnh và chương trình ưu đãi mới sẽ sớm được cập nhật."}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setSelectedCategory("");
                }}
                className="mt-5 inline-flex h-10 items-center rounded-[8px] border border-[var(--cz-brand-blue)] px-5 text-sm font-bold text-[var(--cz-brand-blue)] transition-colors hover:bg-[var(--cz-brand-blue)] hover:text-white"
              >
                Xem tất cả bài viết
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-8">
            {/* Editorial Featured Spotlight */}
            {spotlightPost && (
              <Link
                href={`/news/${spotlightPost.id}`}
                className="group grid grid-cols-1 overflow-hidden rounded-[10px] border border-[var(--cz-border)] bg-[var(--cz-window)] shadow-[var(--cz-shadow-window)] transition-colors hover:border-[var(--cz-border-strong)] lg:grid-cols-12"
              >
                <div className="aspect-[16/9] overflow-hidden bg-[var(--cz-subtle)] lg:col-span-7 lg:aspect-auto lg:min-h-[340px]">
                  <ResilientImage
                    src={spotlightPost.coverUrl}
                    alt={spotlightPost.title}
                    loading="eager"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex flex-col justify-center p-6 sm:p-8 lg:col-span-5 lg:p-9">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="rounded-[5px] bg-[var(--cz-brand-blue-soft)] px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-[var(--cz-brand-blue)]">
                      {spotlightPost.category || "Nổi bật"}
                    </span>
                    {spotlightPost.publishedAt && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--cz-text-muted)]">
                        <Calendar className="h-3.5 w-3.5" strokeWidth={1.85} />
                        {formatDateVi(spotlightPost.publishedAt)}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-4 font-heading text-2xl font-bold leading-snug text-[var(--cz-text)] transition-colors group-hover:text-[var(--cz-brand-blue)] sm:text-[26px]">
                    {spotlightPost.title}
                  </h2>
                  {spotlightPost.excerpt && (
                    <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-[var(--cz-text-muted)] sm:text-[15px]">
                      {spotlightPost.excerpt}
                    </p>
                  )}
                  <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-[var(--cz-brand-blue)]">
                    Đọc bài viết
                    <ArrowRight
                      className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                      strokeWidth={2}
                    />
                  </span>
                </div>
              </Link>
            )}

            {/* 3-Column News Grid */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {gridPosts.map((post) => (
                <Link
                  key={post.id}
                  href={`/news/${post.id}`}
                  className="group flex h-full flex-col overflow-hidden rounded-[10px] border border-[var(--cz-border)] bg-[var(--cz-window)] shadow-[var(--cz-shadow-window)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--cz-border-strong)]"
                >
                  <div className="aspect-[16/9] w-full overflow-hidden bg-[var(--cz-subtle)]">
                    <ResilientImage
                      src={post.coverUrl}
                      alt={post.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-[5px] bg-[var(--cz-brand-blue-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--cz-brand-blue)]">
                        {post.category || "Tin tức"}
                      </span>
                      {post.publishedAt && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--cz-text-muted)]">
                          <Calendar className="h-3.5 w-3.5" strokeWidth={1.85} />
                          {formatDateVi(post.publishedAt)}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-3 line-clamp-2 font-heading text-lg font-bold leading-snug text-[var(--cz-text)] transition-colors group-hover:text-[var(--cz-brand-blue)]">
                      {post.title}
                    </h3>

                    {post.excerpt && (
                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[var(--cz-text-muted)]">
                        {post.excerpt}
                      </p>
                    )}

                    <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-[var(--cz-brand-blue)]">
                      Xem chi tiết
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                        strokeWidth={2}
                      />
                    </span>
                  </div>
                </Link>
              ))}
            </div>

            {/* Clean Pagination */}
            <ClientPagination
              page={currentPage}
              totalPages={totalPages}
              onPageChange={(nextPage) => updateQuery({ page: String(nextPage) })}
              ariaLabel="Phân trang tin tức"
              className="pt-4"
            />
          </div>
        )}
      </PageContainer>
    </main>
  );
}
