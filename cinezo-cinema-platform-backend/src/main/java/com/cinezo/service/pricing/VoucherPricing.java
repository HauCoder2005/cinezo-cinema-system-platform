package com.cinezo.service.pricing;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;

import com.cinezo.models.Voucher;
import com.cinezo.models.Enum.DiscountType;

public final class VoucherPricing {
    private static final BigDecimal ONE_HUNDRED = BigDecimal.valueOf(100);

    private VoucherPricing() {
    }

    public static Quote calculate(Voucher voucher, BigDecimal subtotal, LocalDateTime now) {
        if (voucher == null) throw new IllegalArgumentException("Voucher not found");
        if (subtotal == null || subtotal.signum() < 0) throw new IllegalArgumentException("Invalid order amount");
        if (voucher.getStartAt() != null && now.isBefore(voucher.getStartAt())
                || voucher.getEndAt() != null && !now.isBefore(voucher.getEndAt())) {
            throw new IllegalArgumentException("Voucher has expired or not yet valid");
        }
        if (voucher.getUsageLimit() <= 0 || voucher.getUsedCount() >= voucher.getUsageLimit()) {
            throw new IllegalArgumentException("Voucher usage limit reached");
        }
        if (voucher.getMinOrderAmount() != null && subtotal.compareTo(voucher.getMinOrderAmount()) < 0) {
            throw new IllegalArgumentException("Order amount does not meet minimum requirement for voucher");
        }

        BigDecimal value = voucher.getDiscountValue();
        DiscountType type = voucher.getDiscountType();
        if (value == null || value.signum() <= 0 || type == null
                || type == DiscountType.PERCENT && value.compareTo(ONE_HUNDRED) > 0) {
            throw new IllegalArgumentException("Invalid voucher discount");
        }

        BigDecimal discount = type == DiscountType.PERCENT
                ? subtotal.multiply(value).divide(ONE_HUNDRED, 2, RoundingMode.HALF_UP)
                : value;
        discount = discount.min(subtotal);
        return new Quote(voucher.getId(), voucher.getCode(), type, value,
                discount, subtotal.subtract(discount));
    }

    public record Quote(int voucherId, String voucherCode, DiscountType discountType,
                        BigDecimal discountValue, BigDecimal discountAmount, BigDecimal finalPrice) {
    }
}
