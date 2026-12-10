package com.cinezo.dtos.concessions;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

class ConcessionResponseContractTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void comboItemIncludesProductDetailsWithExistingJsonNames() throws Exception {
        ComboItemResponseDTO item = new ComboItemResponseDTO(7, 12, "Bắp rang", 2, null, "/popcorn.png");
        item.setDescription("Vị caramel");
        item.setStock(15);
        item.setIs_active(1);

        JsonNode json = mapper.readTree(mapper.writeValueAsBytes(item));

        assertThat(json.path("productId").asInt()).isEqualTo(12);
        assertThat(json.path("productName").asText()).isEqualTo("Bắp rang");
        assertThat(json.path("image_url").asText()).isEqualTo("/popcorn.png");
        assertThat(json.path("description").asText()).isEqualTo("Vị caramel");
        assertThat(json.path("stock").asInt()).isEqualTo(15);
        assertThat(json.path("is_active").asInt()).isEqualTo(1);
    }
}
