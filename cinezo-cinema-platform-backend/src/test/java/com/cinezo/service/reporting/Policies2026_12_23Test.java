package com.cinezo.service.reporting;

import static org.junit.jupiter.api.Assertions.*;

import com.fasterxml.jackson.databind.ObjectMapper;

import org.junit.jupiter.api.Test;

import java.util.Map;

class Policies2026_12_23Test {
    @Test
    void draftTextIsNeverSerializedAndApprovedTextIsPublished() throws Exception {
        var service =
                new PublicAssistantReadService(
                        Map.of(
                                "version",
                                "test.v1",
                                "other",
                                Map.of("status", "DRAFT", "text", "Chưa được duyệt"),
                                "ticket_pickup",
                                Map.of("status", "APPROVED", "text", "Xuất trình vé tại quầy.")));
        var draft = service.policy("other");
        assertNull(draft.text());
        assertFalse(new ObjectMapper().writeValueAsString(draft).contains("text"));
        assertEquals("Xuất trình vé tại quầy.", service.policy("ticket_pickup").text());
        assertEquals("APPROVED", service.policy("ticket_pickup").status());
    }
}
