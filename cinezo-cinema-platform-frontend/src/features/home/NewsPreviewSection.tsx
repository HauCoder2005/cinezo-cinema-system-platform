"use client";

import React, { memo } from "react";
import Link from "next/link";
import { ChevronRight, Newspaper } from "lucide-react";
import type { IPost } from "@/types/data/post/type";
import ResilientImage from "@/components/common/ResilientImage";

interface NewsPreviewSectionProps {
  posts: IPost[];
}

function NewsPreviewSectionInner({ posts }: NewsPreviewSectionProps) {
  if (posts.length === 0) return null;

  return (
    <section className="mt-16 sm:mt-20">
      <div className="mb-7 flex items-center justify-between border-b border-[var(--cz-border)] pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-window)] text-[var(--cz-brand-blue)]">
            <Newspaper className="h-4.5 w-4.5" strokeWidth={1.85} />
          </div>
          <h2 className="font-heading text-xl font-bold uppercase tracking-wide text-[var(--cz-text)] sm:text-2xl">
            Tin mới & Ưu đãi
          </h2>
        </div>
        <Link
          href="/news"
          className="inline-flex items-center gap-1 text-sm font-bold text-[var(--cz-brand-blue)] hover:underline"
        >
          Xem tất cả
          <ChevronRight className="h-4 w-4" strokeWidth={2} />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {posts.map((post) => (
          <Link
            key={post.id}
            href={`/news/${post.id}`}
            className="group overflow-hidden rounded-[8px] border border-[var(--cz-border)] bg-[var(--cz-window)] shadow-[var(--cz-shadow-window)] transition-transform hover:-translate-y-0.5 hover:border-[var(--cz-border-strong)]"
          >
            <div className="aspect-[16/9] w-full overflow-hidden bg-[var(--cz-subtle)]">
              <ResilientImage
                src={post.coverUrl}
                alt={post.title}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </div>
            <div className="p-5">
              <h3 className="line-clamp-2 font-heading text-base font-bold text-[var(--cz-text)] transition-colors group-hover:text-[var(--cz-brand-blue)] sm:text-lg">
                {post.title}
              </h3>
              {post.excerpt && (
                <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[var(--cz-text-muted)]">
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
