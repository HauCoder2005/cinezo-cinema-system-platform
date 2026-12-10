/* eslint-disable @next/next/no-img-element */
"use client";

import React from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Mail,
  Phone,
  Plus,
  Printer,
  QrCode,
  Receipt,
  Ticket,
  User,
} from "lucide-react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Invoice } from "@/types/data/invoice/invoice";
import { usePrintTicketsAdminMutation } from "@/types/data/tickets";
import { useNotification } from "@/hooks/useNotification";
import { useAuth } from "@/contexts/AuthContext";
import PrintableInvoiceTicket, {
  PrintTicketResponse,
} from "@/features/tickets/PrintableInvoiceTicket";
import CinemaTicketPass from "./components/CinemaTicketPass";

const isTicketPrinted = (printed: unknown) => {
  if (typeof printed === "boolean") return printed;
  if (typeof printed === "number") return printed === 1;
  if (typeof printed === "string") {
    const normalized = printed.trim().toLowerCase();
    return normalized === "true" || normalized === "1";
  }
  return false;
};

interface AdminTicketDetailProps {
  code: string;
}

export default function AdminTicketDetail({ code }: AdminTicketDetailProps) {
  const { isStaff } = useAuth();
  const backHref = isStaff ? "/admin/sell-tickets" : "/admin/tickets";
  const backLabel = isStaff ? "Bán vé tại quầy" : "Quản lý Hoá đơn";
  const backButtonLabel = isStaff ? "Quay lại bán vé" : "Quay lại danh sách vé";
  const n = useNotification();

  const [printData, setPrintData] = React.useState<PrintTicketResponse | null>(
    null,
  );
  const [pendingTicketCodes, setPendingTicketCodes] = React.useState<string[]>(
    [],
  );

  const {
    data: invoiceDetail,
    isLoading,
    error,
    isError,
    refetch,
  } = useQuery({
    ...Invoice.getInvoiceDetail(String(code)),
    enabled: !!code,
  });
  const d = invoiceDetail?.data?.data;

  const unprintedTickets = React.useMemo(
    () =>
      d?.tickets?.filter((ticket) => !isTicketPrinted(ticket.printed)) ?? [],
    [d?.tickets],
  );
  const canPrint = unprintedTickets.length > 0;

  const buildPrintData = React.useCallback((): PrintTicketResponse | null => {
    if (!d || unprintedTickets.length === 0) return null;
    return {
      bookingCode: d.bookingCode,
      movieTitle: d.movieTitle,
      cinemaName: d.cinemaName,
      roomName: d.roomName,
      startTime: d.startTime,
      combos: (d.lineItems ?? []).map((item) => ({
        name: item.description,
        detail: `${item.quantity} x ${Number(item.unitPrice).toLocaleString(
          "vi-VN",
        )}đ`,
        price: Number(item.subtotal),
      })),
      totalPrinted: unprintedTickets.length,
      printedAt: new Date().toISOString(),
      customerName: d.customerName,
      printStamp: `PRINT-${d.bookingCode}-${Date.now()}`,
      printedTickets: unprintedTickets.map((ticket) => ({
        ticketCode: ticket.ticketCode,
        seatCode: ticket.seatCode,
        seatType: ticket.seatType,
        price: ticket.seatPrice,
        qrData: ticket.ticketCode,
      })),
      cinemaAddress: d.cinemaAddress,
      totalPrice: d.totalPrice,
    };
  }, [d, unprintedTickets]);

  const { mutate: printTicketsAdmin, isPending: isPrinting } =
    usePrintTicketsAdminMutation();

  const handlePrintTickets = () => {
    if (!d || !canPrint || isPrinting) return;

    const printableData = buildPrintData();
    if (!printableData) return;

    setPendingTicketCodes(unprintedTickets.map((ticket) => ticket.ticketCode));
    setPrintData(printableData);
  };

  React.useEffect(() => {
    if (!printData) return;

    const timeout = setTimeout(() => {
      window.print();
    }, 150);

    const handleAfterPrint = () => {
      setPrintData(null);

      if (!d || pendingTicketCodes.length === 0) return;

      const confirmed = window.confirm(
        "Bạn đã lưu/in vé thành công chưa? Chọn OK để cập nhật trạng thái đã in.",
      );

      if (!confirmed) {
        setPendingTicketCodes([]);
        return;
      }

      printTicketsAdmin(
        {
          bookingCode: String(code),
          ticketCodes: pendingTicketCodes,
        },
        {
          onSuccess: () => {
            refetch();
            setPendingTicketCodes([]);
            n.success("Đã cập nhật trạng thái vé đã in");
          },
          onError: (err) => {
            n.error(err.message);
          },
        },
      );
    };

    window.addEventListener("afterprint", handleAfterPrint);

    return () => {
      clearTimeout(timeout);
      window.removeEventListener("afterprint", handleAfterPrint);
    };
  }, [code, d, n, pendingTicketCodes, printData, printTicketsAdmin, refetch]);

  if (isError && error) {
    return (
      <div className="flex min-h-[calc(100vh-96px)] flex-col bg-[var(--cz-canvas)] text-[var(--cz-text)]">
        <main className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-md">
            <div className="mb-5 flex items-center gap-2 text-sm text-[var(--cz-text-muted)]">
              <Link
                className="transition-colors hover:text-[var(--cz-accent)]"
                href={backHref}
              >
                {backLabel}
              </Link>
              <ChevronRight size={16} />
              <span>Chi tiết Vé</span>
            </div>
            <div className="overflow-hidden rounded-2xl border border-[var(--cz-danger)]/35 bg-[var(--cz-window)] shadow-[var(--cz-shadow-window)]">
              <div className="p-8 text-center">
                <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-[var(--cz-danger-soft)] text-[var(--cz-danger)]">
                  <AlertCircle size={32} />
                </div>
                <h2 className="mb-2 text-xl font-bold text-[var(--cz-text)]">
                  Không thể xem vé
                </h2>
                <p className="mb-6 leading-relaxed text-[var(--cz-text-muted)]">
                  {error?.message}
                </p>
                <div className="flex flex-col justify-center gap-3 sm:flex-row">
                  <Link
                    href={backHref}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--cz-border)] bg-[var(--cz-elevated)] px-5 py-2.5 text-sm font-bold text-[var(--cz-text)] transition-colors hover:bg-[var(--cz-subtle)]"
                  >
                    {backButtonLabel}
                  </Link>
                  <button
                    type="button"
                    className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--cz-accent)] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[var(--cz-accent-hover)]"
                    onClick={() => {
                      window.dispatchEvent(new CustomEvent("open-scan-dialog"));
                    }}
                  >
                    <QrCode size={16} />
                    Quét vé khác
                  </button>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (isLoading || !d) {
    return (
      <div className="flex min-h-[calc(100vh-96px)] flex-col bg-[var(--cz-canvas)] text-[var(--cz-text)]">
        <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
          <div className="h-10 w-64 animate-pulse rounded-lg bg-[var(--cz-elevated)]" />
          <div className="h-72 w-full animate-pulse rounded-2xl border border-[var(--cz-border)] bg-[var(--cz-window)]" />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="h-56 animate-pulse rounded-2xl border border-[var(--cz-border)] bg-[var(--cz-window)] lg:col-span-7" />
            <div className="h-56 animate-pulse rounded-2xl border border-[var(--cz-border)] bg-[var(--cz-window)] lg:col-span-5" />
          </div>
        </div>
      </div>
    );
  }

  const isPaid = d.paymentStatus === "PAID";
  const totalTickets = d.tickets?.length ?? 0;
  const printedCount = totalTickets - unprintedTickets.length;

  return (
    <>
      <div className="flex min-h-[calc(100vh-96px)] flex-col bg-[var(--cz-canvas)] text-[var(--cz-text)] print:hidden">
        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 p-4 sm:p-6">
          {/* Top Header & Quick POS Actions */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--cz-text-muted)]">
                <Link
                  className="transition-colors hover:text-[var(--cz-accent)]"
                  href={backHref}
                >
                  {backLabel}
                </Link>
                <ChevronRight size={14} />
                <span className="text-[var(--cz-text)]">
                  Vé #{d.bookingCode}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-extrabold tracking-tight text-[var(--cz-text)] sm:text-2xl">
                  Xuất vé thành công
                </h1>
                {isPaid && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--cz-success-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--cz-success)]">
                    <CheckCircle2 size={13} />
                    Đã thanh toán
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/admin/sell-tickets"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--cz-border-strong)] bg-[var(--cz-window)] px-4 py-2.5 text-sm font-bold text-[var(--cz-text)] transition-colors hover:border-[var(--cz-accent)] hover:text-[var(--cz-accent)]"
              >
                <Plus size={16} />
                Bán đơn mới
              </Link>

              {isPaid && (
                <button
                  type="button"
                  onClick={handlePrintTickets}
                  disabled={!canPrint || isPrinting}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--cz-accent)] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition-all hover:bg-[var(--cz-accent-hover)] disabled:cursor-not-allowed disabled:border disabled:border-[var(--cz-border)] disabled:bg-[var(--cz-elevated)] disabled:text-[var(--cz-text-muted)] disabled:shadow-none"
                >
                  <Printer size={16} />
                  {canPrint
                    ? isPrinting
                      ? "Đang chuẩn bị in..."
                      : `In Vé (${unprintedTickets.length})`
                    : "Đã in đủ vé"}
                </button>
              )}
            </div>
          </div>

          {/* 1. HERO CINEMA BOARDING PASS */}
          <CinemaTicketPass invoice={d} />

          {/* 2. RECEIPT DETAILS + INDIVIDUAL TICKET STUBS & CUSTOMER */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Payment Breakdown */}
            <section className="overflow-hidden rounded-2xl border border-[var(--cz-border)] bg-[var(--cz-window)] lg:col-span-7">
              <div className="flex items-center justify-between border-b border-[var(--cz-border)] bg-[var(--cz-elevated)]/70 px-5 py-3.5">
                <h3 className="flex items-center gap-2 text-sm font-extrabold text-[var(--cz-text)]">
                  <Receipt size={16} className="text-[var(--cz-accent)]" />
                  Chi tiết hóa đơn
                </h3>
                <span className="text-xs font-medium text-[var(--cz-text-muted)]">
                  Tạo lúc: {d.createdAt ?? "—"}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="border-b border-[var(--cz-border)] bg-[var(--cz-elevated)]/40">
                    <tr>
                      <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-subtle)]">
                        Hạng mục
                      </th>
                      <th className="px-4 py-3 text-center text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-subtle)]">
                        SL
                      </th>
                      <th className="px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-subtle)]">
                        Đơn giá
                      </th>
                      <th className="px-5 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-subtle)]">
                        Thành tiền
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--cz-border)]">
                    {d.lineItems?.length ? (
                      d.lineItems.map((item, index) => (
                        <tr
                          key={index}
                          className="transition-colors hover:bg-[var(--cz-elevated)]/40"
                        >
                          <td className="px-5 py-3.5 text-sm font-semibold text-[var(--cz-text)]">
                            {item.description}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <span className="inline-flex min-w-[26px] items-center justify-center rounded-md bg-[var(--cz-elevated)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--cz-text)]">
                              {item.quantity}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-sm text-[var(--cz-text-muted)]">
                            {Number(item.unitPrice).toLocaleString("vi-VN")}đ
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono text-sm font-bold text-[var(--cz-text)]">
                            {Number(item.subtotal).toLocaleString("vi-VN")}đ
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-5 py-6 text-center text-sm text-[var(--cz-text-muted)]"
                        >
                          Chưa có chi tiết hạng mục
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="space-y-2 border-t border-[var(--cz-border)] bg-[var(--cz-elevated)]/60 px-5 py-4">
                {(d.discountAmount ?? 0) > 0 && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[var(--cz-text-muted)]">
                      Giảm giá
                      {d.voucherCode ? ` (${d.voucherCode})` : ""}:
                    </span>
                    <span className="font-mono font-bold text-[var(--cz-success)]">
                      -{Number(d.discountAmount).toLocaleString("vi-VN")}đ
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <span className="text-sm font-extrabold uppercase tracking-wide text-[var(--cz-text)]">
                    Tổng cộng
                  </span>
                  <span className="font-mono text-xl font-black text-[var(--cz-accent)]">
                    {Number(d.totalPrice ?? 0).toLocaleString("vi-VN")}đ
                  </span>
                </div>
              </div>
            </section>

            {/* Right: Individual Tickets + Customer */}
            <div className="space-y-6 lg:col-span-5">
              {/* Individual Ticket Stubs */}
              {d.tickets && d.tickets.length > 0 && (
                <section className="overflow-hidden rounded-2xl border border-[var(--cz-border)] bg-[var(--cz-window)]">
                  <div className="flex items-center justify-between border-b border-[var(--cz-border)] bg-[var(--cz-elevated)]/70 px-5 py-3.5">
                    <h3 className="flex items-center gap-2 text-sm font-extrabold text-[var(--cz-text)]">
                      <Ticket size={16} className="text-[var(--cz-accent)]" />
                      Vé theo ghế ({printedCount}/{totalTickets} đã in)
                    </h3>
                  </div>

                  <div className="divide-y divide-[var(--cz-border)] p-3">
                    {d.tickets.map((ticket, idx) => {
                      const printed = isTicketPrinted(ticket.printed);
                      return (
                        <div
                          key={ticket.ticketCode || idx}
                          className="flex items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-[var(--cz-elevated)]/50"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--cz-accent)]/35 bg-[var(--cz-accent-soft)] font-mono text-sm font-black text-[var(--cz-accent)]">
                              {ticket.seatCode}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-mono text-xs font-bold text-[var(--cz-text)]">
                                {ticket.ticketCode}
                              </p>
                              <p className="mt-0.5 text-xs text-[var(--cz-text-muted)]">
                                {ticket.seatType} ·{" "}
                                <span className="font-semibold text-[var(--cz-text)]">
                                  {Number(ticket.seatPrice).toLocaleString(
                                    "vi-VN",
                                  )}
                                  đ
                                </span>
                              </p>
                            </div>
                          </div>

                          <span
                            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                              printed
                                ? "bg-[var(--cz-success-soft)] text-[var(--cz-success)]"
                                : "bg-[var(--cz-warning-soft)] text-[var(--cz-warning)]"
                            }`}
                          >
                            {printed ? "Đã in" : "Chưa in"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Customer Info */}
              <section className="overflow-hidden rounded-2xl border border-[var(--cz-border)] bg-[var(--cz-window)]">
                <div className="border-b border-[var(--cz-border)] bg-[var(--cz-elevated)]/70 px-5 py-3.5">
                  <h3 className="flex items-center gap-2 text-sm font-extrabold text-[var(--cz-text)]">
                    <User size={16} className="text-[var(--cz-accent)]" />
                    Thông tin khách hàng
                  </h3>
                </div>

                <div className="p-5">
                  {d.customerName || d.customerEmail || d.customerPhone ? (
                    <div className="space-y-3">
                      {d.customerName && (
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-subtle)]">
                            Họ tên
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-[var(--cz-text)]">
                            {d.customerName}
                          </p>
                        </div>
                      )}
                      {d.customerEmail && (
                        <div className="flex items-center gap-2.5 text-sm text-[var(--cz-text)]">
                          <Mail
                            size={15}
                            className="shrink-0 text-[var(--cz-text-subtle)]"
                          />
                          <span className="truncate font-medium">
                            {d.customerEmail}
                          </span>
                        </div>
                      )}
                      {d.customerPhone && (
                        <div className="flex items-center gap-2.5 text-sm text-[var(--cz-text)]">
                          <Phone
                            size={15}
                            className="shrink-0 text-[var(--cz-text-subtle)]"
                          />
                          <span className="font-mono font-medium">
                            {d.customerPhone}
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 rounded-xl border border-dashed border-[var(--cz-border-strong)] bg-[var(--cz-elevated)]/50 px-4 py-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--cz-subtle)] text-[var(--cz-text-muted)]">
                        <User size={16} />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[var(--cz-text)]">
                          Khách mua tại quầy (POS)
                        </p>
                        <p className="text-xs text-[var(--cz-text-muted)]">
                          Đơn hàng vãng lai, không gắn tài khoản thành viên
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        </main>
      </div>

      {printData && (
        <div className="hidden print:block">
          <PrintableInvoiceTicket data={printData} />
        </div>
      )}
    </>
  );
}
