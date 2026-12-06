package com.banking.backend.institution;

import java.util.List;
import java.util.Collection;
import org.springframework.data.domain.Pageable;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.UUID;

public interface InstitutionRepository extends JpaRepository<InstitutionEntity, UUID>, JpaSpecificationExecutor<InstitutionEntity> {
    boolean existsByCodeIgnoreCase(String code);

    @Query("select i from InstitutionEntity i where lower(i.tradingName) like :pattern escape '\\'"
            + " or lower(i.legalName) like :pattern escape '\\' or lower(i.code) like :pattern escape '\\'"
            + " order by i.tradingName")
    List<InstitutionEntity> searchByText(@Param("pattern") String pattern, Pageable pageable);

    List<InstitutionEntity> findAllByOrderByCodeAsc();

    long countByOnWatchlistTrue();

    long countByRiskRatingIn(Collection<String> ratings);

    @Query("select coalesce(sum(i.openFindingsCount), 0) from InstitutionEntity i")
    long sumOpenFindings();

    @Query("select i.riskRating, count(i) from InstitutionEntity i group by i.riskRating")
    List<Object[]> countByRiskRating();

    @Query("select i.category, count(i) from InstitutionEntity i group by i.category order by i.category")
    List<Object[]> countByCategory();
}
