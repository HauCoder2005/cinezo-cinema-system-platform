package com.cinezo.service.pricing;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.OffsetDateTime;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Locale;

import com.cinezo.models.Voucher;
import com.cinezo.models.Enum.DiscountType;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.dao.DataIntegrityViolationException;

import com.cinezo.repositories.pricing.VoucherRepository;
import com.cinezo.common.dtos.PageResponse;
import com.cinezo.dtos.pricing.VoucherRequest;

@Service
public class VoucherService {
    public static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final VoucherRepository voucherRepository;

    public VoucherService(VoucherRepository voucherRepository) {
        this.voucherRepository = voucherRepository;
    }

    public PageResponse<Voucher> list(int page, int perPage, String search) {
        if (page < 1 || perPage < 1 || perPage > 100) throw new IllegalArgumentException("Phân trang không hợp lệ");
        int offset;
        try { offset = Math.multiplyExact(page - 1, perPage); }
        catch (ArithmeticException ex) { throw new IllegalArgumentException("Phân trang không hợp lệ"); }
        String keyword = "%" + (search == null ? "" : search.trim().toLowerCase(Locale.ROOT)) + "%";
        return new PageResponse<>("Lấy danh sách mã giảm giá thành công",
                voucherRepository.findPage(keyword, perPage, offset),
                new PageResponse.Meta(voucherRepository.count(keyword), perPage, page));
    }

    public Voucher detail(int id) {
        return voucherRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy mã giảm giá"));
    }

    @Transactional
    public Voucher create(VoucherRequest request) {
        Voucher voucher = validated(request);
        requireUniqueCode(voucher.getCode(), 0);
        return voucherRepository.insertManaged(voucher);
    }

    @Transactional
    public Voucher update(int id, VoucherRequest request) {
        Voucher voucher = validated(request);
        requireUniqueCode(voucher.getCode(), id);
        Voucher previous = lockedDetail(id);
        if (voucher.getUsageLimit() < previous.getUsedCount())
            throw new IllegalArgumentException("Số lượt sử dụng không được nhỏ hơn số lượt đã dùng");
        voucherRepository.updateManaged(id, voucher);
        return detail(id);
    }

    @Transactional
    public void delete(int id) {
        Voucher voucher = lockedDetail(id);
        if (voucher.getUsedCount() > 0 || voucherRepository.hasBookings(id)) throw usedVoucher();
        try { voucherRepository.deleteManaged(id); }
        catch (DataIntegrityViolationException ex) { throw usedVoucher(); }
    }

    private Voucher lockedDetail(int id) {
        return voucherRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy mã giảm giá"));
    }

    private ResponseStatusException usedVoucher() {
        return new ResponseStatusException(HttpStatus.CONFLICT, "Không thể xóa mã giảm giá đã có đơn hàng sử dụng");
    }

    private void requireUniqueCode(String code, int excludingId) {
        voucherRepository.lockCode(code.toLowerCase(Locale.ROOT));
        if (voucherRepository.codeExists(code, excludingId))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Mã giảm giá đã tồn tại");
    }

    private Voucher validated(VoucherRequest request) {
        BigDecimal value = request.discount_value();
        if (request.discount_type() == DiscountType.PERCENT
                && (value.compareTo(BigDecimal.ONE) < 0 || value.compareTo(BigDecimal.valueOf(100)) > 0))
            throw new IllegalArgumentException("Mức giảm phần trăm phải từ 1 đến 100");
        LocalDateTime start = parseDate(request.start_at(), false), end = parseDate(request.end_at(), true);
        if (!end.isAfter(start)) throw new IllegalArgumentException("Ngày kết thúc phải sau ngày bắt đầu");
        Voucher voucher = new Voucher();
        voucher.setCode(request.code().trim().toUpperCase(Locale.ROOT));
        voucher.setDescription(request.description());
        voucher.setDiscountType(request.discount_type());
        voucher.setDiscountValue(value);
        voucher.setMinOrderAmount(request.min_order_amount());
        voucher.setStartAt(start);
        voucher.setEndAt(end);
        voucher.setUsageLimit(request.usage_limit());
        return voucher;
    }

    private LocalDateTime parseDate(String input, boolean end) {
        try {
            if (input.matches("\\d{4}-\\d{2}-\\d{2}"))
                return LocalDate.parse(input).atTime(end ? LocalTime.of(23, 59, 59) : LocalTime.MIDNIGHT);
            try { return OffsetDateTime.parse(input).atZoneSameInstant(BUSINESS_ZONE).toLocalDateTime(); }
            catch (DateTimeParseException ex) { return LocalDateTime.parse(input); }
        } catch (DateTimeParseException ex) {
            throw new IllegalArgumentException("Ngày áp dụng mã giảm giá không hợp lệ");
        }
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
