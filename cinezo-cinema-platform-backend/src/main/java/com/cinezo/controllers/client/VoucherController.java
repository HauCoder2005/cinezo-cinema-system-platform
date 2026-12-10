package com.cinezo.controllers.client;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.cinezo.common.dtos.ApiResponse;
import com.cinezo.service.pricing.VoucherService;
import com.cinezo.service.pricing.VoucherPricing;

@RestController
@RequestMapping("/api/vouchers")
public class VoucherController {
    private final VoucherService voucherService;

    public VoucherController(VoucherService voucherService) {
        this.voucherService = voucherService;
    }

    @GetMapping("/check")
    public ApiResponse<VoucherPricing.Quote> check(@RequestParam String code, @RequestParam BigDecimal price) {
        try {
            return new ApiResponse<>("Voucher valid", voucherService.quote(code, price));
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, exception.getMessage(), exception);
        }
    }

    @GetMapping("/offers")
    public ApiResponse<List<VoucherService.Offer>> offers() {
        return new ApiResponse<>("Success", voucherService.offers());
    }
}
