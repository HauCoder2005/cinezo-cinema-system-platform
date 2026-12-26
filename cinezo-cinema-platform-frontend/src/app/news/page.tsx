import NewsList from "@/features/news/NewsList";
import { fetchPublicPostsPaginate } from "@/lib/server-api";

export const metadata = {
  title: "Tin mới & Ưu đãi - Cinezo Cinema",
  description: "Cập nhật tin tức điện ảnh và chương trình khuyến mãi mới nhất tại Cinezo",
};

interface NewsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function NewsPage({ searchParams }: NewsPageProps) {
  const resolvedParams = await searchParams;
  const page = Math.max(1, Number(firstParam(resolvedParams.page) || 1));
  const pageSize = Math.max(
    1,
    Number(firstParam(resolvedParams.pageSize) || firstParam(resolvedParams.perPage) || 7),
  );
  const initialData = await fetchPublicPostsPaginate(page, pageSize);

  return (
    <NewsList
      initialData={initialData}
      initialPage={page}
      initialPerPage={pageSize}
    />
  );
}
