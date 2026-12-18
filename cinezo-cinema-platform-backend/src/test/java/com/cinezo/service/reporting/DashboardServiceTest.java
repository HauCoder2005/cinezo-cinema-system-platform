package com.cinezo.service.reporting;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import com.cinezo.dtos.reporting.dashboardnreports.ReportMovieOptionDTO;
import com.cinezo.dtos.reporting.dashboardnreports.RevenueReportResponseDTO;
import com.cinezo.repositories.reporting.DashboardRepository;
import com.cinezo.repositories.reporting.DashboardRepository.MovieOptionRow;
import com.cinezo.repositories.reporting.DashboardRepository.RevenueSummaryRow;
import com.cinezo.security.AuthUserPrincipal;

class DashboardServiceTest {

    private static final LocalDate START_DATE = LocalDate.of(2026, 12, 1);
    private static final LocalDate END_DATE = LocalDate.of(2026, 12, 15);

    private final DashboardRepository repository = mock(DashboardRepository.class);
    private final DashboardService service = new DashboardService(repository);

    private static Authentication auth(String email, String role, Integer cinemaId) {
        AuthUserPrincipal principal = new AuthUserPrincipal(email, role, cinemaId);
        List<GrantedAuthority> authorities = List.of(
            new SimpleGrantedAuthority(role),
            new SimpleGrantedAuthority("ROLE_" + role)
        );
        return new UsernamePasswordAuthenticationToken(principal, null, authorities);
    }

    private void stubEmptyRevenueReport() {
        when(repository.findRevenueSummary(any(), any(), any(), any()))
            .thenReturn(new RevenueSummaryRow(BigDecimal.ZERO, 0, 0, 0, 0));
        when(repository.findDailyRevenue(any(), any(), any(), any())).thenReturn(List.of());
        when(repository.findMovieRevenueRanking(any(), any(), any(), any())).thenReturn(List.of());
        when(repository.findCinemaRevenueRanking(any(), any(), any(), any())).thenReturn(List.of());
    }

    @Test
    void getRevenueReport_adminWithoutCinemaId_passesNullCinemaId() {
        stubEmptyRevenueReport();

        RevenueReportResponseDTO response = service.getRevenueReport(
            auth("admin@cinezo.test", "ADMIN", null), START_DATE, END_DATE, null, null
        );

        assertNull(response.getFilter().getCinemaId());
        verify(repository).findRevenueSummary(eq(START_DATE), eq(END_DATE), isNull(), isNull());
        verify(repository).findDailyRevenue(eq(START_DATE), eq(END_DATE), isNull(), isNull());
        verify(repository).findMovieRevenueRanking(eq(START_DATE), eq(END_DATE), isNull(), isNull());
        verify(repository).findCinemaRevenueRanking(eq(START_DATE), eq(END_DATE), isNull(), isNull());
    }

    @Test
    void getRevenueReport_adminWithCinemaId5_passesCinemaId5() {
        stubEmptyRevenueReport();

        RevenueReportResponseDTO response = service.getRevenueReport(
            auth("admin@cinezo.test", "ADMIN", null), START_DATE, END_DATE, 5, null
        );

        assertEquals(5, response.getFilter().getCinemaId());
        verify(repository).findRevenueSummary(eq(START_DATE), eq(END_DATE), eq(5), isNull());
        verify(repository).findDailyRevenue(eq(START_DATE), eq(END_DATE), eq(5), isNull());
        verify(repository).findMovieRevenueRanking(eq(START_DATE), eq(END_DATE), eq(5), isNull());
        verify(repository).findCinemaRevenueRanking(eq(START_DATE), eq(END_DATE), eq(5), isNull());
    }

    @Test
    void getRevenueReport_managerBranch1WithoutCinemaId_passesCinemaId1() {
        stubEmptyRevenueReport();

        RevenueReportResponseDTO response = service.getRevenueReport(
            auth("manager1@cinezo.test", "MANAGER", 1), START_DATE, END_DATE, null, null
        );

        assertEquals(1, response.getFilter().getCinemaId());
        verify(repository).findRevenueSummary(eq(START_DATE), eq(END_DATE), eq(1), isNull());
        verify(repository).findDailyRevenue(eq(START_DATE), eq(END_DATE), eq(1), isNull());
        verify(repository).findMovieRevenueRanking(eq(START_DATE), eq(END_DATE), eq(1), isNull());
        verify(repository).findCinemaRevenueRanking(eq(START_DATE), eq(END_DATE), eq(1), isNull());
        verify(repository, never()).findCinemaIdByEmail(any());
    }

    @Test
    void getRevenueReport_managerBranch1WithCinemaId1_passesCinemaId1() {
        stubEmptyRevenueReport();

        RevenueReportResponseDTO response = service.getRevenueReport(
            auth("manager1@cinezo.test", "MANAGER", 1), START_DATE, END_DATE, 1, null
        );

        assertEquals(1, response.getFilter().getCinemaId());
        verify(repository).findRevenueSummary(eq(START_DATE), eq(END_DATE), eq(1), isNull());
        verify(repository).findDailyRevenue(eq(START_DATE), eq(END_DATE), eq(1), isNull());
        verify(repository).findMovieRevenueRanking(eq(START_DATE), eq(END_DATE), eq(1), isNull());
        verify(repository).findCinemaRevenueRanking(eq(START_DATE), eq(END_DATE), eq(1), isNull());
        verify(repository, never()).findCinemaIdByEmail(any());
    }

    @Test
    void getRevenueReport_managerBranch1WithCinemaId5_throwsAccessDeniedAndSkipsRepository() {
        AccessDeniedException ex = assertThrows(
            AccessDeniedException.class,
            () -> service.getRevenueReport(
                auth("manager1@cinezo.test", "MANAGER", 1), START_DATE, END_DATE, 5, null
            )
        );

        assertEquals("Bạn chỉ được xem số liệu chi nhánh của mình", ex.getMessage());
        verifyNoInteractions(repository);
    }

    @Test
    void getRevenueReport_managerWithoutAssignedCinema_throwsAccessDenied() {
        AccessDeniedException exWithoutParam = assertThrows(
            AccessDeniedException.class,
            () -> service.getRevenueReport(
                auth("manager@cinezo.test", "MANAGER", null), START_DATE, END_DATE, null, null
            )
        );
        AccessDeniedException exWithParam = assertThrows(
            AccessDeniedException.class,
            () -> service.getRevenueReport(
                auth("manager@cinezo.test", "MANAGER", null), START_DATE, END_DATE, 1, null
            )
        );

        assertEquals("Quản lý chưa được gán rạp", exWithoutParam.getMessage());
        assertEquals("Quản lý chưa được gán rạp", exWithParam.getMessage());
        verifyNoInteractions(repository);
    }

    @ParameterizedTest
    @ValueSource(strings = {"STAFF", "CLIENT"})
    void getRevenueReport_staffOrClient_throwsAccessDenied(String role) {
        assertThrows(
            AccessDeniedException.class,
            () -> service.getRevenueReport(
                auth("user@cinezo.test", role, 1), START_DATE, END_DATE, 1, null
            )
        );

        verifyNoInteractions(repository);
    }

    @Test
    void getRevenueReport_nullOrNonAuthUserPrincipal_throwsAccessDenied() {
        Authentication stringPrincipal = new UsernamePasswordAuthenticationToken(
            "manager1@cinezo.test", null, List.of(new SimpleGrantedAuthority("MANAGER"))
        );

        assertThrows(
            AccessDeniedException.class,
            () -> service.getRevenueReport(null, START_DATE, END_DATE, 1, null)
        );
        assertThrows(
            AccessDeniedException.class,
            () -> service.getRevenueReport(stringPrincipal, START_DATE, END_DATE, 1, null)
        );
        verifyNoInteractions(repository);
    }

    @Test
    void getReportMovieOptions_adminWithoutCinemaId_passesNullCinemaId() {
        when(repository.findReportMovieOptions(isNull()))
            .thenReturn(List.of(new MovieOptionRow(10, "Phim A", "/a.jpg")));

        List<ReportMovieOptionDTO> result = service.getReportMovieOptions(
            auth("admin@cinezo.test", "ADMIN", null), null
        );

        assertEquals(1, result.size());
        verify(repository).findReportMovieOptions(isNull());
    }

    @Test
    void getReportMovieOptions_adminWithCinemaId5_passesCinemaId5() {
        when(repository.findReportMovieOptions(eq(5)))
            .thenReturn(List.of(new MovieOptionRow(10, "Phim A", "/a.jpg")));

        List<ReportMovieOptionDTO> result = service.getReportMovieOptions(
            auth("admin@cinezo.test", "ADMIN", null), 5
        );

        assertEquals(1, result.size());
        verify(repository).findReportMovieOptions(eq(5));
    }

    @Test
    void getReportMovieOptions_managerBranch1WithoutCinemaId_passesCinemaId1() {
        when(repository.findReportMovieOptions(eq(1)))
            .thenReturn(List.of(new MovieOptionRow(10, "Phim A", "/a.jpg")));

        List<ReportMovieOptionDTO> result = service.getReportMovieOptions(
            auth("manager1@cinezo.test", "MANAGER", 1), null
        );

        assertEquals(1, result.size());
        verify(repository).findReportMovieOptions(eq(1));
        verify(repository, never()).findCinemaIdByEmail(any());
    }

    @Test
    void getReportMovieOptions_managerBranch1WithCinemaId1_passesCinemaId1() {
        when(repository.findReportMovieOptions(eq(1)))
            .thenReturn(List.of(new MovieOptionRow(10, "Phim A", "/a.jpg")));

        List<ReportMovieOptionDTO> result = service.getReportMovieOptions(
            auth("manager1@cinezo.test", "MANAGER", 1), 1
        );

        assertEquals(1, result.size());
        verify(repository).findReportMovieOptions(eq(1));
        verify(repository, never()).findCinemaIdByEmail(any());
    }

    @Test
    void getReportMovieOptions_managerBranch1WithCinemaId5_throwsAccessDeniedAndSkipsRepository() {
        AccessDeniedException ex = assertThrows(
            AccessDeniedException.class,
            () -> service.getReportMovieOptions(auth("manager1@cinezo.test", "MANAGER", 1), 5)
        );

        assertEquals("Bạn chỉ được xem số liệu chi nhánh của mình", ex.getMessage());
        verifyNoInteractions(repository);
    }

    @Test
    void getReportMovieOptions_managerWithoutAssignedCinema_throwsAccessDenied() {
        for (Integer requestedCinemaId : new Integer[] {null, 1}) {
            AccessDeniedException ex = assertThrows(
                AccessDeniedException.class,
                () -> service.getReportMovieOptions(
                    auth("manager@cinezo.test", "MANAGER", null), requestedCinemaId
                )
            );
            assertEquals("Quản lý chưa được gán rạp", ex.getMessage());
        }
        verifyNoInteractions(repository);
    }

    @ParameterizedTest
    @ValueSource(strings = {"STAFF", "CLIENT"})
    void getReportMovieOptions_staffOrClient_throwsAccessDenied(String role) {
        assertThrows(
            AccessDeniedException.class,
            () -> service.getReportMovieOptions(auth("user@cinezo.test", role, 1), 1)
        );

        verifyNoInteractions(repository);
    }

    @Test
    void getReportMovieOptions_nullOrNonAuthUserPrincipal_throwsAccessDenied() {
        Authentication stringPrincipal = new UsernamePasswordAuthenticationToken(
            "manager1@cinezo.test", null, List.of(new SimpleGrantedAuthority("MANAGER"))
        );

        assertThrows(AccessDeniedException.class, () -> service.getReportMovieOptions(null, 1));
        assertThrows(AccessDeniedException.class, () -> service.getReportMovieOptions(stringPrincipal, 1));
        verifyNoInteractions(repository);
    }

    @Test
    void occupancyTopTenDoesNotLimitTotalsAndUsesWeightedRatio() {
        var rows = new java.util.ArrayList<DashboardRepository.OccupancyRow>();
        for (int i = 1; i <= 12; i++) {
            rows.add(new DashboardRepository.OccupancyRow(i, "Movie " + i, 1, i == 12 ? 1000 : 100, i));
        }
        when(repository.findOccupancy(START_DATE, END_DATE, null)).thenReturn(rows);
        var report = service.getOccupancyReport(auth("admin@test", "ADMIN", null), START_DATE, END_DATE, null);
        assertEquals(12, report.totalShowtimes());
        assertEquals(2100, report.totalCapacity());
        assertEquals(78, report.soldSeats());
        assertEquals(new BigDecimal("3.71"), report.occupancyPercent());
        assertEquals(10, report.topMovies().size());
        assertEquals(11, report.topMovies().get(0).movieId());
        assertEquals(2, report.topMovies().get(9).movieId());
    }
}
