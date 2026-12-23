package com.cinezo.security.ratelimit;

import java.time.Clock;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Fixed windows from the first request; atomic across all quotas on a request. */
public final class BoundedRateLimiter {
    public record Quota(String key, RateLimitProperties.Rule rule) {}

    private static final class Counter {
        private final long expiresAt;
        private int count;

        private Counter(long expiresAt) {
            this.expiresAt = expiresAt;
        }
    }

    private final Map<String, Counter> counters = new HashMap<>();
    private final int maxKeys;
    private final Clock clock;
    private long nextSweep;

    public BoundedRateLimiter(int maxKeys, Clock clock) {
        if (maxKeys < 1) throw new IllegalArgumentException("maxKeys must be positive");
        this.maxKeys = maxKeys;
        this.clock = clock;
    }

    /** Returns seconds until retry, or zero on success. Never evicts a live quota. */
    public synchronized long consume(List<Quota> quotas) {
        long now = clock.millis();
        if (now >= nextSweep || counters.size() + quotas.size() > maxKeys) {
            counters.entrySet().removeIf(entry -> entry.getValue().expiresAt <= now);
            nextSweep = now + 60000;
        }
        long retry = 0;
        int missing = 0;
        for (Quota quota : quotas) {
            if (quota.rule().getLimit() < 1 || quota.rule().getWindow().toMillis() < 1) {
                throw new IllegalArgumentException("Invalid rate limit rule");
            }
            Counter counter = counters.get(quota.key());
            if (counter == null || counter.expiresAt <= now) {
                missing++;
            } else if (counter.count >= quota.rule().getLimit()) {
                retry = Math.max(retry, counter.expiresAt - now);
            }
        }
        if (counters.size() + missing > maxKeys) {
            retry =
                    Math.max(
                            retry,
                            counters.values().stream()
                                    .mapToLong(c -> c.expiresAt - now)
                                    .min()
                                    .orElse(1000));
        }
        if (retry > 0) return Math.max(1, (retry + 999) / 1000);
        for (Quota quota : quotas) {
            Counter counter = counters.get(quota.key());
            if (counter == null || counter.expiresAt <= now) {
                counter = new Counter(now + quota.rule().getWindow().toMillis());
                counters.put(quota.key(), counter);
            }
            counter.count++;
        }
        return 0;
    }

    public synchronized int keyCount() {
        return counters.size();
    }
}
