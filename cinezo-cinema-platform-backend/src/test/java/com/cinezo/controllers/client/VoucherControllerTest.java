package com.cinezo.controllers.client;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import com.cinezo.models.Voucher;
import com.cinezo.models.Enum.DiscountType;
import com.cinezo.repositories.pricing.VoucherRepository;
import com.cinezo.service.pricing.VoucherService;

class VoucherControllerTest {
    @Test
    void check_returnsActualDiscountAndFinalPriceForPreview() throws Exception {
        VoucherRepository repository = mock(VoucherRepository.class);
        Voucher voucher = new Voucher();
        voucher.setId(9);
        voucher.setCode("SAVE10");
        voucher.setDiscountType(DiscountType.PERCENT);
        voucher.setDiscountValue(BigDecimal.TEN);
        voucher.setUsageLimit(5);
        voucher.setStartAt(LocalDateTime.now(VoucherService.BUSINESS_ZONE).minusDays(1));
        voucher.setEndAt(LocalDateTime.now(VoucherService.BUSINESS_ZONE).plusDays(1));
        when(repository.findByCode("SAVE10")).thenReturn(voucher);

        MockMvcBuilders.standaloneSetup(new VoucherController(new VoucherService(repository))).build()
                .perform(get("/api/vouchers/check").param("code", "SAVE10").param("price", "150000"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.discountAmount").value(15000.00))
                .andExpect(jsonPath("$.data.finalPrice").value(135000.00))
                .andExpect(jsonPath("$.data.voucherCode").value("SAVE10"));
    }

    @Test
    void offers_exposePreciseWindowAndUpcomingStatus() throws Exception {
        VoucherRepository repository = mock(VoucherRepository.class);
        Voucher voucher = new Voucher();
        voucher.setCode("COMINGSOON");
        voucher.setDiscountType(DiscountType.AMOUNT);
        voucher.setDiscountValue(new BigDecimal("25000"));
        voucher.setUsageLimit(10);
        voucher.setStartAt(LocalDateTime.now(VoucherService.BUSINESS_ZONE).plusHours(1));
        voucher.setEndAt(LocalDateTime.now(VoucherService.BUSINESS_ZONE).plusDays(1));
        when(repository.getAll()).thenReturn(List.of(voucher));

        MockMvcBuilders.standaloneSetup(new VoucherController(new VoucherService(repository))).build()
                .perform(get("/api/vouchers/offers"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].code").value("COMINGSOON"))
                .andExpect(jsonPath("$.data[0].status").value("UPCOMING"))
                .andExpect(jsonPath("$.data[0].startAt").exists())
                .andExpect(jsonPath("$.data[0].endAt").exists());
    }
}
