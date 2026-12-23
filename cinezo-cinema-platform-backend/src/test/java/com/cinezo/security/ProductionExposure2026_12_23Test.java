package com.cinezo.security;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(
        properties = {
            "app.cors.allowed-origins=https://example.test",
            "spring.datasource.url=jdbc:h2:mem:prod_exposure;MODE=MySQL;NON_KEYWORDS=USER;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE"
        })
@AutoConfigureMockMvc
@ActiveProfiles({"test", "prod"})
class ProductionExposure2026_12_23Test {
    @Autowired MockMvc mvc;
    @org.springframework.test.context.bean.override.mockito.MockitoBean JwtService jwt;

    @org.springframework.test.context.bean.override.mockito.MockitoBean
    com.cinezo.repositories.users.UserRepository users;

    @org.springframework.test.context.bean.override.mockito.MockitoBean
    com.cinezo.service.assistant.AssistantService assistant;

    @Test
    void assistantQuotaRunsAfterTrustedAuthenticationEvenWithoutXff() throws Exception {
        var user = new com.cinezo.models.User();
        user.setEmail("quota@test");
        user.setRoleName("CLIENT");
        user.setCinemaId(0);
        user.setIsActive(1);
        org.mockito.Mockito.when(jwt.validateToken("test-quota")).thenReturn(true);
        org.mockito.Mockito.when(jwt.getEmail("test-quota")).thenReturn(user.getEmail());
        org.mockito.Mockito.when(users.findByEmail(user.getEmail())).thenReturn(user);
        org.mockito.Mockito.when(
                        assistant.chat(
                                org.mockito.ArgumentMatchers.any(),
                                org.mockito.ArgumentMatchers.any(),
                                org.mockito.ArgumentMatchers.any()))
                .thenReturn(
                        new com.cinezo.dtos.assistant.AssistantChatResponse(
                                "Có phim", "tool", "test"));
        for (int i = 0; i < 7; i++) {
            mvc.perform(
                            org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                                    .post("/api/assistant/chat")
                                    .header("Authorization", "Bearer test-quota")
                                    .contentType("application/json")
                                    .content(
                                            "{\"messages\":[{\"role\":\"user\",\"content\":\"Tìm"
                                                + " phim\"}]}"))
                    .andExpect(status().is(i == 6 ? 429 : 200));
        }
    }

    @Test
    void swaggerAndApiDocsAreNotPublishedInProd() throws Exception {
        for (String path :
                new String[] {
                    "/api/v2/cinezo/openapi",
                    "/api/v2/cinezo/swagger",
                    "/v3/api-docs",
                    "/swagger-ui/index.html"
                }) {
            mvc.perform(get(path)).andExpect(status().isNotFound());
        }
    }
}
