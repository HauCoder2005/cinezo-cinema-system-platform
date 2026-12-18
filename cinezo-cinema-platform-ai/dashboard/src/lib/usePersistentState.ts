import { useEffect, useState } from "react";

/** useState có nhớ qua lần tải lại; im lặng bỏ qua nếu trình duyệt chặn localStorage. */
export function usePersistentState<T extends string>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      return (localStorage.getItem(key) as T | null) ?? initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* chế độ riêng tư hoặc bị chặn: chỉ nhớ trong phiên */
    }
  }, [key, value]);
  return [value, setValue] as const;
}
