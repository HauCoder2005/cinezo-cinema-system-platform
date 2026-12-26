package com.cinezo.security.ratelimit;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

@ConfigurationProperties("app.rate-limit")
public class RateLimitProperties {
    private boolean enabled = true;
    private int maxKeys = 20000;
    private Rule login = new Rule(10, Duration.ofMinutes(1));
    private Rule registration = new Rule(5, Duration.ofMinutes(10));
    private Rule refresh = new Rule(30, Duration.ofMinutes(1));
    private Rule api = new Rule(120, Duration.ofMinutes(1));
    private Rule assistantIp = new Rule(20, Duration.ofMinutes(1));
    private Rule assistantUser = new Rule(6, Duration.ofMinutes(1));
    private Rule assistantDaily = new Rule(60, Duration.ofDays(1));
    private Rule marketingUser = new Rule(10, Duration.ofHours(1));

    public static class Rule {
        private int limit;
        private Duration window;

        public Rule() {}

        public Rule(int limit, Duration window) {
            this.limit = limit;
            this.window = window;
        }

        public int getLimit() {
            return limit;
        }

        public void setLimit(int limit) {
            this.limit = limit;
        }

        public Duration getWindow() {
            return window;
        }

        public void setWindow(Duration window) {
            this.window = window;
        }
    }

    public boolean isEnabled() {
        return enabled;
    }

    public void setEnabled(boolean enabled) {
        this.enabled = enabled;
    }

    public int getMaxKeys() {
        return maxKeys;
    }

    public void setMaxKeys(int maxKeys) {
        this.maxKeys = maxKeys;
    }

    public Rule getLogin() {
        return login;
    }

    public void setLogin(Rule rule) {
        login = rule;
    }

    public Rule getRegistration() {
        return registration;
    }

    public void setRegistration(Rule rule) {
        registration = rule;
    }

    public Rule getRefresh() {
        return refresh;
    }

    public void setRefresh(Rule rule) {
        refresh = rule;
    }

    public Rule getApi() {
        return api;
    }

    public void setApi(Rule rule) {
        api = rule;
    }

    public Rule getAssistantIp() {
        return assistantIp;
    }

    public void setAssistantIp(Rule rule) {
        assistantIp = rule;
    }

    public Rule getAssistantUser() {
        return assistantUser;
    }

    public void setAssistantUser(Rule rule) {
        assistantUser = rule;
    }

    public Rule getAssistantDaily() {
        return assistantDaily;
    }

    public void setAssistantDaily(Rule rule) {
        assistantDaily = rule;
    }

    public Rule getMarketingUser() {
        return marketingUser;
    }

    public void setMarketingUser(Rule rule) {
        marketingUser = rule;
    }
}
