package com.cinezo.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import com.cinezo.service.payment.PaymentEnvironment;

@ExtendWith(OutputCaptureExtension.class)
class Payment2026_12_18SandboxTest {
    private static final String SANDBOX = "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html";
    private static final String MOMO_TEST = "https://test-payment.momo.vn/v2/gateway/api/create";
    private final ApplicationContextRunner context = new ApplicationContextRunner()
            .withUserConfiguration(PaymentEnvironment.class)
            .withInitializer(ctx -> {
                ctx.getEnvironment().getPropertySources().remove("systemEnvironment");
                ctx.getEnvironment().setActiveProfiles("prod", "postgres");
            });

    @ParameterizedTest
    @ValueSource(strings = {
            "https://pay.vnpay.vn/vpcpay.html",
            "https://sandbox.vnpayment.vn.example.invalid/pay",
            "https://sandbox.vnpayment.vn@pay.vnpay.vn/pay",
            "http://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
            "https://sandbox.vnpayment.vn:8443/pay",
            "https://sandbox.vnpayment.vn/pay#fragment",
            "not a URI", ""
    })
    void prodRejectsNonSandboxVnpayByDefault(String url) {
        context.withPropertyValues("vnpay.payUrl=" + url).run(ctx -> {
            assertThat(ctx).hasFailed();
            assertThat(ctx.getStartupFailure()).hasRootCauseInstanceOf(IllegalStateException.class)
                    .hasStackTraceContaining("VNPAY_PAY_URL")
                    .hasStackTraceContaining("PAYMENT_ALLOW_LIVE=true");
        });
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "https://test-payment.momo.vn/v2/gateway/api/create"})
    void prodSandboxStartsWithOptionalMomo(String momo) {
        context.withPropertyValues("vnpay.payUrl=" + SANDBOX, "momo.endpoint=" + momo).run(ctx -> {
            assertThat(ctx).hasNotFailed();
            assertThat(ctx.getBean(PaymentEnvironment.class).getMode()).isEqualTo("sandbox");
        });
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "https://payment.momo.vn/v2/gateway/api/create",
            "https://test-payment.momo.vn.example.invalid/create",
            "https://test-payment.momo.vn@payment.momo.vn/create",
            "http://test-payment.momo.vn/v2/gateway/api/create"
    })
    void prodRejectsNonTestMomo(String momo) {
        context.withPropertyValues("vnpay.payUrl=" + SANDBOX, "momo.endpoint=" + momo).run(ctx -> {
            assertThat(ctx).hasFailed();
            assertThat(ctx.getStartupFailure()).hasStackTraceContaining("MOMO_ENDPOINT");
        });
    }

    @Test
    void explicitAllowLiveStartsAndReportsActualLiveMode() {
        context.withPropertyValues("vnpay.payUrl=https://pay.vnpay.vn/vpcpay.html",
                "momo.endpoint=https://payment.momo.vn/v2/gateway/api/create", "PAYMENT_ALLOW_LIVE=true")
                .run(ctx -> {
                    assertThat(ctx).hasNotFailed();
                    assertThat(ctx.getBean(PaymentEnvironment.class).getMode()).isEqualTo("live");
                });
    }

    @Test
    void allowLiveDoesNotLabelSandboxUrlsAsLive() {
        context.withPropertyValues("vnpay.payUrl=" + SANDBOX, "momo.endpoint=" + MOMO_TEST,
                "PAYMENT_ALLOW_LIVE=true", "PAYMENT_MODE=live").run(ctx -> {
                    assertThat(ctx).hasNotFailed();
                    assertThat(ctx.getBean(PaymentEnvironment.class).getMode()).isEqualTo("sandbox");
                });
    }

    @Test
    void mixedSandboxVnpayAndLiveMomoReportsLive() {
        context.withPropertyValues("vnpay.payUrl=" + SANDBOX,
                "momo.endpoint=https://payment.momo.vn/v2/gateway/api/create", "PAYMENT_ALLOW_LIVE=true")
                .run(ctx -> assertThat(ctx.getBean(PaymentEnvironment.class).getMode()).isEqualTo("live"));
    }

    @Test
    void nonProdKeepsExistingLiveConfigurationBehavior() {
        context.withInitializer(ctx -> ctx.getEnvironment().setActiveProfiles("dev"))
                .withPropertyValues("vnpay.payUrl=https://pay.vnpay.vn/vpcpay.html")
                .run(ctx -> {
                    assertThat(ctx).hasNotFailed();
                    assertThat(ctx.getBean(PaymentEnvironment.class).getMode()).isEqualTo("live");
                });
    }

    @Test
    void startupFailureNeverIncludesCredentialsOrRawUrl(CapturedOutput output) {
        String marker = "private-test-marker";
        context.withPropertyValues("vnpay.payUrl=https://user:" + marker + "@pay.vnpay.vn/pay",
                "vnpay.hashSecret=" + marker, "momo.secret-key=" + marker).run(ctx -> {
                    assertThat(ctx).hasFailed();
                    assertThat(ctx.getStartupFailure()).hasStackTraceContaining("VNPAY_PAY_URL")
                            .hasStackTraceContaining("sandbox.vnpayment.vn");
                    assertThat(ctx.getStartupFailure().getMessage()).doesNotContain(marker);
                });
        assertThat(output.getAll()).doesNotContain(marker);
    }
}
