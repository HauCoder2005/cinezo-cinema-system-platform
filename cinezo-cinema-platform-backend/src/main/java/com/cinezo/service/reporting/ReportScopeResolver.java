package com.cinezo.service.reporting;

import com.cinezo.security.AuthUserPrincipal;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;

public final class ReportScopeResolver {
    private ReportScopeResolver() {}

    public static UserScope resolveScope(Authentication authentication, Integer requestedCinemaId) {
        if (authentication == null
                || !(authentication.getPrincipal() instanceof AuthUserPrincipal principal)) {
            throw new AccessDeniedException("Không có quyền truy cập báo cáo doanh thu");
        }

        String role = principal.role();

        if ("ADMIN".equals(role)) {
            return new UserScope("ADMIN", requestedCinemaId);
        }

        if ("MANAGER".equals(role)) {
            Integer assignedCinemaId = principal.cinemaId();
            if (assignedCinemaId == null) {
                throw new AccessDeniedException("Quản lý chưa được gán rạp");
            }
            if (requestedCinemaId != null && !assignedCinemaId.equals(requestedCinemaId)) {
                throw new AccessDeniedException("Bạn chỉ được xem số liệu chi nhánh của mình");
            }
            return new UserScope("MANAGER", assignedCinemaId);
        }

        throw new AccessDeniedException("Không có quyền truy cập báo cáo doanh thu");
    }

    public record UserScope(String role, Integer cinemaId) {}
}
