package com.cinezo.service.reporting;

import com.cinezo.dtos.reporting.BusinessReports.Policy;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import org.yaml.snakeyaml.Yaml;

import java.io.IOException;
import java.util.Map;

@Service
public class PublicAssistantReadService {
    private final Map<String, Object> policies;

    public PublicAssistantReadService() throws IOException {
        try (var stream = new ClassPathResource("policies/vi.yaml").getInputStream()) {
            policies = new Yaml().load(stream);
        }
    }

    PublicAssistantReadService(Map<String, Object> policies) {
        this.policies = Map.copyOf(policies);
    }

    public Policy policy(String topic) {
        if (!(policies.get(topic) instanceof Map<?, ?> entry)) {
            throw new IllegalArgumentException("Chủ đề không hợp lệ");
        }
        String status = (String) entry.get("status");
        if (!"APPROVED".equals(status) && !"DRAFT".equals(status)) {
            throw new IllegalStateException("Invalid policy status");
        }
        String text = "APPROVED".equals(status) ? (String) entry.get("text") : null;
        if ("APPROVED".equals(status) && (text == null || text.isBlank())) {
            throw new IllegalStateException("Missing approved policy text");
        }
        return new Policy((String) policies.get("version"), topic, status, text);
    }
}
