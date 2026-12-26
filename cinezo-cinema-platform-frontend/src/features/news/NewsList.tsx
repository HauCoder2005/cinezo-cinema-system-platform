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
import {
  ClientFilterChips,
  ClientPagination,
  ClientSearchInput,
  ClientStateBox,
} from "@/components/common/client";
import {
  IconCalendar,
  IconChevronRight,
  IconNews,
} from "@/components/icons/CinezoIcons";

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
    <main className="min-h-[calc(100vh-120px)] bg-[var(--cz-canvas)] py-8 sm:py-12">
      <PageContainer>
        {/* Page Header */}
        <div className="mb-8 rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-6 shadow-[var(--cz-shadow-window)] sm:p-8">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div className="flex items-start gap-3.5">
              <span className="mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] border border-[var(--cz-border)] bg-[var(--cz-elevated)] text-[var(--cz-accent)]">
                <IconNews size={22} />
              </span>
              <div>
                <h1 className="font-heading text-2xl font-bold text-[var(--cz-text)] sm:text-3xl lg:text-4xl">
                  Tin Mới & Ưu Đãi Cinezo
                </h1>
                <p className="mt-1 text-sm text-[var(--cz-text-muted)] sm:text-base">
                  Cập nhật tin điện ảnh nóng hổi, lịch sự kiện và khuyến mãi vé bắp nước độc quyền.
                </p>
              </div>
            </div>

            {/* Search & Sort Controls */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <ClientSearchInput
                value={searchTerm}
                onChange={setSearchTerm}
                placeholder="Tìm bài viết, ưu đãi..."
                ariaLabel="Tìm kiếm bài viết"
                clearAriaLabel="Xóa từ khóa"
                className="w-full sm:w-72"
                surface="elevated"
              />

              <div className="inline-flex h-11 shrink-0 items-center overflow-hidden rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] p-1">
                <button
                  type="button"
                  onClick={() => setSortKey("newest")}
                  className={`h-full whitespace-nowrap rounded-[4px] px-3.5 text-xs font-bold transition-colors sm:text-sm ${
                    sortKey === "newest"
                      ? "bg-[var(--cz-brand-blue-fill)] text-white"
                      : "text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
                  }`}
                >
                  Mới nhất
                </button>
                <button
                  type="button"
                  onClick={() => setSortKey("oldest")}
                  className={`h-full whitespace-nowrap rounded-[4px] px-3.5 text-xs font-bold transition-colors sm:text-sm ${
                    sortKey === "oldest"
                      ? "bg-[var(--cz-brand-blue-fill)] text-white"
                      : "text-[var(--cz-text-muted)] hover:text-[var(--cz-text)]"
                  }`}
                >
                  Cũ nhất
                </button>
              </div>
            </div>
          </div>

          {categories.length > 0 && (
            <ClientFilterChips
              options={categories.map((cat) => ({ value: cat, label: cat }))}
              value={selectedCategory}
              onChange={setSelectedCategory}
              allLabel="Tất cả bài viết"
              surface="elevated"
              size="sm"
              className="mt-5 border-t border-[var(--cz-border)] pt-5"
            />
          )}
        </div>

        {/* Content States */}
        {isLoading ? (
          <div className="space-y-6">
            <div className="h-[320px] animate-pulse rounded-[8px] bg-[var(--cz-subtle)]" />
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-[320px] animate-pulse rounded-[8px] bg-[var(--cz-subtle)]" />
              ))}
            </div>
          </div>
        ) : isError ? (
          <ClientStateBox
            variant="error"
            title="Không thể tải tin tức & ưu đãi"
            description="Đã có lỗi khi kết nối dữ liệu. Vui lòng thử lại."
            actionLabel="Tải lại ngay"
            onAction={() => refetch()}
          />
        ) : filteredPosts.length === 0 ? (
          <ClientStateBox
            variant="empty"
            title="Chưa có bài viết phù hợp"
            description="Thử đổi từ khóa tìm kiếm hoặc chọn danh mục khác."
            actionLabel={hasFilters ? "Xem tất cả bài viết" : undefined}
            onAction={
              hasFilters
                ? () => {
                    setSearchTerm("");
                    setSelectedCategory("");
                  }
                : undefined
            }
          />
        ) : (
          <div className="space-y-8">
            {/* Editorial Featured Spotlight */}
            {spotlightPost && (
              <Link
                href={`/news/${spotlightPost.id}`}
                className="group grid grid-cols-1 overflow-hidden rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-window)] shadow-[var(--cz-shadow-window)] transition-colors hover:border-[var(--cz-border-strong)] lg:grid-cols-12"
              >
                <div className="aspect-[16/9] overflow-hidden bg-[var(--cz-subtle)] lg:col-span-7 lg:aspect-auto lg:min-h-[340px]">
                  <ResilientImage
                    src={spotlightPost.coverUrl}
                    alt={spotlightPost.title}
                    loading="eager"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex flex-col justify-center p-6 sm:p-8 lg:col-span-5 lg:p-10">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="rounded-[4px] bg-[#FFB43B] px-2.5 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-950">
                      {spotlightPost.category || "Nổi bật"}
                    </span>
                    {spotlightPost.publishedAt && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cz-text-muted)]">
                        <IconCalendar size={14} />
                        {formatDateVi(spotlightPost.publishedAt)}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-4 font-heading text-2xl font-bold leading-snug text-[var(--cz-text)] transition-colors group-hover:text-[var(--cz-brand-blue)] sm:text-3xl">
                    {spotlightPost.title}
                  </h2>
                  {spotlightPost.excerpt && (
                    <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-[var(--cz-text-muted)] sm:text-base">
                      {spotlightPost.excerpt}
                    </p>
                  )}
                  <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-[var(--cz-accent)]">
                    Đọc bài viết chi tiết
                    <IconChevronRight size={16} />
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
                  className="group flex h-full flex-col overflow-hidden rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-window)] shadow-[var(--cz-shadow-window)] transition-transform duration-200 hover:-translate-y-1 hover:border-[var(--cz-border-strong)]"
                >
                  <div className="aspect-[16/9] w-full overflow-hidden bg-[var(--cz-subtle)]">
                    <ResilientImage
                      src={post.coverUrl}
                      alt={post.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-[4px] bg-[var(--cz-brand-blue-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--cz-brand-blue)]">
                        {post.category || "Tin tức"}
                      </span>
                      {post.publishedAt && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--cz-text-muted)]">
                          <IconCalendar size={13} />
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

                    <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-bold text-[var(--cz-accent)]">
                      Xem chi tiết
                      <IconChevronRight size={15} />
                    </span>
                  </div>
                </Link>
              ))}
            </div>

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
