package com.cinezo.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("app.auth.cookie")
public class AuthCookieProperties {
    private String accessName = "access_token";
    private String refreshName = "refresh_token";
    private String accessPath = "/";
    private String refreshPath = "/api/auth";
    private boolean secure;
    private String sameSite = "Lax";
    private String domain = "";

    public String getAccessName() { return accessName; }
    public void setAccessName(String accessName) { this.accessName = accessName; }
    public String getRefreshName() { return refreshName; }
    public void setRefreshName(String refreshName) { this.refreshName = refreshName; }
    public String getAccessPath() { return accessPath; }
    public void setAccessPath(String accessPath) { this.accessPath = accessPath; }
    public String getRefreshPath() { return refreshPath; }
    public void setRefreshPath(String refreshPath) { this.refreshPath = refreshPath; }
    public boolean isSecure() { return secure; }
    public void setSecure(boolean secure) { this.secure = secure; }
    public String getSameSite() { return sameSite; }
    public void setSameSite(String sameSite) { this.sameSite = sameSite; }
    public String getDomain() { return domain; }
    public void setDomain(String domain) { this.domain = domain; }
}
