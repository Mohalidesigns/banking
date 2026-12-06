package com.banking.backend.auth;

import org.junit.jupiter.params.ParameterizedTest;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.params.provider.CsvSource;

import static org.assertj.core.api.Assertions.assertThat;

/** RFC 6238 Appendix B SHA-1 vectors (secret "12345678901234567890"); we emit the low 6 of the 8 digits. */
class TotpServiceTest {

    /** RFC 6238 Appendix B publishes the SHA-1 key as the ASCII seed below; TotpService takes Base32. */
    private static final String RFC_SECRET_BASE32 = base32("12345678901234567890".getBytes(StandardCharsets.US_ASCII));

    private final TotpService totp = new TotpService();

    @ParameterizedTest
    @CsvSource({
            "59, 94287082",
            "1111111109, 07081804",
            "1111111111, 14050471",
            "1234567890, 89005924",
            "2000000000, 69279037",
            "20000000000, 65353130"
    })
    void matchesRfc6238Sha1Vectors(long unixTime, String eightDigits) {
        assertThat(totp.generateCode(RFC_SECRET_BASE32, unixTime / 30)).isEqualTo(eightDigits.substring(2));
    }

    private static String base32(byte[] data) {
        String alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
        StringBuilder out = new StringBuilder();
        int buffer = 0;
        int bits = 0;
        for (byte b : data) {
            buffer = (buffer << 8) | (b & 0xFF);
            bits += 8;
            while (bits >= 5) {
                out.append(alphabet.charAt((buffer >> (bits - 5)) & 0x1F));
                bits -= 5;
            }
        }
        return out.toString();
    }
}
