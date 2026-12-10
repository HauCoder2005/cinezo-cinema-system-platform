import { Metadata } from "next";
import NewsInfo from "@/features/news/NewsInfo";
import { fetchPublicPostById } from "@/lib/server-api";

type Params = Promise<{ id: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { id } = await params;
  const raw = (await fetchPublicPostById(Number(id))) as any;
  const post = raw?.data?.at ? raw.data.at(0) : raw?.data || raw;

  return {
    title: post?.title ? `${post.title} - Cinezo Cinema` : "Tin tức - Cinezo Cinema",
    description:
      post?.excerpt || "Cập nhật tin tức điện ảnh và chương trình khuyến mãi tại Cinezo",
  };
}

export default async function NewsDetailPage({ params }: { params: Params }) {
  const { id } = await params;
  const initialData = await fetchPublicPostById(Number(id));
  return <NewsInfo postId={id} initialData={initialData} />;
}
