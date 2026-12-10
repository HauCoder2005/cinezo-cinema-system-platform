import CinemaFind from "@/features/cinemas/CinemaFind";
import { fetchPublicCinemas } from "@/lib/server-api";

export const revalidate = 60;

export const metadata = {
  title: "Rạp chiếu - Cinezo Cinema",
  description: "Khám phá hệ thống cụm rạp chiếu phim Cinezo toàn quốc",
};

export default async function CinemasPage() {
  const initialData = await fetchPublicCinemas(1, 6);
  return <CinemaFind initialData={initialData} />;
}
