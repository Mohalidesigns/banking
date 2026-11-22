package com.banking.backend.workspace;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface WorkQueueRepository extends JpaRepository<WorkQueueEntity, UUID> {
    List<WorkQueueEntity> findAllByOrderByDueDateAsc();
    long countByStatusNot(String status);
}
