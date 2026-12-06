package com.banking.backend.workspace;

import org.springframework.data.domain.Pageable;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface WorkQueueRepository extends JpaRepository<WorkQueueEntity, UUID> {
    List<WorkQueueEntity> findAllByOrderByDueDateAsc();
    long countByStatusNot(String status);

    @Query("select w from WorkQueueEntity w where lower(w.title) like :pattern escape '\\'"
            + " or lower(w.referenceCode) like :pattern escape '\\' order by w.dueDate")
    List<WorkQueueEntity> searchByText(@Param("pattern") String pattern, Pageable pageable);
}
