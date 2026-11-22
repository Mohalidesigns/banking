package com.banking.backend.common.api;

import org.springframework.data.domain.Page;

import java.util.List;

/**
 * Matches frontend `Paginated<T>` contract (`items`, `total`, `page`, `pageSize`, `totalPages`).
 */
public record PaginatedResponse<T>(
        List<T> items,
        long total,
        int page,
        int pageSize,
        int totalPages
) {
    public static <T> PaginatedResponse<T> from(Page<T> springPage) {
        return new PaginatedResponse<>(
                springPage.getContent(),
                springPage.getTotalElements(),
                springPage.getNumber() + 1,
                springPage.getSize(),
                Math.max(springPage.getTotalPages(), 1)
        );
    }
}
