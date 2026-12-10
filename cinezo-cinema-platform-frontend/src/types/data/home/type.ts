export interface IBanner {
  id: number;
  title: string;
  imageUrl: string;
  linkUrl: string;
  isActive: boolean;
  createdAt: string;
  position: String;
}

export interface BannerFormData {
  title: string;
  imageUrl: string;
  linkUrl: string;
  is_active: boolean;
  position: String;
  bannerFile: FileList;
}
