import CinemaList from "@/features/movies/MovieList";
import { fetchPublicMovies } from "@/lib/server-api";

export const metadata = {
  title: "Phim - Cinezo Cinema",
  description: "Danh sách phim đang chiếu và sắp chiếu tại Cinezo",
};

interface MoviesPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function MoviesPage({ searchParams }: MoviesPageProps) {
  const [initialMoviesData, resolvedParams] = await Promise.all([
    fetchPublicMovies(),
    searchParams,
  ]);

  return (
    <CinemaList
      initialMoviesData={initialMoviesData}
      initialQuery={{
        status: firstParam(resolvedParams.status),
        genre: firstParam(resolvedParams.genre),
        title: firstParam(resolvedParams.title),
        page: Math.max(1, Number(firstParam(resolvedParams.page) || 1)),
        perPage: Math.max(1, Number(firstParam(resolvedParams.perPage) || 12)),
      }}
    />
  );
}
