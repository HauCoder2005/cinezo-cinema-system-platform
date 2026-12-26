"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Post } from "@/types/data/post/post";
import { formatPostCategoryLabel } from "@/types/data/post/type";
import { PageContainer } from "@/components/ui/SectionWindow";
import ResilientImage from "@/components/common/ResilientImage";
import {
  IconArrowLeft,
  IconCalendar,
  IconTag,
  IconTicket,
} from "@/components/icons/CinezoIcons";

const URL_REGEX = /(https?:\/\/[^\s]+)/g;

function renderTextWithLinks(text: string) {
  const parts = text.split(URL_REGEX);
  return parts.map((part, index) => {
    if (part.startsWith("http://") || part.startsWith("https://")) {
      return (
        <a
          key={`link-${index}`}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[var(--cz-brand-blue)] underline hover:text-[var(--cz-accent)]"
        >
          {part}
        </a>
      );
    }
    return <span key={`text-${index}`}>{part}</span>;
  });
}

function renderContent(content?: string) {
  if (!content) {
    return (
      <p className="text-sm text-[var(--cz-text-muted)]">
        Nội dung chi tiết bài viết đang được cập nhật.
      </p>
    );
  }

  return content
    .split(/\n\s*\n/)
    .filter((block) => block.trim())
    .map((block, index) => (
      <p
        key={`paragraph-${index}`}
        className="mb-4 text-[15px] leading-[1.85] text-[var(--cz-text)] sm:text-base"
      >
        {renderTextWithLinks(block.trim())}
      </p>
    ));
}

import type { IPost } from "@/types/data/post/type";

interface NewsInfoProps {
  postId?: string;
  initialData?: IPost | null;
}

export default function NewsInfo({ postId, initialData }: NewsInfoProps) {
  const param = useParams();
  const id = Number(param?.id ?? postId);

  const { data, isLoading } = useQuery({
    ...Post.getPostsInfo(id),
    initialData: initialData ?? undefined,
  });
  const post: any = (data as any)?.data?.at
    ? (data as any).data.at(0)
    : (data as any)?.data || data;

  const publishedDate = post?.publishedAt
    ? new Date(post.publishedAt).toLocaleString("vi-VN")
    : "";

  if (isLoading) {
    return (
      <main className="min-h-[calc(100vh-120px)] bg-[var(--cz-canvas)] py-10">
        <PageContainer className="max-w-[1160px] space-y-6">
          <div className="h-10 w-44 animate-pulse rounded-[6px] bg-[var(--cz-subtle)]" />
          <div className="h-[360px] animate-pulse rounded-[8px] bg-[var(--cz-subtle)]" />
          <div className="h-64 animate-pulse rounded-[8px] bg-[var(--cz-subtle)]" />
        </PageContainer>
      </main>
    );
  }

  return (
    <main className="min-h-[calc(100vh-120px)] bg-[var(--cz-canvas)] py-8 sm:py-12">
      <PageContainer className="max-w-[1160px]">
        {/* Back link */}
        <div className="mb-6">
          <Link
            href="/news"
            className="inline-flex items-center gap-2 rounded-[6px] border border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-4 py-2 text-sm font-bold text-[var(--cz-text)] transition-colors hover:border-[var(--cz-brand-blue)] hover:text-[var(--cz-brand-blue)]"
          >
            <IconArrowLeft size={15} />
            Quay lại Tin mới & Ưu đãi
          </Link>
        </div>

        {/* Article Header */}
        <header className="mb-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-[5px] bg-[var(--cz-brand-blue-soft)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--cz-brand-blue)]">
              {formatPostCategoryLabel(post?.category, "Tin tức")}
            </span>
            {publishedDate && (
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--cz-text-muted)]">
                <IconCalendar size={14} />
                {publishedDate}
              </span>
            )}
          </div>
          <h1 className="mt-3 font-heading text-2xl font-bold leading-snug text-[var(--cz-text)] sm:text-4xl">
            {post?.title || "Chi Tiết Bài Viết"}
          </h1>
          {post?.excerpt && (
            <p className="mt-3 max-w-3xl text-base leading-relaxed text-[var(--cz-text-muted)]">
              {post.excerpt}
            </p>
          )}
        </header>

        {/* Cover Image */}
        {post?.coverUrl && (
          <div className="mb-8 overflow-hidden rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-subtle)] shadow-[var(--cz-shadow-window)]">
            <ResilientImage
              src={post.coverUrl}
              alt={post?.title || "Ảnh bìa bài viết"}
              loading="eager"
              className="aspect-[16/9] max-h-[460px] w-full object-cover"
            />
          </div>
        )}

        {/* Body + Sidebar */}
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
          <article className="rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-6 shadow-[var(--cz-shadow-window)] sm:p-9 lg:col-span-8">
            <h2 className="mb-5 border-b border-[var(--cz-border)] pb-3 font-heading text-xl font-bold text-[var(--cz-text)]">
              Nội dung bài viết
            </h2>
            <div>{renderContent(post?.content)}</div>
          </article>

          <aside className="space-y-5 lg:col-span-4">
            <div className="rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-window)] p-6 shadow-[var(--cz-shadow-window)]">
              <h3 className="border-b border-[var(--cz-border)] pb-3 font-heading text-lg font-bold text-[var(--cz-text)]">
                Thông tin bài viết
              </h3>
              <div className="mt-4 space-y-4 text-sm">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--cz-text-subtle)]">
                    Danh mục
                  </p>
                  <p className="mt-1 flex items-center gap-2 font-bold text-[var(--cz-text)]">
                    <IconTag size={15} className="text-[var(--cz-text-muted)]" />
                    {formatPostCategoryLabel(post?.category, "Tin tức chung")}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--cz-text-subtle)]">
                    Thời gian xuất bản
                  </p>
                  <p className="mt-1 flex items-center gap-2 font-semibold text-[var(--cz-text)]">
                    <IconCalendar size={15} className="text-[var(--cz-text-muted)]" />
                    {publishedDate || "Đang cập nhật"}
                  </p>
                </div>
              </div>
            </div>

            {/* Promo CTA Box */}
            <div className="rounded-[8px] border border-[var(--cz-border)] bg-[linear-gradient(135deg,#0E1726_0%,#03599D_100%)] p-6 text-white">
              <h3 className="font-heading text-xl font-bold">Sẵn sàng ra rạp?</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">
                Đặt vé trực tuyến trên Cinezo để chọn ghế đẹp và nhận mã QR vào rạp nhanh chóng.
              </p>
              <Link
                href="/movies"
                className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[6px] bg-[var(--cz-accent)] px-5 py-2.5 text-sm font-bold uppercase tracking-wide text-white transition-colors hover:bg-[var(--cz-accent-hover)]"
              >
                <IconTicket size={16} className="-rotate-12" />
                Đặt vé ngay
              </Link>
            </div>
          </aside>
        </div>
      </PageContainer>
    </main>
  );
}
