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
        long total = institutionRepository.count();
        long highOrCritical = institutionRepository.countByRiskRatingIn(List.of("High", "Critical"));
        long watchlist = institutionRepository.countByOnWatchlistTrue();
        long openFindings = institutionRepository.sumOpenFindings();

        Map<String, Long> riskDistribution = new LinkedHashMap<>();
        for (String r : List.of("Critical", "High", "Medium", "Low")) {
            riskDistribution.put(r, 0L);
        }
        for (Object[] row : institutionRepository.countByRiskRating()) {
            if (row[0] != null && riskDistribution.containsKey((String) row[0])) {
                riskDistribution.put((String) row[0], (Long) row[1]);
            }
        }

        Map<String, Long> byCategory = new LinkedHashMap<>();
        for (Object[] row : institutionRepository.countByCategory()) {
            byCategory.put((String) row[0], (Long) row[1]);
        }

        return Map.of(
                "totalInstitutions", total,
                "highOrCriticalRisk", highOrCritical,
                "watchlistCount", watchlist,
                "openFindings", (int) openFindings,
                "pendingWorkItems", workQueueRepository.countByStatusNot("Completed"),
                "unreadNotifications", notificationService.countUnread(actor),
                "riskDistribution", riskDistribution,
                "portfolioByCategory", byCategory
        );
    }
}
