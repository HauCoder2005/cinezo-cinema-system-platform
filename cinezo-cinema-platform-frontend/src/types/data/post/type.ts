export interface IPost {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: string;
  coverUrl: string;
  published: boolean | number;
  publishedAt: string;
  createdAt: string;
}

export interface IPostPageResponse {
  data: IPost[];
  totalItems: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface PostFormData {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: string;
  cover_url?: string;
  coverUrl?: string;
  is_published: number;
  published_at?: string;
}

export interface PostFormValues extends PostFormData {
  bannerFile?: FileList;
}

export interface IListResponse<T> {
  data: T[];
  is_success: boolean;
  message: string;
}

export enum Category {
  HOME = "HOME",
  MOVIE_DETAIL = "MOVIE DETAIL",
  PROMO = "PROMOTION",
}

const POST_CATEGORY_LABELS: Record<string, string> = {
  PROMOTION: "Khuyến mãi",
  PROMO: "Khuyến mãi",
  OFFER: "Ưu đãi",
  OFFERS: "Ưu đãi",
  DEAL: "Ưu đãi",
  DISCOUNT: "Ưu đãi",
  HOME: "Tin nổi bật",
  FEATURED: "Tin nổi bật",
  SPOTLIGHT: "Tin nổi bật",
  "MOVIE DETAIL": "Tin điện ảnh",
  MOVIE_DETAIL: "Tin điện ảnh",
  MOVIE: "Tin điện ảnh",
  MOVIES: "Tin điện ảnh",
  FILM: "Tin điện ảnh",
  CINEMA: "Tin điện ảnh",
  NEWS: "Tin tức",
  GENERAL: "Tin tức",
  EVENT: "Sự kiện",
  EVENTS: "Sự kiện",
  REVIEW: "Đánh giá phim",
  REVIEWS: "Đánh giá phim",
  ANNOUNCEMENT: "Thông báo",
  NOTICE: "Thông báo",
};

export function formatPostCategoryLabel(
  category?: string | null,
  fallback = "Tin tức",
): string {
  const trimmed = (category ?? "").trim();
  if (!trimmed) return fallback;
  const normalized = trimmed.toUpperCase().replace(/\s+/g, " ");
  return POST_CATEGORY_LABELS[normalized] ?? trimmed;
}

export interface UpdatePostMutationVariables {
  id: number;
  payload: FormData;
}
