export type BannerPosition = "HOME" | "MOVIE_DETAIL" | "PROMO";

export interface IBanner {
  id: number;
  title: string;
  imageUrl: string;
  linkUrl: string;
  isActive: boolean;
  createdAt: string;
  position: BannerPosition | string;
}

export interface BannerFormData {
  title: string;
  imageUrl: string;
  linkUrl: string;
  is_active?: boolean;
  isActive?: boolean;
  position: BannerPosition | string;
  bannerFile: FileList | null;
}
