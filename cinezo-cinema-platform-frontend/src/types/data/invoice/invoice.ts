import { IResponse } from "@/types/core/api";
import { Model } from "@/types/core/model";
import { ObjectsFactory } from "@/types/core/objectFactory";
import type { IInvoiceItem } from "./type";

export const paymentStatus = {
  PAID: "PAID",
  PENDING: "PENDING",
  CANCELLED: "CANCELLED",
  FAILED: "FAILED",
} as const;
export const colorPaymentStatus = {
  PAID: "#01BF5D",
  PENDING: "#FFC107",
  CANCELLED: "#FF0000",
  FAILED: "#FF0000",
} as const;

const modelConfig = {
  path: "/admin/invoices",
  modal: "InvoiceList",
};
export class Invoice extends Model {
  static queryKeys = {
    paginate: "INVOICES_PAGINATE_QUERY",
    detail: "INVOICES_DETAIL_QUERY",
  };
  static objects = ObjectsFactory.factory<IInvoiceItem>(
    modelConfig,
    this.queryKeys,
  );
  static getInvoices(params: {
    cinemaId?: number | null;
    keyword?: string;
    search?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    perPage?: number;
  } = {}) {
    const page = params.page ?? 1;
    const perPage = params.perPage ?? 10;
    const cinemaId = params.cinemaId ?? null;
    const keyword = (params.keyword ?? params.search ?? "").trim();

    return {
      queryKey: [this.queryKeys.paginate, cinemaId, page, perPage, keyword, params.status ?? null, params.startDate ?? null, params.endDate ?? null],
      queryFn: async () => {
        const res = await this.api.get<any>({
          url: "/admin/invoices",
          params: {
            ...(cinemaId !== null ? { cinemaId } : {}),
            page,
            perPage,
            ...(keyword ? { keyword } : {}),
            ...(params.status ? { status: params.status } : {}),
            ...(params.startDate ? { startDate: params.startDate } : {}),
            ...(params.endDate ? { endDate: params.endDate } : {}),
          },
        });
        const raw = res.data;
        const data = Array.isArray(raw?.data) ? raw.data : Array.isArray(raw) ? raw : [];
        const total = raw?.meta?.total ?? raw?.total ?? data.length;
        return { message: "Success", data, meta: { total, perPage, page } };
      },
    };
  }

  static getInvoiceDetail(bookingCode: string) {
    return {
      queryKey: [this.queryKeys.detail, bookingCode],
      queryFn: () => {
        return this.api.get<IResponse<IInvoiceItem>>({
          url: `/admin/invoices/${bookingCode}`,
        });
      },
    };
  }
}
Invoice.setup(modelConfig);