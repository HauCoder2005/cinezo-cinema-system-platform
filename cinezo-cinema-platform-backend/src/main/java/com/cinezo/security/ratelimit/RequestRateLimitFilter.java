package com.cinezo.security.ratelimit;

import com.cinezo.security.AuthUserPrincipal;
import com.cinezo.security.ratelimit.BoundedRateLimiter.Quota;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.net.InetAddress;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Set;

public class RequestRateLimitFilter extends OncePerRequestFilter {
    private static final Set<String> CALLBACKS =
            Set.of(
                    "/api/payment/ipn",
                    "/api/payment/momo/ipn",
                    "/api/payment/vnpay/return",
                    "/api/payment/momo/return");
    private final BoundedRateLimiter limiter;
    private final RateLimitProperties properties;
    private final boolean trustForwarded;

    public RequestRateLimitFilter(
            BoundedRateLimiter limiter, RateLimitProperties properties, boolean prod) {
        this.limiter = limiter;
        this.properties = properties;
        this.trustForwarded = prod;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !properties.isEnabled()
                || "OPTIONS".equals(request.getMethod())
                || !request.getRequestURI().startsWith("/api/")
                || CALLBACKS.contains(request.getRequestURI());
    }

    /** The ingress must append its observed client IP; only its right-most value is trusted. */
    public String clientIp(HttpServletRequest request) {
        var headers = Collections.list(request.getHeaders("X-Forwarded-For"));
        if (headers.isEmpty()) return null; // Internal Docker/SSR calls: still apply user quotas.
        if (!trustForwarded) return request.getRemoteAddr();
        String lastHeader = headers.getLast();
        String value = lastHeader.substring(lastHeader.lastIndexOf(',') + 1).strip();
        try {
            // Literal addresses only: never resolve a user-supplied hostname.
            if (!value.matches("[0-9a-fA-F:.]+")) return request.getRemoteAddr();
            if (!value.contains(":")) {
                String[] octets = value.split("\\.", -1);
                if (octets.length != 4) return request.getRemoteAddr();
                for (String octet : octets) {
                    if (!octet.matches("[0-9]{1,3}") || Integer.parseInt(octet) > 255)
                        return request.getRemoteAddr();
                }
            }
            return InetAddress.getByName(value).getHostAddress();
        } catch (Exception ex) {
            return request.getRemoteAddr();
        }
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = request.getRequestURI();
        List<Quota> quotas = new ArrayList<>();
        String ip = clientIp(request);
        if (ip != null) {
            var rule = properties.getApi();
            String group = "api";
            if (path.equals("/api/auth/login")) {
                rule = properties.getLogin();
                group = "login";
            } else if (path.equals("/api/auth/refresh")) {
                rule = properties.getRefresh();
                group = "refresh";
            } else if (path.startsWith("/api/auth/register")
                    || path.startsWith("/api/auth/forgot")) {
                rule = properties.getRegistration();
                group = "registration";
            } else if (path.startsWith("/api/assistant/")) {
                rule = properties.getAssistantIp();
                group = "assistant";
            }
            quotas.add(new Quota("ip:" + ip + ":" + group, rule));
        }
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null
                && auth.isAuthenticated()
                && auth.getPrincipal() instanceof AuthUserPrincipal user) {
            if (path.startsWith("/api/assistant/")) {
                quotas.add(
                        new Quota(
                                "user:" + user.email() + ":assistant-minute",
                                properties.getAssistantUser()));
                quotas.add(
                        new Quota(
                                "user:" + user.email() + ":assistant-day",
                                properties.getAssistantDaily()));
            } else if (path.equals("/api/admin/marketing/drafts")) {
                quotas.add(
                        new Quota(
                                "user:" + user.email() + ":marketing-hour",
                                properties.getMarketingUser()));
            }
        }
        long retry = limiter.consume(quotas);
        if (retry > 0) {
            response.setStatus(429);
            response.setContentType("application/json");
            response.setCharacterEncoding("UTF-8");
            response.setHeader("Retry-After", Long.toString(retry));
            response.getWriter()
                    .write(
                            "{\"code\":\"RATE_LIMITED\",\"statusCode\":429,\"message\":\"Quá nhiều"
                                    + " yêu cầu. Vui lòng thử lại sau.\"}");
            return;
        }
        chain.doFilter(request, response);
    }
}
