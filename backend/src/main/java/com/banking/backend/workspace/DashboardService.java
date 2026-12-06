package com.banking.backend.workspace;

import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.institution.InstitutionEntity;
import com.banking.backend.institution.InstitutionRepository;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DashboardService {

    private final InstitutionRepository institutionRepository;
    private final WorkQueueRepository workQueueRepository;

    private final NotificationService notificationService;

    public DashboardService(
            InstitutionRepository institutionRepository,
            WorkQueueRepository workQueueRepository,
            NotificationService notificationService
    ) {
        this.institutionRepository = institutionRepository;
        this.workQueueRepository = workQueueRepository;
        this.notificationService = notificationService;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> summary(AuthenticatedActor actor) {
        actor.requireRegulator("view-dashboard");
        List<InstitutionEntity> all = institutionRepository.findAll();

        long highOrCritical = all.stream()
                .filter(i -> "High".equals(i.getRiskRating()) || "Critical".equals(i.getRiskRating()))
                .count();
        long watchlist = all.stream().filter(InstitutionEntity::isOnWatchlist).count();
        int openFindings = all.stream().mapToInt(InstitutionEntity::getOpenFindingsCount).sum();

        Map<String, Long> riskDistribution = new LinkedHashMap<>();
        for (String r : List.of("Critical", "High", "Medium", "Low")) {
            riskDistribution.put(r, all.stream().filter(i -> r.equals(i.getRiskRating())).count());
        }

        Map<String, Long> byCategory = new LinkedHashMap<>();
        for (InstitutionEntity i : all) {
            byCategory.merge(i.getCategory(), 1L, Long::sum);
        }

        return Map.of(
                "totalInstitutions", all.size(),
                "highOrCriticalRisk", highOrCritical,
                "watchlistCount", watchlist,
                "openFindings", openFindings,
                "pendingWorkItems", workQueueRepository.countByStatusNot("Completed"),
                "unreadNotifications", notificationService.countUnread(actor),
                "riskDistribution", riskDistribution,
                "portfolioByCategory", byCategory
        );
    }
}
