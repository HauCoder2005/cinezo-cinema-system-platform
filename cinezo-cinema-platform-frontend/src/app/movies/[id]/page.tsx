import { Metadata } from "next";
import MovieDetail from "@/features/movies/MovieDetail";
import { fetchPublicMovieDetail } from "@/lib/server-api";

export const revalidate = 30;

type Params = Promise<{ id: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { id } = await params;
  const movieIdNum = Number(id);
  const initialData = await fetchPublicMovieDetail(movieIdNum);
  const title = initialData.movie?.data?.title;
  const description =
    initialData.movie?.data?.shortDescription ||
    "Thông tin chi tiết phim và lịch chiếu tại Cinezo Cinema";

  return {
    title: title ? `${title} - Cinezo Cinema` : `Chi tiết phim #${id} - Cinezo Cinema`,
    description,
  };
}

export default async function MovieDetailPage({ params }: { params: Params }) {
  const { id } = await params;
  const movieIdNum = Number(id);
  const initialData = await fetchPublicMovieDetail(movieIdNum);

  return <MovieDetail movieId={id} initialData={initialData} />;
}
