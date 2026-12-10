export interface IInvoiceItem {
  bookingCode: string;
  bookingId: number;
  cinemaAddress: string;
  cinemaName: string;
  createdAt: string;
  customerEmail: any;
  customerId: any;
  customerName: any;
  customerPhone: any;
  discountAmount: number;
  durationMinutes: number;
  endTime: string;
  format: string;
  invoiceNumber: string;
  lineItems: ILineItem[];
  movieTitle: string;
  paidAt: any;
  paymentMethod: string;
  paymentMethodLabel: string;
  paymentStatus: string;
  paymentStatusLabel: string;
  posterUrl: string;
  roomName: string;
  seatCodes: string;
  startTime: string;
  tickets: ITicket[];
  totalPrice: number;
  voucherCode: any;
}

export interface ILineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface ITicket {
  printed: boolean;
  printedAt: any;
  printedByName: any;
  seatCode: string;
  seatPrice: number;
  seatType: string;
  ticketCode: string;
}

export interface IInvoiceMeta {
  total: number;
  perPage: number;
  page: number;
}
