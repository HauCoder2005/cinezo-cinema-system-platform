import { useCallback, useEffect, useState } from "react";

import { SCHEMA_VERSION, type DashboardData } from "../types";

const DATA_URL: string =
  import.meta.env.VITE_DATA_URL ?? (import.meta.env.DEV ? "/dashboard.json" : "../dashboard.json");

interface State {
  data: DashboardData | null;
  error: string | null;
  fetchedAt: Date | null;
}

/** Đọc dashboard.json và tự đọc lại theo chu kỳ; giữ số liệu cũ nếu một lần đọc thất bại. */
export function useDashboardData(intervalMs = 30_000) {
  const [state, setState] = useState<State>({ data: null, error: null, fetchedAt: null });

  const load = useCallback(async () => {
    try {
      const response = await fetch(DATA_URL, { cache: "no-store" });
      if (!response.ok) throw new Error(`${response.status} ${(await response.text()).slice(0, 200)}`);
      const data = (await response.json()) as DashboardData;
      if (data.schema_version !== SCHEMA_VERSION) {
        throw new Error(
          `dashboard.json dùng schema ${data.schema_version}, app cần ${SCHEMA_VERSION}. Cập nhật code rồi build lại.`,
        );
      }
      setState({ data, error: null, fetchedAt: new Date() });
    } catch (error) {
      setState((previous) => ({ ...previous, error: error instanceof Error ? error.message : String(error) }));
    }
  }, []);

  useEffect(() => {
    // Lần đọc đầu chạy sau khi gắn component; các lần sau theo chu kỳ và khi quay lại tab.
    const first = window.setTimeout(load, 0);
    const timer = window.setInterval(load, intervalMs);
    const onVisible = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load, intervalMs]);

  return { ...state, reload: load };
}
