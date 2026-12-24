package com.cinezo.controllers.admin;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import com.cinezo.common.dtos.ApiResponse;
import com.cinezo.common.dtos.PageResponse;
import com.cinezo.dtos.pricing.VoucherRequest;
import com.cinezo.models.Voucher;
import com.cinezo.service.pricing.VoucherService;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/vouchers")
@PreAuthorize("hasAnyAuthority('ADMIN','MANAGER')")
public class VoucherAdminController {
    private final VoucherService vouchers;

    public VoucherAdminController(VoucherService vouchers) { this.vouchers = vouchers; }

    @GetMapping
    public PageResponse<Voucher> list(@RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int perPage, @RequestParam(required = false) String search) {
        return vouchers.list(page, perPage, search);
    }

    @GetMapping("/{id}")
    public ApiResponse<Voucher> detail(@PathVariable int id) {
        return new ApiResponse<>("Lấy mã giảm giá thành công", vouchers.detail(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<Voucher> create(@Valid @ModelAttribute VoucherRequest request,
            @RequestParam Map<String, String> fields) {
        rejectUsageInput(fields);
        return new ApiResponse<>("Tạo mã giảm giá thành công", vouchers.create(request));
    }

    @PutMapping("/{id}")
    public ApiResponse<Voucher> update(@PathVariable int id, @Valid @ModelAttribute VoucherRequest request,
            @RequestParam Map<String, String> fields) {
        rejectUsageInput(fields);
        return new ApiResponse<>("Cập nhật mã giảm giá thành công", vouchers.update(id, request));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable int id) {
        vouchers.delete(id);
        return new ApiResponse<>("Xóa mã giảm giá thành công", null);
    }

    private void rejectUsageInput(Map<String, String> fields) {
        if (fields.containsKey("used_count") || fields.containsKey("usedCount"))
            throw new IllegalArgumentException("Số lượt đã dùng do hệ thống quản lý");
    }
}
