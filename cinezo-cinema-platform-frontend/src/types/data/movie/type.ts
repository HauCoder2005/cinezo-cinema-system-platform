/* eslint-disable no-unused-vars */
export interface IMovie {
  id: number;
  title: string;
  shortDescription: string;
  description: string;
  durationMinutes: number;
  genre: string;
  language: string;
  format: string;
  ageRating?: string;
  agerating?: string;
  director: string;
  cast: string;
  posterFile?: FileList | null;
  bannerFile?: FileList | null;
  trailerUrl: string;
  posterUrl: string;
  bannerUrl: string;
  releaseDate: string;
  endDate: string;
  status: "COMING_SOON" | "NOW_SHOWING" | "ENDED";
  createdAt: string;
}

export enum MovieGenre {
  ACTION = "ACTION", // Hành động
  COMEDY = "COMEDY", // Hài
  ROMANCE = "ROMANCE", // Tình cảm
  DRAMA = "DRAMA", // Tâm lý
  HORROR = "HORROR", // Kinh dị
  THRILLER = "THRILLER", // Trớ trêu
  SCI_FI = "SCI_FI",
  FANTASY = "FANTASY", // Viễn tưởng
  ANIMATION = "ANIMATION",
  ADVENTURE = "ADVENTURE", // Phiêu lưu
  CRIME = "CRIME", // Tội phạm
  WAR = "WAR", // Chiến tranh
  FAMILY = "FAMILY", // Gia đình
  MUSIC = "MUSIC", // Âm nhạc
  DOCUMENTARY = "DOCUMENTARY",
  // Tài liệu
}

export interface MovieFormData {
  title: string;
  shortDescription: string;
  description: string;
  durationMinutes: number;
  genre: string;
  language: string;
  format: string;
  ageRating?: string;
  director: string;
  cast: string;
  posterFile?: FileList | null;
  bannerFile?: FileList | null;
  posterUrl: string;
  bannerUrl: string;
  trailerUrl: string;
  releaseDate: string;
  endDate: string;
  status: "COMING_SOON" | "NOW_SHOWING" | "ENDED";
}
