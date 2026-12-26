import { IHttpError, IResponse } from "@/types/core/api";
import { Model } from "@/types/core/model";
import { useMutation } from "@tanstack/react-query";
import type {
  IBookingCalculateResponse,
  IBookingHold,
  ICalculateBookingFeeForm,
  ICreateBookingForAdminForm,
  ICreateBookingForAdminResponse,
  ICreateBookingForm,
  ICreateBookingResponse,
  IHoldBookingForm,
  IHoldSeatResponse,
  IReleaseSeatForm,
  IReleaseSeatResponse,
  IRetryPaymentForm,
  IRetryPaymentResponse,
} from "./type";

export class Booking extends Model {
  static queryKeys = {
    holdBooking: "HOLD_BOOKING_QUERY",
  };
  static holdBooking(payload: IHoldBookingForm) {
    return this.api.post<IHoldSeatResponse>({
      url: "/booking/hold-seat",
      data: payload,
    });
  }
  static caculateBookingFee(payload: ICalculateBookingFeeForm) {
    return this.api.post<IBookingCalculateResponse>({
      url: "/bookings/calculate",
      data: payload,
    });
  }
  static createBooking(payload: ICreateBookingForm) {
    return this.api.post<ICreateBookingResponse | IResponse<ICreateBookingResponse>>({
      url: "/bookings/create",
      data: payload,
    });
  }
  static releaseSeat(payload: IReleaseSeatForm) {
    return this.api.post<IReleaseSeatResponse>({
      url: "/booking/release-seat",
      data: payload,
    });
  }
  static createBookingForAdmin(payload: ICreateBookingForAdminForm) {
    return this.api.post<IResponse<any>>({
      url: "/admin/bookings/walk-in",
      data: payload,
    });
  }
  static getDetailBooking(bookingcode:string){
    return{
      queryKey: ["bookingDetail", bookingcode],
      queryFn:()=>{
        return this.api.get<IResponse<IBookingHold>>({
          url:`/bookings/detail/${bookingcode}`
        }).then(r=>r.data);
    }
  }
  }
  static getHoldDetailBooking(bookingCode:string){
    return{
      queryKey: ["holdBookingDetail", bookingCode],
      queryFn:()=>{
        return this.api.get<IResponse<any>>({
          url:`/bookings/hold-detail/${bookingCode}`
        }).then(r=>r.data);
    }
  }
}
  static retryPayment(payload: IRetryPaymentForm) {
    return this.api
      .post<IRetryPaymentResponse>({
        url: "/payment/retry",
        data: payload,
      })
      .then((r) => r.data);
  }
}

Booking.setup();

export function useHoldBookingMutation() {
  return useMutation<IHoldSeatResponse, IHttpError, IHoldBookingForm>({
    mutationFn: (payload: IHoldBookingForm) => {
      return Booking.holdBooking(payload).then((r) => r.data);
    },
  });
}
export function useCalculateBookingFeeMutation() {
  return useMutation<IBookingCalculateResponse, IHttpError, ICalculateBookingFeeForm>({
    mutationFn: (payload: ICalculateBookingFeeForm) => {
      return Booking.caculateBookingFee(payload).then((r) => r.data);
    },
  });
}
export function useCreateBookingMutation() {
  return useMutation<
    ICreateBookingResponse,
    IHttpError,
    ICreateBookingForm
  >({
    mutationFn: async (payload: ICreateBookingForm) => {
      const res = await Booking.createBooking(payload);
      const body = res.data as IResponse<ICreateBookingResponse>;
      return body.data ?? (body as unknown as ICreateBookingResponse);
    },
  });
}
export function useReleaseSeatMutation() {
  return useMutation<IReleaseSeatResponse, IHttpError, IReleaseSeatForm>({
    mutationFn: (payload: IReleaseSeatForm) => {
      return Booking.releaseSeat(payload).then((r) => r.data);
    },
  });
}
export function useCreateBookingForAdminMutation() {
  return useMutation<
    IResponse<ICreateBookingForAdminResponse>,
    IHttpError,
    ICreateBookingForAdminForm
  >({
    mutationFn: (payload: ICreateBookingForAdminForm) => {
      return Booking.createBookingForAdmin(payload).then((r) => r.data);
    },
  });
}
export function useRetryPayment() {
  return useMutation<IRetryPaymentResponse, IHttpError, IRetryPaymentForm>({
    mutationFn: (payload: IRetryPaymentForm) => {
      return Booking.retryPayment(payload);
    },
  });
}