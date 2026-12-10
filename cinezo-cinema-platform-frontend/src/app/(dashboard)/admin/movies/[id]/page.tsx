import EditMovieDetail from "@/features/admin/movies/EditMovieDetail";

interface AdminMovieDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminMovieDetailPage({
  params,
}: AdminMovieDetailPageProps) {
  const { id } = await params;
  return <EditMovieDetail movieId={id} />;
}
