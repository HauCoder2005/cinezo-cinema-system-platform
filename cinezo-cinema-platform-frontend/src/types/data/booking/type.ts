export interface MovieBooking {
  movie: string;
  showtime: string;
  cinema: string;
  seats: string;
  totalPrice: number;
}

export interface IHoldBookingForm {
  showtimeId: number;
  seatIds: number[];
}

export interface ICreateBookingForAdminForm {
  showtimeId: number;
  seatIds: number[];
  combos: IComboForAdmin[];
  products?: IProductForAdmin[];
  voucherCode: string;
  paymentMethod: string;
  staffId: number;
}

export interface IComboForAdmin {
  comboId: number;
  quantity: number;
}

export interface IProductForAdmin {
  productId: number;
  quantity: number;
}

export interface Seat {
  row: string;
  number: number;
  type: "standard" | "vip" | "couple" | "selected" | "booked";
  price: number;
}

export interface ICombo {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  quantity: number;
  itemType?: "COMBO" | "SINGLE";
}

export interface BookingState {
  step: number;
  showtimeId: string | null;
  movie: string;
  showtime: string;
  cinema: string;
  /** Dùng cho sidebar step 2/3 khi không còn data từ API */
  moviePosterUrl?: string;
  genre?: string;
  duration?: number;
  roomName?: string;
  startTime?: string;
  seats: string[];
  /** Map seatId (code hoặc row+number) -> giá từ API */
  seatPriceMap: Record<string, number>;
  paymentMethod: "momo" | "vnpay" | null;
  combos: ICombo[];
  bookingFee: number;
  /** Voucher code đã áp dụng ở bước combo */
  voucherCode: string;
  /** Số tiền được giảm từ voucher */
  voucherDiscountAmount: number;
  /** Thời điểm hết hạn giữ ghế (ISO string từ API hold-seat) */
  holdExpiresAt?: string;
  holdToken?: string;
  /** Id ghế (number) đã gửi khi hold – dùng cho calculate fee / create booking */
  heldSeatIds?: number[];
  /** Kết quả tính giá chính thức từ POST /api/bookings/calculate */
  serverCalculation?: IBookingCalculateResponse | null;
}

export interface IHoldSeatResponse {
  success: boolean;
  message?: string;
  holdToken?: string;
  expiresAt?: string | number | null;
  heldSeatIds?: number[];
  failedSeatIds?: number[];
}

export interface IReleaseSeatResponse {
  success: boolean;
  message?: string;
  releasedSeatIds?: number[];
}

export interface IBookingCalculateBreakdown {
  seats?: Array<{
    seatId: number;
    seatCode: string;
    seatType: string;
    basePrice: number;
    extraPrice: number;
    totalPrice: number;
  }>;
  combos?: Array<{
    comboId: number;
    comboName: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }>;
  products?: Array<{
    productId: number;
    productName: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }>;
  holiday?: {
    holidayName: string;
    adjustmentType: string;
    value: number;
    surchargeAmount: number;
  } | null;
}

export interface IBookingCalculateResponse {
  basePrice: number;
  seatExtraPrice: number;
  comboPrice: number;
  productPrice: number;
  holidaySurcharge: number;
  subtotal: number;
  discountAmount: number;
  totalPrice: number;
  voucherCode?: string | null;
  breakdown?: IBookingCalculateBreakdown | null;
}

export type IReleaseSeatForm = IHoldBookingForm;

export type PaymentMethod = {
  id: "momo" | "vnpay";
  name: string;
  description: string;
  icon: string;
};

export interface ICreateBookingForm {
  userId: number;
  showtimeId: number;
  seatIds: number[];
  combos?: IComboBooking[];
  products?: IProductBooking[];
  voucherCode: string;
  paymentMethod: string;
  bankCode?: string | null;
}

export type ICalculateBookingFeeForm = Omit<
  ICreateBookingForm,
  "paymentMethod" | "userId" | "bankCode"
>;

export interface IComboBooking {
  comboId: number;
  quantity: number;
}

export interface IProductBooking {
  productId: number;
  quantity: number;
}

export interface IRetryPaymentForm {
  bookingCode: string;
  paymentMethod: string;
  bankCode?: string | null;
}

export interface IRetryPaymentResponse {
  url?: string;
  paymentUrl?: string;
  data?: {
    url?: string;
    paymentUrl?: string;
  };
}

/** Response từ API create booking (có paymentUrl để chuyển sang cổng thanh toán) */
export interface ICreateBookingResponse {
  bookingId: number;
  bookingCode: string;
  paymentMethod: string;
  paymentStatus: string;
  paymentUrl: string | null;
  message?: string;
  showtimeId?: number;
  userId?: number;
  totalPrice?: number;
  discountAmount?: number;
  createdAt?: string | null;
}

export interface ICreateBookingForAdminResponse {
  bookingCode: string;
  bookingId: number;
  cinemaName: string;
  combos: IComboForAdmin[];
  createdAt: any;
  createdByStaffId: number;
  createdByStaffName: string;
  discountAmount: number;
  movieTitle: string;
  paymentMethod: string;
  paymentStatus: string;
  paymentUrl: string;
  products: any[];
  roomName: string;
  seats: Seat[];
  showtime: string;
  showtimeId: number;
  totalPrice: number;
  voucherCode: string;
}

export interface IBookingHold {
  ageRating: any;
  bookingCode: string;
  checkin: boolean;
  cinemaAddress: string;
  cinemaName: string;
  createdAt: string;
  durationMinutes: number;
  endTime: string;
  format: string;
  id: number;
  items: ItemHoldBooking[];
  movieTitle: string;
  paymentMethod: string;
  posterUrl: string;
  qrData: string;
  remainingSeconds: number;
  roomName: string;
  seatCodes: string;
  showDate: string;
  startTime: string;
  status: string;
  statusLabel: string;
  tagline: string;
  tickets: ITicketHold[];
  totalPrice: number;
}

export interface ItemHoldBooking {
  name: string;
  quantity: number;
  price: number;
}

export interface ITicketHold {
  seatName: string;
  ticketType: string;
  price: number;
  ticketCode: string;
  printed: boolean;
}
