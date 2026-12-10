import type { MovieDetailInitialData } from "@/lib/server-api";

export interface MovieDetailProps {
  movieId: string;
  initialData?: MovieDetailInitialData;
}

export interface ReviewItem {
  id?: number | string;
  rating?: number;
  comment?: string;
  full_name?: string;
  userName?: string;
  user?: { fullName?: string };
}
