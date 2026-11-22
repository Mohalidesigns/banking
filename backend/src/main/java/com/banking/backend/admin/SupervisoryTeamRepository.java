package com.banking.backend.admin;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SupervisoryTeamRepository extends JpaRepository<SupervisoryTeamEntity, UUID> {
    List<SupervisoryTeamEntity> findAllByOrderByNameAsc();
}
