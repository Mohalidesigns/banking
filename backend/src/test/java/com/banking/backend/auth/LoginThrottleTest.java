package com.banking.backend.auth;

import com.banking.backend.common.exception.TooManyRequestsException;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class LoginThrottleTest {

    @Test
    void blocksAfterMaxFailuresWithinWindowAndRecoversAfterIt() {
        MutableClock clock = new MutableClock();
        LoginThrottle throttle = new LoginThrottle(3, Duration.ofMinutes(5), clock);
        for (int i = 0; i < 3; i++) {
            throttle.check("ip:1.2.3.4");
            throttle.recordFailure("ip:1.2.3.4");
        }
        assertThatThrownBy(() -> throttle.check("ip:1.2.3.4")).isInstanceOf(TooManyRequestsException.class);
        assertThatCode(() -> throttle.check("ip:5.6.7.8")).doesNotThrowAnyException();
        clock.now = clock.now.plus(Duration.ofMinutes(6));
        assertThatCode(() -> throttle.check("ip:1.2.3.4")).doesNotThrowAnyException();
    }

    private static final class MutableClock extends Clock {
        Instant now = Instant.parse("2026-01-01T00:00:00Z");

        @Override public ZoneOffset getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(java.time.ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    }
}
