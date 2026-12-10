"use client";

import { useCallback } from "react";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";

function omitFalsy<T extends object>(obj: T): Partial<T> {
  const result: Partial<T> = {};
  for (const key of Object.keys(obj) as Array<keyof T>) {
    const value = obj[key];
    if (Boolean(value)) {
      result[key] = value;
    }
  }
  return result;
}

export function useRouteQuery() {
  const router = useRouter();
  const path = usePathname();
  const params = useParams();
  const searchQuery = useSearchParams();

  const serializeQuery = useCallback(<T extends object>(query: T): Partial<T> => {
    return omitFalsy(query);
  }, []);

  const updateQuery = useCallback(
    (query: Record<string, undefined | null | string | number>, replace = true) => {
      const currentParams = Object.fromEntries(searchQuery.entries());
      const merged = omitFalsy({
        ...currentParams,
        ...query,
      });

      const stringEntries: Record<string, string> = {};
      for (const [key, value] of Object.entries(merged)) {
        if (value !== undefined && value !== null) {
          stringEntries[key] = String(value);
        }
      }

      const qs = new URLSearchParams(stringEntries).toString();
      const url = qs ? `${path}?${qs}` : path;

      if (replace) {
        router.replace(url, { scroll: false });
      } else {
        router.push(url);
      }
    },
    [path, router, searchQuery],
  );

  return {
    router,
    params,
    path,
    searchQuery,
    updateQuery,
    serializeQuery,
  };
}
