"use client";

import React, { memo } from "react";
import Link from "next/link";
import type { IPost } from "@/types/data/post/type";
import ResilientImage from "@/components/common/ResilientImage";
import { IconChevronRight, IconNews } from "@/components/icons/CinezoIcons";

interface NewsPreviewSectionProps {
  posts: IPost[];
}

function NewsPreviewSectionInner({ posts }: NewsPreviewSectionProps) {
  if (posts.length === 0) return null;

  return (
    <section className="mt-10 sm:mt-20">
      <div className="mb-4 flex items-center justify-between border-b border-[var(--cz-border)] pb-3 sm:mb-7 sm:pb-4">
        <div className="flex items-center gap-2 sm:gap-2.5">
          <IconNews size={19} className="shrink-0 text-[var(--cz-text)] sm:h-[22px] sm:w-[22px]" />
          <h2 className="font-heading text-lg font-bold uppercase tracking-wide text-[var(--cz-text)] sm:text-2xl">
            Tin mới & Ưu đãi
          </h2>
        </div>
        <Link
          href="/news"
          className="inline-flex items-center gap-1 text-xs font-bold text-[var(--cz-brand-blue)] hover:underline sm:text-sm"
        >
          Xem tất cả
          <IconChevronRight size={14} />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-6">
        {posts.map((post) => (
          <Link
            key={post.id}
            href={`/news/${post.id}`}
            className="group flex flex-row overflow-hidden rounded-[10px] border border-[var(--cz-border)] bg-[var(--cz-window)] shadow-[var(--cz-shadow-window)] transition-transform hover:-translate-y-0.5 hover:border-[var(--cz-border-strong)] md:flex-col md:rounded-[8px]"
          >
            <div className="min-h-[84px] w-28 shrink-0 overflow-hidden bg-[var(--cz-subtle)] sm:w-36 md:aspect-[16/9] md:min-h-0 md:w-full">
              <ResilientImage
                src={post.coverUrl}
                alt={post.title}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </div>
            <div className="flex min-w-0 flex-1 flex-col justify-center p-3 md:justify-start md:p-5">
              <h3 className="line-clamp-2 font-heading text-sm font-bold leading-snug text-[var(--cz-text)] transition-colors group-hover:text-[var(--cz-brand-blue)] md:text-lg">
                {post.title}
              </h3>
              {post.excerpt && (
                <p className="mt-2 hidden line-clamp-2 text-sm leading-relaxed text-[var(--cz-text-muted)] md:block">
                  {post.excerpt}
                </p>
              )}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

const NewsPreviewSection = memo(NewsPreviewSectionInner);
export default NewsPreviewSection;
