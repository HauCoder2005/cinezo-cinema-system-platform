package com.cinezo.security;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import jakarta.servlet.http.Cookie;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import com.cinezo.models.User;
import com.cinezo.repositories.users.UserRepository;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:rbac_http_test;MODE=MySQL;NON_KEYWORDS=USER;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RbacHttpIntegrationTest {

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private JwtService jwt;

    @MockitoBean
    private UserRepository users;

    @Autowired
    private ObjectMapper objectMapper;

    private MvcResult csrfToken() throws Exception {
        return mvc.perform(get("/api/auth/csrf"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.token").isString())
                .andReturn();
    }

    @Test
    void writeRequiresCsrfCookieAndMatchingHeader() throws Exception {
        MvcResult issued = csrfToken();
        JsonNode body = objectMapper.readTree(issued.getResponse().getContentAsString());
        String token = body.path("data").path("token").asText();
        Cookie cookie = issued.getResponse().getCookie("XSRF-TOKEN");

        mvc.perform(post("/api/client/reviews/create-comment"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/client/reviews/create-comment")
                        .cookie(cookie)
                        .header("X-XSRF-TOKEN", "wrong"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/client/reviews/create-comment")
                        .cookie(cookie)
                        .header("X-XSRF-TOKEN", token))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void staffCannotListUsersAndAnonymousCannotPostReview() throws Exception {
        User staff = new User();
        staff.setEmail("staff@test.local");
        staff.setRoleName("STAFF");
        staff.setCinemaId(7);
        staff.setIsActive(1);
        com.cinezo.security.JwtTestClaims.stub(jwt, "signed", staff.getEmail(), com.cinezo.security.JwtService.TokenType.ASSISTANT);
        when(users.findByEmail(staff.getEmail())).thenReturn(staff);

        mvc.perform(get("/api/users").header(HttpHeaders.AUTHORIZATION, "Bearer signed"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/client/reviews/create-comment")
                        .param("userId", "10").param("movieId", "1").param("rating", "5"))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/api/public/combo/1"))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/api/public/combo/1")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer signed"))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/api/movies/delete-movies/1")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer signed"))
                .andExpect(status().isForbidden());
    }

    @Test
    void managerCannotReadUserFromAnotherCinema() throws Exception {
        User manager = new User();
        manager.setEmail("manager@test.local");
        manager.setRoleName("MANAGER");
        manager.setCinemaId(7);
        manager.setIsActive(1);
        User otherCinemaStaff = new User();
        otherCinemaStaff.setRoleId(3);
        otherCinemaStaff.setRoleName("STAFF");
        otherCinemaStaff.setCinemaId(8);
        com.cinezo.security.JwtTestClaims.stub(jwt, "signed", manager.getEmail(), com.cinezo.security.JwtService.TokenType.ASSISTANT);
        when(users.findByEmail(manager.getEmail())).thenReturn(manager);
        when(users.findById(10)).thenReturn(otherCinemaStaff);

        mvc.perform(get("/api/users/10").header(HttpHeaders.AUTHORIZATION, "Bearer signed"))
                .andExpect(status().isForbidden());
    }
}
