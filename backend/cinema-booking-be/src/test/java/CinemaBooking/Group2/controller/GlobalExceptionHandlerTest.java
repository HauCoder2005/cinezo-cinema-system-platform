package CinemaBooking.Group2.controller;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import CinemaBooking.Group2.ultis.GlobalExceptionHandler;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class GlobalExceptionHandlerTest {

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new ExceptionTestProbeController())
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    @DisplayName("Valid request returns 200 OK without triggering exception handler")
    void testSuccessfulRequest() throws Exception {
        mockMvc.perform(get("/__test/exceptions/success"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("AuthException returns HTTP 401 UNAUTHORIZED with ErrorResponse payload")
    void testAuthException() throws Exception {
        mockMvc.perform(get("/__test/exceptions/auth-error"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error", is(true)))
                .andExpect(jsonPath("$.statusCode", is(401)))
                .andExpect(jsonPath("$.code", is("UNAUTHORIZED")))
                .andExpect(jsonPath("$.message", containsString("Token đã hết hạn")));
    }

    @Test
    @DisplayName("Validation error returns HTTP 400 BAD REQUEST with field errors map")
    void testValidationError() throws Exception {
        String invalidJson = """
                {
                    "name": "",
                    "age": 10
                }
                """;

        mockMvc.perform(post("/__test/exceptions/validation")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidJson))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", is(true)))
                .andExpect(jsonPath("$.statusCode", is(400)))
                .andExpect(jsonPath("$.code", is("BAD_REQUEST")))
                .andExpect(jsonPath("$.validationErrors.name", is("Tên không được để trống")))
                .andExpect(jsonPath("$.validationErrors.age", is("Tuổi phải từ 18 trở lên")));
    }

    @Test
    @DisplayName("Malformed JSON returns HTTP 400 BAD REQUEST")
    void testMalformedJson() throws Exception {
        String malformedJson = "{ name: invalid_json_syntax ";

        mockMvc.perform(post("/__test/exceptions/json")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(malformedJson))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.statusCode", is(400)))
                .andExpect(jsonPath("$.code", is("BAD_REQUEST")))
                .andExpect(jsonPath("$.message", containsString("Định dạng dữ liệu JSON không hợp lệ")));
    }

    @Test
    @DisplayName("Missing request parameter returns HTTP 400 BAD REQUEST")
    void testMissingParameter() throws Exception {
        mockMvc.perform(get("/__test/exceptions/missing-param"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.statusCode", is(400)))
                .andExpect(jsonPath("$.code", is("BAD_REQUEST")))
                .andExpect(jsonPath("$.message", containsString("Thiếu tham số yêu cầu: requiredParam")));
    }

    @Test
    @DisplayName("Type mismatch parameter returns HTTP 400 BAD REQUEST")
    void testTypeMismatch() throws Exception {
        mockMvc.perform(get("/__test/exceptions/type-mismatch").param("id", "not-a-number"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.statusCode", is(400)))
                .andExpect(jsonPath("$.code", is("BAD_REQUEST")))
                .andExpect(jsonPath("$.message", containsString("Tham số không đúng định dạng: id")));
    }

    @Test
    @DisplayName("Unsupported HTTP method returns HTTP 405 METHOD NOT ALLOWED")
    void testMethodNotSupported() throws Exception {
        mockMvc.perform(post("/__test/exceptions/success"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.statusCode", is(405)))
                .andExpect(jsonPath("$.code", is("METHOD_NOT_ALLOWED")));
    }

    @Test
    @DisplayName("Unsupported media type returns HTTP 415 UNSUPPORTED MEDIA TYPE")
    void testMediaTypeNotSupported() throws Exception {
        mockMvc.perform(post("/__test/exceptions/json")
                        .contentType(MediaType.APPLICATION_XML)
                        .content("<xml></xml>"))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(jsonPath("$.statusCode", is(415)))
                .andExpect(jsonPath("$.code", is("UNSUPPORTED_MEDIA_TYPE")));
    }

    @Test
    @DisplayName("DataAccessException returns HTTP 500 without exposing SQL details")
    void testDatabaseExceptionMasking() throws Exception {
        mockMvc.perform(get("/__test/exceptions/db-error"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.statusCode", is(500)))
                .andExpect(jsonPath("$.code", is("INTERNAL_SERVER_ERROR")))
                .andExpect(jsonPath("$.message", is("Lỗi thao tác cơ sở dữ liệu")))
                .andExpect(jsonPath("$.message", not(containsString("secret_table_users"))));
    }

    @Test
    @DisplayName("Unhandled Exception returns HTTP 500 without exposing internal stack trace")
    void testUnhandledExceptionMasking() throws Exception {
        mockMvc.perform(get("/__test/exceptions/unexpected"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.statusCode", is(500)))
                .andExpect(jsonPath("$.code", is("INTERNAL_SERVER_ERROR")))
                .andExpect(jsonPath("$.message", is("Lỗi hệ thống")))
                .andExpect(jsonPath("$.message", not(containsString("Internal sensitive stack trace secret message"))));
    }
}
