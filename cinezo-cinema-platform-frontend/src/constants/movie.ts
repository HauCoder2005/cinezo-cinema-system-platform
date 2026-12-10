export type MovieStatusTab = "NOW_SHOWING" | "COMING_SOON";

export const MOVIE_GENRE_LABELS: Record<string, string> = {
  ACTION: "Hành động",
  COMEDY: "Hài hước",
  ROMANCE: "Tình cảm",
  DRAMA: "Tâm lý",
  HORROR: "Kinh dị",
  THRILLER: "Hồi hộp",
  SCI_FI: "Khoa học viễn tưởng",
  FANTASY: "Giả tưởng",
  ANIMATION: "Hoạt hình",
  ADVENTURE: "Phiêu lưu",
  CRIME: "Tội phạm",
  WAR: "Chiến tranh",
  FAMILY: "Gia đình",
  MUSIC: "Âm nhạc",
  DOCUMENTARY: "Tài liệu",
  MYSTERY: "Bí ẩn",
};

export function getGenreLabel(genre?: string | null): string | null {
  if (!genre || !genre.trim()) return null;
  const key = genre.trim().toUpperCase().replace(/-/g, "_");
  return MOVIE_GENRE_LABELS[key] ?? genre.trim();
}

export function normalizeMovieStatus(status?: string | null): string {
  return String(status ?? "")
    .trim()
    .toUpperCase()
    .replace(/-/g, "_");
}

export function getAgeRatingBadgeClass(rating?: string | null): string {
  const code = String(rating ?? "").trim().toUpperCase();
  if (code === "P") return "bg-[#52C41A] text-white";
  if (code === "K") return "bg-[#13C2C2] text-white";
  if (code === "T13" || code === "C13") return "bg-[#4AA8EE] text-white";
  if (code === "T16" || code === "C16") return "bg-[#F6D04D] text-slate-900";
  if (code === "T18" || code === "C18") return "bg-[#F2859C] text-white";
  return "bg-[#015198] text-white";
}

export function formatShowtimeDateChip(dateKey: string): {
  day: string;
  month: string;
  weekday: string;
  isToday: boolean;
} {
  const d = new Date(`${dateKey}T00:00:00`);
  const today = new Date();
  const isToday =
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();

  const weekdays = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
  return {
    day: String(d.getDate()).padStart(2, "0"),
    month: String(d.getMonth() + 1).padStart(2, "0"),
    weekday: isToday ? "Hôm nay" : weekdays[d.getDay()] ?? "",
    isToday,
  };
}
