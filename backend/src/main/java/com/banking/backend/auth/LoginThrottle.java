package com.banking.backend.auth;

import com.banking.backend.common.exception.TooManyRequestsException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory sliding-window limiter for failed authentication attempts (login, portal login, TOTP).
 * Only failures are counted, so normal sign-ins are never throttled. Per-instance; a shared store
 * (Redis/bucket4j) is needed once the backend runs on more than one node.
 */
@Component
public class LoginThrottle {

    private final int maxFailures;
    private final Duration window;
    private final Clock clock;
    private final Map<String, Deque<Long>> failures = new ConcurrentHashMap<>();

    @Autowired
    public LoginThrottle(
            @Value("${app.security.throttle.max-failures:20}") int maxFailures,
            @Value("${app.security.throttle.window-seconds:300}") long windowSeconds
    ) {
        this(maxFailures, Duration.ofSeconds(windowSeconds), Clock.systemUTC());
    }

    LoginThrottle(int maxFailures, Duration window, Clock clock) {
        this.maxFailures = maxFailures;
        this.window = window;
        this.clock = clock;
    }

    /** 429 when {@code key} already has too many recent failures. */
    public void check(String key) {
        Deque<Long> q = failures.get(key);
        if (q == null) {
            return;
        }
        synchronized (q) {
            prune(q);
            if (q.size() >= maxFailures) {
                throw new TooManyRequestsException("Too many failed attempts; try again later");
            }
        }
    }

    public void recordFailure(String key) {
        Deque<Long> q = failures.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (q) {
            prune(q);
            q.addLast(clock.millis());
        }
    }

    public void reset(String key) {
        failures.remove(key);
    }

    private void prune(Deque<Long> q) {
        long cutoff = clock.millis() - window.toMillis();
        while (!q.isEmpty() && q.peekFirst() < cutoff) {
            q.removeFirst();
        }
    }
}
