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

export interface UpdatePostMutationVariables {
  id: number;
  payload: FormData;
}
