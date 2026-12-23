package com.cinezo.service.assistant;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.test.web.client.MockRestServiceServer;
import com.cinezo.config.properties.AssistantProperties;
import com.cinezo.dtos.reporting.*;
import com.cinezo.dtos.reporting.BusinessReports.*;
import com.cinezo.security.AuthUserPrincipal;
import com.cinezo.service.reporting.BusinessReportService;
class MarketingDraft2026_12_23Test {
    @Test void sendsOnlyBriefChannelToneAndUsesInternalTokenThenLimitsPerUser() {
        var reports=mock(BusinessReportService.class);
        var day=LocalDate.of(2026,12,23);
        var brief=new Brief(1,day.minusDays(13),day,new MovieFacts(10,"Phim A","Drama",90,"T13","Gia đình",day,"NOW_SHOWING"),
            2,BigDecimal.valueOf(100000),List.of(),List.of(),3,"NET_ORDER_INCLUDING_CONCESSIONS");
        when(reports.brief(any(),eq(10),eq(1),isNull(),isNull())).thenReturn(brief);
        var builder=RestClient.builder().baseUrl("http://assistant");
        var server=MockRestServiceServer.bindTo(builder).build();
        var props=new AssistantProperties();props.setInternalToken("internal-test");
        var service=new MarketingDraftService(reports,builder.build(),props);
        var auth=new UsernamePasswordAuthenticationToken(new AuthUserPrincipal("private@example.test","MANAGER",1),null,List.of());
        for(int i=0;i<10;i++) server.expect(requestTo("http://assistant/v1/marketing/draft"))
            .andExpect(header("X-Cinezo-Internal-Token","internal-test"))
            .andExpect(request->{
                var raw=((org.springframework.mock.http.client.MockClientHttpRequest)request).getBodyAsString();
                var json=new com.fasterxml.jackson.databind.ObjectMapper().readTree(raw);
                assertEquals(3,json.size());assertTrue(json.has("brief"));assertTrue(json.has("channel"));assertTrue(json.has("tone"));
                assertFalse(raw.contains("private@example.test"));assertFalse(raw.contains("access_token"));assertFalse(raw.contains("bookingCode"));
            }).andRespond(withSuccess("{\"drafts\":{\"text\":\"Phim A\"},\"source\":\"template\"}",MediaType.APPLICATION_JSON));
        var request=new MarketingDraftRequest(10,1,"sms",null);
        for(int i=0;i<10;i++) { var result=service.draft(auth,request);assertEquals(brief,result.brief());assertTrue(result.notice().contains("cần duyệt")); }
        server.verify();
    }
    @Test void otherBranchRejectedBeforeAiCall() {
        var reports=new BusinessReportService(mock(com.cinezo.repositories.reporting.BusinessReportRepository.class));
        var http=mock(RestClient.class);var service=new MarketingDraftService(reports,http,new AssistantProperties());
        var auth=new UsernamePasswordAuthenticationToken(new AuthUserPrincipal("manager@test","MANAGER",1),null,List.of());
        assertThrows(org.springframework.security.access.AccessDeniedException.class,()->service.draft(auth,new MarketingDraftRequest(10,2,"sms",null)));
        verifyNoInteractions(http);
    }
}
