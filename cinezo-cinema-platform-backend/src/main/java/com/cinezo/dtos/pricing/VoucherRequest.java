package com.cinezo.dtos.pricing;

import java.math.BigDecimal;

import jakarta.validation.constraints.*;
import com.cinezo.models.Enum.DiscountType;

/** Field names match the existing admin FormData. Usage is always server-owned. */
public record VoucherRequest(
        @NotBlank @Size(max = 50) String code,
        @Size(max = 255) String description,
        @NotNull DiscountType discount_type,
        @NotNull @DecimalMin(value = "0", inclusive = false) @Digits(integer = 8, fraction = 2) BigDecimal discount_value,
        @NotNull @DecimalMin("0") @Digits(integer = 8, fraction = 2) BigDecimal min_order_amount,
        @NotBlank String start_at,
        @NotBlank String end_at,
        @NotNull @Min(0) Integer usage_limit) {
}
