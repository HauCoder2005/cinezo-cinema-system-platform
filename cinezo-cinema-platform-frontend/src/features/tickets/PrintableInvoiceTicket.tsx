/* eslint-disable @next/next/no-img-element */
/* eslint-disable react-hooks/static-components */
"use client";

import React from "react";
import dayjs from "dayjs";

export type PrintTicketResponse = {
  bookingCode: string;
  movieTitle: string;
  cinemaName: string;
  cinemaAddress: string;
  roomName: string;
  startTime: string;
  printedTickets: PrintedTicket[];
  combos?: { name: string; detail: string; price: number }[];
  totalPrice: number;
  totalPrinted: number;
  printedAt: string;
  printStamp: string;
  customerName?: string;
  duration?: string;
};

export type PrintedTicket = {
  ticketCode: string;
  seatCode: string;
  seatType: string;
  price: number;
  qrData: string;
};

function formatMoney(value?: number) {
  if (value == null) return "0";
  return value.toLocaleString("vi-VN");
}

function SideBrandStrip() {
  return (
    <div className="flex w-10 shrink-0 flex-col items-center justify-between bg-[#111318] py-4 text-white print:bg-black">
      <span className="text-[10px] font-black tracking-[0.28em] [writing-mode:vertical-rl]">
        CINEZO CINEMA
      </span>
      <span className="h-10 w-px bg-white/30" />
      <span className="text-[10px] font-black tracking-[0.28em] [writing-mode:vertical-rl]">
        ADMIT ONE
      </span>
    </div>
  );
}

function InfoRow({
  label,
  value,
  boldValue = false,
}: {
  label: string;
  value: React.ReactNode;
  boldValue?: boolean;
}) {
  return (
    <div className="grid grid-cols-[108px_1fr] items-start gap-2 py-0.5">
      <div className="text-[12px] text-neutral-600">{label}</div>
      <div
        className={`text-right text-[12px] text-neutral-900 ${boldValue ? "font-bold" : ""}`}
      >
        {value}
      </div>
    </div>
  );
}

export default function PrintableInvoiceTicket({
  data,
}: {
  data: PrintTicketResponse;
}) {
  React.useEffect(() => {
    document.body.classList.add("print-invoice-mode");
    return () => {
      document.body.classList.remove("print-invoice-mode");
    };
  }, []);

  if (!data) return null;

  const allSeatCodes = data.printedTickets.map((t) => t.seatCode).join(", ");
  const totalTicketPrice = data.printedTickets.reduce(
    (sum, t) => sum + t.price,
    0,
  );

  const TicketTemplate = ({
    isMasterTicket,
    singleTicket,
  }: {
    isMasterTicket: boolean;
    singleTicket?: PrintedTicket;
  }) => {
    const qrCodeValue = isMasterTicket
      ? data.bookingCode
      : (singleTicket?.qrData || singleTicket?.ticketCode || data.bookingCode);

    return (
      <div className="flex h-fit w-full max-w-[420px] break-inside-avoid overflow-hidden rounded-lg border border-neutral-300 bg-white shadow-xl print:max-w-none print:rounded-none print:border-0 print:shadow-none">
        <SideBrandStrip />

        <div className="flex flex-1 flex-col px-6 py-5 font-sans text-neutral-900">
          {/* Header */}
          <div className="flex flex-col items-center text-center">
            <img
              src="/logo/cinezo-logo-light-bg.svg"
              alt="Cinezo Cinema"
              className="h-9 w-auto object-contain"
            />
            <h1 className="mt-2 text-[13px] font-extrabold uppercase tracking-wide text-neutral-900">
              {data.cinemaName}
            </h1>
            <p className="mt-0.5 text-[10px] leading-tight text-neutral-500">
              {data.cinemaAddress || "Địa chỉ rạp chưa cập nhật"}
            </p>
          </div>

          <div className="my-3 border-t border-dashed border-neutral-300" />

          {/* Title */}
          <h2 className="my-1.5 text-center text-[16px] font-black uppercase tracking-[0.22em] text-neutral-900">
            {isMasterTicket ? "HÓA ĐƠN TỔNG" : "VÉ XEM PHIM"}
          </h2>

          {/* Core Showtime Info */}
          <div className="mt-2 space-y-1">
            <InfoRow label="Tên phim:" value={data.movieTitle} boldValue />
            <InfoRow label="Suất chiếu:" value={data.startTime} boldValue />
            <InfoRow label="Phòng chiếu:" value={data.roomName} boldValue />
            <InfoRow
              label="Ghế ngồi:"
              value={
                <span className="font-mono text-[13px] font-black">
                  {isMasterTicket ? allSeatCodes : singleTicket?.seatCode}
                </span>
              }
              boldValue
            />
            {!isMasterTicket && singleTicket && (
              <InfoRow
                label="Loại / Giá vé:"
                value={`${singleTicket.seatType} · ${formatMoney(singleTicket.price)}đ`}
                boldValue
              />
            )}
          </div>

          {/* Master Receipt Breakdown */}
          {isMasterTicket && (
            <>
              <div className="mt-3 flex items-end justify-between border-t border-dotted border-neutral-300 pt-2">
                <span className="text-[12px] text-neutral-700">
                  Tổng tiền vé ({data.printedTickets.length} ghế):
                </span>
                <span className="font-mono text-[12px] font-bold text-neutral-900">
                  {formatMoney(totalTicketPrice)}đ
                </span>
              </div>

              {data.combos && data.combos.length > 0 && (
                <div className="mt-3 border-t border-dotted border-neutral-300 pt-2">
                  <h3 className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-700">
                    Chi tiết hạng mục:
                  </h3>
                  <div className="space-y-1">
                    {data.combos.map((item, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-[1fr_auto] gap-2 text-[11px]"
                      >
                        <div>
                          <span className="font-semibold">{item.name}</span>
                          {item.detail && (
                            <span className="ml-1 text-neutral-500">
                              ({item.detail})
                            </span>
                          )}
                        </div>
                        <div className="font-mono font-bold">
                          {formatMoney(item.price)}đ
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="my-3 border-t-2 border-neutral-900" />
              <div className="flex items-baseline justify-between">
                <span className="text-[14px] font-extrabold uppercase">
                  Tổng thanh toán:
                </span>
                <span className="font-mono text-[17px] font-black text-[#FF4D5E] print:text-black">
                  {formatMoney(data.totalPrice)}đ
                </span>
              </div>
            </>
          )}

          {/* Perforated Footer & QR Code */}
          <div className="mt-4 border-t border-dashed border-neutral-300 pt-3">
            <div className="mb-3 flex justify-between text-[10px] text-neutral-600">
              <span>KH: {data.customerName || "Khách tại quầy"}</span>
              <span>
                In lúc: {dayjs(data.printedAt).format("DD/MM/YYYY HH:mm")}
              </span>
            </div>

            <div className="flex flex-col items-center">
              <img
                alt={`QR ${qrCodeValue}`}
                className="h-24 w-24 object-contain"
                src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=2&data=${encodeURIComponent(qrCodeValue)}`}
              />
              <div className="mt-1.5 font-mono text-[12px] font-extrabold tracking-[0.18em]">
                {qrCodeValue}
              </div>
              <p className="mt-1 text-[9px] uppercase tracking-wider text-neutral-500">
                Vui lòng giữ vé để soát tại cửa phòng chiếu
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="printable-invoice-root fixed inset-0 z-[9999] flex flex-col items-center gap-8 overflow-y-auto bg-neutral-200 p-8 print:bg-white print:p-0">
      <div className="flex w-full justify-center print:break-after-page">
        <TicketTemplate isMasterTicket={true} />
      </div>

      {data.printedTickets.map((ticket) => (
        <div
          key={ticket.ticketCode}
          className="flex w-full justify-center print:break-after-page"
        >
          <TicketTemplate isMasterTicket={false} singleTicket={ticket} />
        </div>
      ))}

      <style
        dangerouslySetInnerHTML={{
          __html: `
        @media print {
          body * { visibility: hidden; }
          .printable-invoice-root, .printable-invoice-root * { visibility: visible; }
          .printable-invoice-root { position: absolute; left: 0; top: 0; width: 100%; gap: 0; background: white; }
          @page { margin: 0; }
          .print\\:break-after-page { page-break-after: always; break-after: page; margin-bottom: 0 !important; }
        }
      `,
        }}
      />
    </div>
  );
}
