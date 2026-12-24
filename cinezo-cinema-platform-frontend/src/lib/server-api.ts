import { cache } from "react";
import type { IPaginateResponse, IResponse } from "@/types/core/api-types";
import type { IBanner } from "@/types/data/home/type";
import type { ICinema } from "@/types/data/cinema/type";
import type {
  ICinemaMovieShowtimeItem,
  IMoviePublic,
  IMoviePublicGenre,
} from "@/types/data/movie-public/type";
import type { IMovieReview, IRatingSummary } from "@/types/data/movie-review/type";
import type { IPost, IPostPageResponse } from "@/types/data/post/type";

const SERVER_API_BASE = (
  process.env.INTERNAL_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:8080/api"
).replace(/\/+$/, "");

async function serverFetchJson<T>(
  path: string,
  revalidate = 30,
): Promise<T | null> {
  try {
    const response = await fetch(`${SERVER_API_BASE}${path}`, {
      headers: {
        Accept: "application/json",
        "X-Lang": "vi",
      },
      next: { revalidate },
      signal: AbortSignal.timeout(2500),
    });

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export const fetchPublicMovies = cache(
  async (perPage = 100): Promise<IPaginateResponse<IMoviePublic> | null> => {
    return serverFetchJson<IPaginateResponse<IMoviePublic>>(
      `/public/movies?page=1&perPage=${perPage}`,
      30,
    );
  },
);

export const fetchPublicBanners = cache(
  async (): Promise<IResponse<IBanner[]> | null> => {
    return serverFetchJson<IResponse<IBanner[]>>("/public/banner", 60);
  },
);

export async function fetchPublicPostsPage(
  page = 1,
  pageSize = 10,
  keyword = "",
): Promise<IPostPageResponse | null> {
  const qs = new URLSearchParams({
    keyword,
    page: String(page),
    pageSize: String(pageSize),
  }).toString();

  const raw = await serverFetchJson<any>(`/public/posts?${qs}`, 60);
  if (!raw) return null;

  if (Array.isArray(raw)) {
    return {
      data: raw as IPost[],
      totalItems: raw.length,
      page,
      pageSize,
      totalPages: 1,
    };
  }

  if (Array.isArray(raw.data)) {
    const totalItems = Number(raw.totalItems ?? raw.meta?.total ?? raw.data.length);
    const totalPages = Number(
      raw.totalPages ?? Math.max(1, Math.ceil(totalItems / Math.max(1, pageSize))),
    );
    return {
      data: raw.data as IPost[],
      totalItems,
      page: Number(raw.page ?? page),
      pageSize: Number(raw.pageSize ?? pageSize),
      totalPages,
    };
  }

  return null;
}

export async function fetchPublicPostsPaginate(
  page = 1,
  pageSize = 7,
  keyword = "",
): Promise<IPostPageResponse | null> {
  return fetchPublicPostsPage(page, pageSize, keyword);
}

export const fetchPublicPostById = cache(async (id: number): Promise<IPost | null> => {
  if (!Number.isFinite(id) || id <= 0) return null;
  return serverFetchJson<IPost>(`/public/posts/${id}`, 60);
});

export async function fetchPublicCinemas(
  page = 1,
  perPage = 6,
): Promise<IPaginateResponse<ICinema> | null> {
  const qs = new URLSearchParams({
    page: String(page),
    perPage: String(perPage),
  }).toString();

  return serverFetchJson<IPaginateResponse<ICinema>>(`/public/cinemas?${qs}`, 60);
}

export interface HomePageInitialData {
  movies?: IPaginateResponse<IMoviePublic> | null;
  banners?: IResponse<IBanner[]> | null;
  posts?: IPostPageResponse | null;
}

export const fetchHomePageData = cache(async (): Promise<HomePageInitialData> => {
  const [movies, banners, posts] = await Promise.all([
    fetchPublicMovies(),
    fetchPublicBanners(),
    fetchPublicPostsPage(1, 10),
  ]);

  return { movies, banners, posts };
});

export interface MovieDetailInitialData {
  movie?: IResponse<IMoviePublic> | null;
  showtimes?: ICinemaMovieShowtimeItem[] | null;
  reviews?: IPaginateResponse<IMovieReview> | null;
  rating?: IResponse<IRatingSummary> | null;
  relatedMovies?: IMoviePublicGenre[] | null;
}

export const fetchPublicMovieDetail = cache(
  async (movieId: number): Promise<MovieDetailInitialData> => {
    if (!Number.isFinite(movieId) || movieId <= 0) {
      return {};
    }

    const [movie, showtimes, reviews, rating] = await Promise.all([
      serverFetchJson<IResponse<IMoviePublic>>(`/public/movie-detail/${movieId}`, 30),
      serverFetchJson<ICinemaMovieShowtimeItem[]>(
        `/public/${movieId}/cinemas-showtimes`,
        15,
      ),
      serverFetchJson<IPaginateResponse<IMovieReview>>(
        `/client/reviews/${movieId}/comment?page=1&perPage=20`,
        30,
      ),
      serverFetchJson<IResponse<IRatingSummary>>(
        `/client/reviews/${movieId}/rating`,
        30,
      ),
    ]);

    return { movie, showtimes, reviews, rating, relatedMovies: null };
  },
);
