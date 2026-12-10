/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  DoorOpen,
  Film,
  MapPin,
  Sparkles,
  Ticket,
} from "lucide-react";
import type { IInvoiceItem } from "@/types/data/invoice/type";
import { colorPaymentStatus } from "@/types/data/invoice/invoice";
import { resolveMediaUrl } from "@/utils/media";

interface CinemaTicketPassProps {
  invoice: IInvoiceItem;
}

function getSeatBadgeStyle(seatType?: string): string {
  const upper = String(seatType ?? "").toUpperCase();
  if (upper === "VIP") {
    return "border-amber-500/40 bg-amber-500/15 text-amber-400";
  }
  if (upper === "COUPLE") {
    return "border-pink-500/40 bg-pink-500/15 text-pink-400";
  }
  return "border-[var(--cz-accent)]/40 bg-[var(--cz-accent-soft)] text-[var(--cz-accent)]";
}

export default function CinemaTicketPass({ invoice }: CinemaTicketPassProps) {
  const [copied, setCopied] = useState(false);

  const statusColor =
    colorPaymentStatus[
      invoice.paymentStatus as keyof typeof colorPaymentStatus
    ] ?? "#6B7280";

  const isPaid = invoice.paymentStatus === "PAID";

  const seatChips =
    invoice.tickets && invoice.tickets.length > 0
      ? invoice.tickets.map((t) => ({
          code: t.seatCode,
          type: t.seatType,
        }))
      : (invoice.seatCodes ?? "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .map((code) => ({ code, type: "STANDARD" }));

  const handleCopyCode = async () => {
    if (!invoice.bookingCode) return;
    try {
      await navigator.clipboard.writeText(invoice.bookingCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors in restricted contexts
    }
  };

  return (
    <section className="relative overflow-hidden rounded-2xl border border-[var(--cz-border)] bg-[var(--cz-window)] shadow-[var(--cz-shadow-window)]">
      {/* Top Cinema Accent Strip */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#FF4D5E] via-[#FF7A86] to-[#FFB547]" />

      <div className="flex flex-col lg:flex-row">
        {/* LEFT MAIN TICKET BODY */}
        <div className="relative flex-1 p-5 sm:p-7">
          {/* Header Row: Brand + Format + Invoice No */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cz-border)] pb-4">
            <div className="flex items-center gap-2.5">
              <Ticket size={22} className="shrink-0 text-[var(--cz-accent)]" />
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--cz-accent)]">
                  Cinezo Cinema · Boarding Pass
                </p>
                <p className="text-xs text-[var(--cz-text-muted)]">
                  Hóa đơn:{" "}
                  <span className="font-mono font-semibold text-[var(--cz-text)]">
                    {invoice.invoiceNumber || "—"}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {invoice.format && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] px-2.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[var(--cz-text)]">
                  <Sparkles size={12} className="text-[var(--cz-gold)]" />
                  {invoice.format}
                </span>
              )}
              <span className="rounded-md bg-[var(--cz-elevated)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--cz-text-muted)]">
                {seatChips.length} vé
              </span>
            </div>
          </div>

          {/* Poster + Movie Info */}
          <div className="flex flex-col gap-5 sm:flex-row sm:gap-6">
            <div className="mx-auto w-32 shrink-0 sm:mx-0 sm:w-36">
              <div className="overflow-hidden rounded-xl border border-[var(--cz-border-strong)] bg-[var(--cz-elevated)] shadow-md">
                <img
                  alt={invoice.movieTitle || "Movie Poster"}
                  className="aspect-[2/3] w-full object-cover"
                  src={resolveMediaUrl(
                    invoice.posterUrl,
                    "/poster/placeholder.jpg",
                  )}
                />
              </div>
            </div>

            <div className="flex min-w-0 flex-1 flex-col justify-between gap-4">
              <div>
                <h2 className="text-xl font-extrabold leading-snug tracking-tight text-[var(--cz-text)] sm:text-2xl">
                  {invoice.movieTitle || "Chưa có tên phim"}
                </h2>
                <div className="mt-1.5 flex items-start gap-1.5 text-xs text-[var(--cz-text-muted)] sm:text-sm">
                  <MapPin
                    size={15}
                    className="mt-0.5 shrink-0 text-[var(--cz-accent)]"
                  />
                  <span>
                    <strong className="font-bold text-[var(--cz-text)]">
                      {invoice.cinemaName}
                    </strong>
                    {invoice.cinemaAddress ? ` · ${invoice.cinemaAddress}` : ""}
                  </span>
                </div>
              </div>

              {/* Cinema Spec Grid */}
              <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[var(--cz-border)] bg-[var(--cz-elevated)] p-3.5 sm:gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-subtle)]">
                    <Clock size={12} />
                    Suất chiếu
                  </p>
                  <p className="mt-1 truncate text-sm font-extrabold text-[var(--cz-text)]">
                    {invoice.startTime || "—"}
                    {invoice.endTime ? ` – ${invoice.endTime}` : ""}
                  </p>
                </div>

                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-subtle)]">
                    <DoorOpen size={12} />
                    Phòng chiếu
                  </p>
                  <p className="mt-1 truncate text-sm font-extrabold text-[var(--cz-text)]">
                    {invoice.roomName || "—"}
                  </p>
                </div>

                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-subtle)]">
                    <Film size={12} />
                    Thời lượng
                  </p>
                  <p className="mt-1 text-sm font-bold text-[var(--cz-text)]">
                    {invoice.durationMinutes != null
                      ? `${invoice.durationMinutes} phút`
                      : "—"}
                  </p>
                </div>

                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-subtle)]">
                    <CreditCard size={12} />
                    Thanh toán
                  </p>
                  <p className="mt-1 truncate text-sm font-bold text-[var(--cz-text)]">
                    {invoice.paymentMethodLabel || invoice.paymentMethod || "—"}
                  </p>
                </div>
              </div>

              {/* Seat Chips */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-subtle)]">
                  Ghế ngồi:
                </span>
                {seatChips.length > 0 ? (
                  seatChips.map((seat) => (
                    <span
                      key={seat.code}
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-xs font-extrabold ${getSeatBadgeStyle(seat.type)}`}
                    >
                      {seat.code}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-[var(--cz-text-muted)]">—</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* PERFORATED TEAR-LINE WITH SEMICIRCULAR TICKET NOTCHES */}
        <div className="relative flex items-center justify-center lg:w-0">
          {/* Mobile horizontal dashed divider + left/right cutouts */}
          <div className="relative flex w-full items-center lg:hidden">
            <span className="h-6 w-3 rounded-r-full border border-l-0 border-[var(--cz-border)] bg-[var(--cz-canvas)]" />
            <div className="flex-1 border-t-2 border-dashed border-[var(--cz-border-strong)]" />
            <span className="h-6 w-3 rounded-l-full border border-r-0 border-[var(--cz-border)] bg-[var(--cz-canvas)]" />
          </div>

          {/* Desktop vertical dashed divider + top/bottom cutouts */}
          <div className="relative hidden h-full flex-col items-center lg:flex">
            <span className="absolute -top-3.5 left-1/2 z-10 h-7 w-7 -translate-x-1/2 rounded-full border border-[var(--cz-border)] bg-[var(--cz-canvas)]" />
            <div className="h-full border-l-2 border-dashed border-[var(--cz-border-strong)]" />
            <span className="absolute -bottom-3.5 left-1/2 z-10 h-7 w-7 -translate-x-1/2 rounded-full border border-[var(--cz-border)] bg-[var(--cz-canvas)]" />
          </div>
        </div>

        {/* RIGHT QR STUB */}
        <div className="flex w-full shrink-0 flex-col items-center justify-between gap-4 bg-[var(--cz-elevated)]/60 p-5 sm:p-7 lg:w-[300px]">
          {/* Status Pill */}
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-subtle)]">
              Trạng thái
            </span>
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold uppercase tracking-wide"
              style={{
                backgroundColor: `${statusColor}1F`,
                color: statusColor,
                borderColor: `${statusColor}66`,
              }}
            >
              {isPaid && <CheckCircle2 size={13} />}
              {invoice.paymentStatusLabel || invoice.paymentStatus || "—"}
            </span>
          </div>

          {/* Crisp White Scannable QR Card */}
          <div className="flex flex-col items-center">
            <div className="relative rounded-2xl border border-[var(--cz-border-strong)] bg-white p-3 shadow-sm">
              <img
                alt={`QR ${invoice.bookingCode}`}
                className="h-36 w-36 object-contain sm:h-40 sm:w-40"
                src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=4&data=${encodeURIComponent(invoice.bookingCode ?? "")}`}
              />
            </div>

            <button
              type="button"
              onClick={handleCopyCode}
              title="Sao chép mã đặt vé"
              className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--cz-border)] bg-[var(--cz-window)] px-3 py-1.5 font-mono text-sm font-extrabold tracking-widest text-[var(--cz-text)] transition-colors hover:border-[var(--cz-accent)] hover:text-[var(--cz-accent)]"
            >
              <span>#{invoice.bookingCode}</span>
              {copied ? (
                <Check size={14} className="text-[var(--cz-success)]" />
              ) : (
                <Copy size={13} className="text-[var(--cz-text-subtle)]" />
              )}
            </button>
            <p className="mt-1 text-[11px] text-[var(--cz-text-subtle)]">
              {copied ? "Đã sao chép mã vé" : "Xuất trình mã QR tại cửa soát vé"}
            </p>
          </div>

          {/* Total Callout on Stub */}
          <div className="w-full rounded-xl border border-[var(--cz-border)] bg-[var(--cz-window)] px-4 py-2.5 text-center">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--cz-text-subtle)]">
              Tổng thanh toán
            </p>
            <p className="mt-0.5 text-xl font-black tracking-tight text-[var(--cz-accent)]">
              {Number(invoice.totalPrice ?? 0).toLocaleString("vi-VN")}đ
            </p>
            {invoice.paidAt && (
              <p className="mt-0.5 text-[11px] text-[var(--cz-text-muted)]">
                Thanh toán: {String(invoice.paidAt)}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
