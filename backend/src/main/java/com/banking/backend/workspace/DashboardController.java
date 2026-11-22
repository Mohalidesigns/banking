package com.banking.backend.workspace;

import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.institution.InstitutionEntity;
import com.banking.backend.institution.InstitutionRepository;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/dashboard")
public class DashboardController {

    private final InstitutionRepository institutionRepository;
    private final WorkQueueRepository workQueueRepository;
    private final NotificationRepository notificationRepository;

    public DashboardController(
            InstitutionRepository institutionRepository,
            WorkQueueRepository workQueueRepository,
            NotificationRepository notificationRepository
    ) {
        this.institutionRepository = institutionRepository;
        this.workQueueRepository = workQueueRepository;
        this.notificationRepository = notificationRepository;
    }

    @GetMapping("/summary")
    public Map<String, Object> summary(@AuthenticationPrincipal AuthenticatedActor actor) {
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
                "unreadNotifications", notificationRepository.countByReadFalse(),
                "riskDistribution", riskDistribution,
                "portfolioByCategory", byCategory
        );
    }
}
