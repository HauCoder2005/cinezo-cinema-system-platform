package com.cinezo.service.pricing;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.OffsetDateTime;
import java.util.List;

import com.cinezo.models.Voucher;
import com.cinezo.models.Enum.DiscountType;

import org.springframework.stereotype.Service;

import com.cinezo.repositories.pricing.VoucherRepository;

@Service
public class VoucherService {
    public static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final VoucherRepository voucherRepository;

    public VoucherService(VoucherRepository voucherRepository) {
        this.voucherRepository = voucherRepository;
    }

    /**
     * Báo giá voucher cho một subtotal; ném IllegalArgumentException khi voucher không hợp lệ.
     */
    public VoucherPricing.Quote quote(String code, BigDecimal subtotal) {
        var voucher = voucherRepository.findByCode(code == null ? null : code.trim());
        return VoucherPricing.calculate(voucher, subtotal, LocalDateTime.now(BUSINESS_ZONE));
    }

    public List<Offer> offers() {
        LocalDateTime now = LocalDateTime.now(BUSINESS_ZONE);
        return voucherRepository.getAll().stream()
                .filter(v -> v.getEndAt() != null && v.getEndAt().isAfter(now))
                .filter(v -> v.getUsageLimit() > v.getUsedCount())
                .map(v -> toOffer(v, now))
                .toList();
    }

    private Offer toOffer(Voucher voucher, LocalDateTime now) {
        return new Offer(voucher.getCode(), voucher.getDescription(), voucher.getDiscountType(),
                voucher.getDiscountValue(), voucher.getMinOrderAmount(),
                voucher.getStartAt() == null ? null : voucher.getStartAt().atZone(BUSINESS_ZONE).toOffsetDateTime(),
                voucher.getEndAt().atZone(BUSINESS_ZONE).toOffsetDateTime(),
                voucher.getStartAt() != null && voucher.getStartAt().isAfter(now) ? "UPCOMING" : "ACTIVE");
    }

    public record Offer(String code, String description, DiscountType discountType,
                        BigDecimal discountValue, BigDecimal minOrderAmount,
                        OffsetDateTime startAt, OffsetDateTime endAt, String status) { }
}
