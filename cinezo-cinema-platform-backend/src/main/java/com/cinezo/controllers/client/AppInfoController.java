package com.cinezo.controllers.client;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.cinezo.common.dtos.ApiResponse;
import com.cinezo.service.payment.PaymentEnvironment;

@RestController
@RequestMapping("/api/public/app-info")
public class AppInfoController {
    private final PaymentEnvironment paymentEnvironment;

    public AppInfoController(PaymentEnvironment paymentEnvironment) {
        this.paymentEnvironment = paymentEnvironment;
    }

    public record AppInfo(String paymentMode) {}

    @GetMapping
    public ResponseEntity<ApiResponse<AppInfo>> getInfo() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new ApiResponse<>("Success", new AppInfo(paymentEnvironment.getMode())));
    }
}
