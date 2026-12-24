"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useDebounce } from "use-debounce";
import { Tickets } from "@/types/data/tickets/tickets";
import type { ITicket } from "@/types/data/tickets/type";
import { resolveMediaUrl } from "@/utils/media";

type TabKey = "all" | "PENDING" | "PAID" | "CANCELLED";
type PaymentStatus = "PAID" | "PENDING" | "CANCELLED" | "FAILED";

const DATE_FORMATTER = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const TIME_FORMATTER = new Intl.DateTimeFormat("vi-VN", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const VND_FORMATTER = new Intl.NumberFormat("vi-VN");

const norm = (s: string) => s.trim().toLowerCase();

const toInt = (v: string | null, fallback: number) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  const i = Math.floor(n);
  return i > 0 ? i : fallback;
};

export const formatDate = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return DATE_FORMATTER.format(d);
};

export const formatTime = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return TIME_FORMATTER.format(d);
};

export const formatVnd = (value: number) => {
  const n = Number(value);
  if (Number.isNaN(n)) return "";
  return VND_FORMATTER.format(n) + "đ";
};

export const splitSeats = (seats: string) =>
  (seats || "")
    .split(/[,\s]+/g)
    .map((s) => s.trim())
    .filter(Boolean);

export const buildPosterSrc = (posterUrl: string) => resolveMediaUrl(posterUrl);

export function useTicketHistory(initialCode: string) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [tab, setTab] = useState<TabKey>("all");
  const [draft, setDraft] = useState(initialCode);
  const [debouncedDraft] = useDebounce(draft, 300);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  useEffect(() => {
    setDraft(initialCode);
  }, [initialCode]);

  const commit = (next: string) => {
    const v = next.trim();
    router.replace(v ? `/my-tickets/${encodeURIComponent(v)}` : `/my-tickets`);
  };

  const goDetail = (code: string) => {
    router.push(`/my-tickets/${encodeURIComponent(code)}`);
  };

  const page = toInt(searchParams.get("page"), 1);
  const perPage = toInt(searchParams.get("perPage"), 10);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      const params = new URLSearchParams(searchParams.toString());
      if (nextPage <= 1) params.delete("page");
      else params.set("page", String(nextPage));
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const searchValue = debouncedDraft.trim();
  const isBookingCode = /^BK-/i.test(searchValue);
  const movieTitleFilter = isBookingCode ? "" : searchValue;

  const statusParam: PaymentStatus | undefined =
    tab === "all" ? undefined : (tab as "PENDING" | "PAID" | "CANCELLED");

  const ticketList = useQuery({
    ...Tickets.getAllTicketMe(
      page,
      perPage,
      movieTitleFilter || "",
      startDate || "",
      endDate || "",
      statusParam
    ),
    retry: false,
  });
  const metaTicket = ticketList?.data?.meta

  const raw = ticketList.data as any;
  const tickets = (raw?.data ?? []) as ITicket[];

  const filteredTickets = useMemo(() => {
    const q = norm(initialCode);
    return tickets.filter((t) => {
      const okTab =
        tab === "all" ||
        (tab === "PENDING" && t.status === "PENDING") ||
        (tab === "PAID" && t.status === "PAID") ||
        (tab === "CANCELLED" && t.status === "CANCELLED");

      if (!okTab) return false;
      if (!q) return true;

      const hay = `${t.bookingCode} ${t.movieTitle}`.toLowerCase();
      return hay.includes(q);
    });
  }, [tab, initialCode, tickets]);

  return {
    router,
    tab,
    setTab,
    draft,
    setDraft,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    page,
    perPage,
    handlePageChange,
    commit,
    goDetail,
    ticketList,
    tickets,
    filteredTickets,
    metaTicket

  };
}
