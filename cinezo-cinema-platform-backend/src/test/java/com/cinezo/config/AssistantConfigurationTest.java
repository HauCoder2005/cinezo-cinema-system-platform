package com.cinezo.config;

import static org.assertj.core.api.Assertions.assertThat;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import com.cinezo.config.properties.AssistantProperties;

class AssistantConfigurationTest {
    private final ApplicationContextRunner context = new ApplicationContextRunner()
            .withUserConfiguration(AssistantConfiguration.class)
            .withInitializer(ctx -> ctx.getEnvironment().getPropertySources().remove("systemEnvironment"));

    @Test
    void absentTokenDoesNotPreventStartup() {
        context.run(ctx -> {
            assertThat(ctx).hasNotFailed();
            AssistantProperties properties = ctx.getBean(AssistantProperties.class);
            assertThat(properties.getInternalToken()).isNull();
            assertThat(properties.getBaseUrl()).isEqualTo("http://127.0.0.1:8090");
            assertThat(properties.getConnectTimeout()).isEqualTo(Duration.ofSeconds(2));
            assertThat(properties.getReadTimeout()).isEqualTo(Duration.ofSeconds(170));
            assertThat(properties.isEnabled()).isTrue();
        });
    }

    @Test
    void documentedTokenEnvironmentNameAndTimeoutsAreBound() {
        context.withPropertyValues("CINEZO_ASSISTANT_INTERNAL_TOKEN=test-only",
                "cinezo.assistant.read-timeout=30s", "cinezo.assistant.enabled=false")
                .run(ctx -> {
                    assertThat(ctx).hasNotFailed();
                    AssistantProperties properties = ctx.getBean(AssistantProperties.class);
                    assertThat(properties.getInternalToken()).isEqualTo("test-only");
                    assertThat(properties.getReadTimeout()).isEqualTo(Duration.ofSeconds(30));
                    assertThat(properties.isEnabled()).isFalse();
                });
    }
    @Test
    void publicEnvironmentNamesConfigureColdStartTimeoutAndEndpoint() {
        context.withPropertyValues("CINEZO_ASSISTANT_READ_TIMEOUT=170s",
                "CINEZO_ASSISTANT_BASE_URL=https://example.modal.run")
                .run(ctx -> {
                    var properties = ctx.getBean(AssistantProperties.class);
                    assertThat(properties.getReadTimeout()).isEqualTo(Duration.ofSeconds(170));
                    assertThat(properties.getBaseUrl()).isEqualTo("https://example.modal.run");
                });
    }
}
