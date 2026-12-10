import HomePage from "@/features/home/HomePage";
import { fetchHomePageData } from "@/lib/server-api";

export const revalidate = 30;

export const metadata = {
  title: "Trang chủ - Cinezo Cinema",
  description: "Trang chủ của hệ thống đặt vé xem phim trực tuyến Cinezo",
};

export default async function Home() {
  const initialData = await fetchHomePageData();
  return <HomePage initialData={initialData} />;
}
