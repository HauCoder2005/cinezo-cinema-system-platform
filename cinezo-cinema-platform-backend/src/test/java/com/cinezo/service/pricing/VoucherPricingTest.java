package com.cinezo.service.pricing;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import org.junit.jupiter.api.Test;

import com.cinezo.models.Voucher;
import com.cinezo.models.Enum.DiscountType;

class VoucherPricingTest {
    private final LocalDateTime today = LocalDateTime.of(2026, 12, 8, 12, 0);

    @Test
    void percentVoucher_reducesWholeSubtotalIncludingCombo() {
        Voucher voucher = voucher(DiscountType.PERCENT, "10", "150000");

        var quote = VoucherPricing.calculate(voucher, new BigDecimal("200000"), today);

        assertEquals(new BigDecimal("20000.00"), quote.discountAmount());
        assertEquals(new BigDecimal("180000.00"), quote.finalPrice());
    }

    @Test
    void amountVoucher_cannotReducePriceBelowZero() {
        Voucher voucher = voucher(DiscountType.AMOUNT, "30000", "0");

        var quote = VoucherPricing.calculate(voucher, new BigDecimal("20000"), today);

        assertEquals(new BigDecimal("20000"), quote.discountAmount());
        assertEquals(0, quote.finalPrice().signum());
    }

    @Test
    void invalidPercentageAndExhaustedVoucher_areRejected() {
        Voucher voucher = voucher(DiscountType.PERCENT, "150", "0");
        assertThrows(IllegalArgumentException.class,
                () -> VoucherPricing.calculate(voucher, new BigDecimal("100000"), today));
        voucher.setDiscountValue(BigDecimal.TEN);
        voucher.setUsedCount(5);
        assertThrows(IllegalArgumentException.class,
                () -> VoucherPricing.calculate(voucher, new BigDecimal("100000"), today));
    }

    @Test
    void voucherStartsAtOpeningTimeAndExpiresAtClosingTime() {
        Voucher voucher = voucher(DiscountType.PERCENT, "10", "0");
        voucher.setStartAt(today);
        voucher.setEndAt(today.plusHours(2));
        assertThrows(IllegalArgumentException.class,
                () -> VoucherPricing.calculate(voucher, BigDecimal.TEN, today.minusSeconds(1)));
        assertEquals(new BigDecimal("1.00"),
                VoucherPricing.calculate(voucher, BigDecimal.TEN, today).discountAmount());
        assertThrows(IllegalArgumentException.class,
                () -> VoucherPricing.calculate(voucher, BigDecimal.TEN, today.plusHours(2)));
    }

    private Voucher voucher(DiscountType type, String value, String minimum) {
        Voucher voucher = new Voucher();
        voucher.setId(1);
        voucher.setCode("CINEZO10");
        voucher.setDiscountType(type);
        voucher.setDiscountValue(new BigDecimal(value));
        voucher.setMinOrderAmount(new BigDecimal(minimum));
        voucher.setStartAt(today.minusDays(1));
        voucher.setEndAt(today.plusDays(1));
        voucher.setUsageLimit(5);
        return voucher;
    }
}
