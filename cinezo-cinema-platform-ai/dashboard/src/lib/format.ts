/** Định dạng số kiểu Việt Nam: dấu phẩy thập phân, dấu chấm hàng nghìn. */

export const pct = (value: number, digits = 1) => `${value.toFixed(digits).replace(".", ",")}%`;

export const dec = (value: number, digits = 4) => value.toFixed(digits).replace(".", ",");

export const int = (value: number) => Math.round(value).toLocaleString("vi-VN");

export function epochNum(epoch: number): string {
  return String(Number(epoch.toFixed(3))).replace(".", ",");
}

export function delta(points: number): string {
  if (Math.abs(points) < 0.05) return "không đổi";
  return `${points > 0 ? "+" : "−"}${dec(Math.abs(points), 1)} điểm`;
}

export function duration(seconds: number): string {
  const minutes = Math.max(0, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} phút`;
  return `${Math.floor(minutes / 60)} giờ ${String(minutes % 60).padStart(2, "0")} phút`;
}

export const gib = (bytes: number) => `${dec(bytes / 1024 ** 3, 2)} GiB`;

export const mibToGib = (mib: number) => gib(mib * 1024 * 1024);

export function shortDate(date: string): string {
  const [, month, day] = date.split("-");
  return `${Number(day)}/${Number(month)}`;
}

export const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

export function finishClock(iso: string, referenceIso?: string): string {
  const target = new Date(iso);
  const time = clock(iso);
  if (!referenceIso) return time;
  const ref = new Date(referenceIso);
  if (
    target.getFullYear() === ref.getFullYear() &&
    target.getMonth() === ref.getMonth() &&
    target.getDate() === ref.getDate()
  ) {
    return time;
  }
  return `${time} ngày ${target.getDate()}/${target.getMonth() + 1}`;
}

export const runTitle = (run: { release: string | null; date: string }) =>
  run.release ? `${run.release} ngày ${shortDate(run.date)}` : `Ngày ${shortDate(run.date)}`;
