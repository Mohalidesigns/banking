package com.banking.backend.common.api;

import com.banking.backend.common.exception.BadRequestException;

import java.util.List;
import java.util.function.Function;

/**
 * List-endpoint paging. Callers that send neither {@code page} nor {@code size} keep the
 * plain JSON array the frontend and tests already consume; sending either returns the
 * {@link PaginatedResponse} envelope ({@code page} is 1-based, default 1; {@code size} defaults to 20, max 200).
 */
public final class Paging {

    public static final int DEFAULT_SIZE = 20;
    public static final int MAX_SIZE = 200;

    private Paging() {
    }

    public static boolean requested(Integer page, Integer size) {
        return page != null || size != null;
    }

    public static <E, D> Object respond(List<E> rows, Integer page, Integer size, Function<E, D> mapper) {
        if (!requested(page, size)) {
            return rows.stream().map(mapper).toList();
        }
        int p = page == null ? 1 : page;
        int s = size == null ? DEFAULT_SIZE : size;
        if (p < 1 || s < 1 || s > MAX_SIZE) {
            throw new BadRequestException("page must be >= 1 and size between 1 and " + MAX_SIZE);
        }
        int total = rows.size();
        int from = (int) Math.min((long) (p - 1) * s, total);
        int to = Math.min(from + s, total);
        List<D> items = rows.subList(from, to).stream().map(mapper).toList();
        return new PaginatedResponse<>(items, total, p, s, Math.max((total + s - 1) / s, 1));
    }
}
