export interface IVoucher {
  id: number;
  code: string;
  description: string;
  discountType: string;
  discountValue: number;
  minOrderAmount: number;
  startAt: string;
  endAt: string;
  usageLimit: number;
  usedCount: number;
}

export interface ICheckVoucher {
  discountAmount: number;
  discountType: string;
  discountValue: number;
  finalPrice: number;
  voucherCode: string;
  voucherId: number;
}

export interface VoucherFormData {
  code: string;
  description: string;
  type: string;
  discount_type: string;
  discount_value: number;
  min_order_amount: number;
  start_at: string;
  end_at: string;
  usage_limit: number;
}
