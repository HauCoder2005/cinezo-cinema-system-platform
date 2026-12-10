package com.cinezo.monitoring;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalManagementPort;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.client.RestTemplate;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "management.server.port=0",
                "management.prometheus.metrics.export.enabled=true",
                "spring.datasource.url=jdbc:h2:mem:cinema_monitor_test;MODE=MySQL;NON_KEYWORDS=USER;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE"
        })
@ActiveProfiles("test")
class ActuatorMonitoringTest {

    @LocalServerPort
    private int applicationPort;

    @LocalManagementPort
    private int managementPort;

    private final RestTemplate client = new RestTemplate();

    @Test
    void managementPortExposesOnlyRequiredMonitoringEndpoints() {
        assertThat(managementPort).isNotEqualTo(applicationPort);

        ResponseEntity<String> liveness = client.getForEntity(
                "http://localhost:" + managementPort + "/actuator/health/liveness", String.class);
        ResponseEntity<String> readiness = client.getForEntity(
                "http://localhost:" + managementPort + "/actuator/health/readiness", String.class);
        ResponseEntity<String> metrics = client.getForEntity(
                "http://localhost:" + managementPort + "/actuator/prometheus", String.class);

        assertThat(liveness.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(readiness.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(metrics.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(metrics.getBody()).contains("jvm_memory_used_bytes");
        assertThat(metrics.getBody()).contains("application=\"cinezo-backend\"");
    }
}
