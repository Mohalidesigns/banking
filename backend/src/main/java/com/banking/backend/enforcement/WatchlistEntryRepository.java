package com.banking.backend.enforcement;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface WatchlistEntryRepository extends JpaRepository<WatchlistEntryEntity, UUID> {
    List<WatchlistEntryEntity> findAllByActiveTrueOrderByReviewDateAsc();
    long countByActiveTrue();
}
