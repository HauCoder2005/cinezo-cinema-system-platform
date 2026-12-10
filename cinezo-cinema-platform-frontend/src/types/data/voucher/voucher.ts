import { IHttpError, IResponse } from "@/types/core/api";
import { Model } from "@/types/core/model";
import { ObjectsFactory } from "@/types/core/objectFactory";
import { useMutation } from "@tanstack/react-query";
import type { ICheckVoucher, IVoucher, VoucherFormData } from "./type";

export const initialVoucherData: VoucherFormData = {
    code: "",
    description: "",
    type: "",
    discount_type: "",
    discount_value: 0,
    min_order_amount: 0,
    start_at: "",
    end_at: "",
    usage_limit: 0,
}
const modelConfig = {
    path: '/public/vouchers',
    modal: 'VoucherList'
}
export class Voucher extends Model {
    static queryKeys = {
        paginate: 'VOUCHER_PAGINATE_QUERY',
        findOne: 'VOUCHERS_FIND_ONE_QUERY',
        getRelate: 'VOUCHERS_FIND_RELATE'
    }
    static objects = ObjectsFactory.factory<IVoucher>(modelConfig, this.queryKeys)
    static voucherInfo(id: number) {
        return {
            queryKey: [this.queryKeys.findOne],
            queryFn: () => {
                return this.api
                    .get<IResponse<IVoucher>>({
                        url: `/public/vouchers/${id}`,
                    })
                    .then((res) => res.data);
            }
        }
    }
    static createVoucher(payload: FormData) {
        return this.api.post<IResponse<IVoucher>>({
            url: "/vouchers",
            data: payload,
        })
    }
    static editVoucher(id: Number, payload: FormData) {
        return this.api.put<IResponse<IVoucher>>({
            url: `/vouchers/${id}`,
            data: payload,
        })
    }
    static deleteVoucher(id: Number) {
        return this.api.delete<IResponse<IVoucher>>({
            url: `/vouchers/${id}`
        })
    }
    static checkVoucher(payload: { code: string, price: number }) {
        return this.api.get<IResponse<ICheckVoucher>>({
            url: "/vouchers/check",
            params: payload,
        })
    }
}
Voucher.setup();
export function useCreateVoucherMutation() {
    return useMutation<IResponse<IVoucher>, IHttpError, FormData>({
        mutationFn: (payload: FormData) => {
            return Voucher.createVoucher(payload).then((r) => r.data);
        },
    });
}
export function useUpdateVoucherMutation() {
    return useMutation<IResponse<IVoucher>, IHttpError, { id: Number, payload: FormData }>({
        mutationFn: ({ id, payload }: { id: Number, payload: FormData }) => {
            return Voucher.editVoucher(id, payload).then((r) => r.data);
        },
    });
}
export function useDeleteVoucherMutation() {
    return useMutation<IResponse<IVoucher>, IHttpError, number>({
        mutationFn: (id) => {
            return Voucher.deleteVoucher(id).then((r) => r.data);
        }
    })
}
export function useCheckVoucherMutation() {
    return useMutation<IResponse<ICheckVoucher>, IHttpError, { code: string; price: number }>({
        mutationFn: (payload: { code: string; price: number }) => {
            return Voucher.checkVoucher(payload).then((r) => r.data);
        },
    });
}