package com.cinezo.service.payment;

import java.net.URI;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Lazy;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Component;

@Component
@Lazy(false)
public class PaymentEnvironment {
    private final String mode;

    public PaymentEnvironment(Environment environment,
            @Value("${vnpay.payUrl:https://sandbox.vnpayment.vn/paymentv2/vpcpay.html}") String vnpayUrl,
            @Value("${momo.endpoint:}") String momoEndpoint) {
        boolean vnpaySandbox = isSandbox(vnpayUrl, "sandbox.vnpayment.vn");
        boolean momoSandbox = momoEndpoint.isBlank() || isSandbox(momoEndpoint, "test-payment.momo.vn");
        boolean allowLive = "true".equalsIgnoreCase(environment.getProperty("PAYMENT_ALLOW_LIVE", "false").trim());
        if (environment.acceptsProfiles(Profiles.of("prod")) && !allowLive) {
            if (!vnpaySandbox) {
                throw new IllegalStateException("Demo prod yêu cầu VNPAY_PAY_URL dùng HTTPS, host sandbox.vnpayment.vn, cổng 443. "
                        + "Chỉ đặt PAYMENT_ALLOW_LIVE=true khi chủ động cho phép thanh toán thật.");
            }
            if (!momoSandbox) {
                throw new IllegalStateException("Demo prod yêu cầu MOMO_ENDPOINT trống hoặc dùng HTTPS, host test-payment.momo.vn, cổng 443. "
                        + "Chỉ đặt PAYMENT_ALLOW_LIVE=true khi chủ động cho phép thanh toán thật.");
            }
        }
        this.mode = vnpaySandbox && momoSandbox ? "sandbox" : "live";
    }

    private static boolean isSandbox(String value, String host) {
        try {
            URI uri = URI.create(value);
            return "https".equalsIgnoreCase(uri.getScheme()) && host.equalsIgnoreCase(uri.getHost())
                    && uri.getUserInfo() == null && uri.getFragment() == null
                    && (uri.getPort() == -1 || uri.getPort() == 443);
        } catch (IllegalArgumentException ignored) {
            return false;
        }
    }

    public String getMode() {
        return mode;
    }
}
