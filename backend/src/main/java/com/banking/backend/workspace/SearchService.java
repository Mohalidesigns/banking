package com.banking.backend.workspace;

import org.springframework.data.domain.PageRequest;
import com.banking.backend.auth.AuthenticatedActor;
import com.banking.backend.institution.InstitutionRepository;

import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SearchService {

    private final InstitutionRepository institutionRepository;
    private final WorkQueueRepository workQueueRepository;

    public SearchService(InstitutionRepository institutionRepository, WorkQueueRepository workQueueRepository) {
        this.institutionRepository = institutionRepository;
        this.workQueueRepository = workQueueRepository;
    }

    public record SearchHit(String group, String id, String title, String subtitle, String route) {}

    @Transactional(readOnly = true)
    public List<SearchHit> search(
            AuthenticatedActor actor,
            String q
    ) {
        actor.requireRegulator("search");
        String term = q.trim().toLowerCase();
        if (term.length() < 2) return List.of();
        String pattern = "%" + term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";

        List<SearchHit> instHits = institutionRepository.searchByText(pattern, PageRequest.of(0, 10)).stream()
                .map(i -> new SearchHit(
                        "Institutions",
                        i.getId().toString(),
                        i.getTradingName(),
                        i.getCode() + " · " + i.getCategory(),
                        "/app/institutions/" + i.getId()
                ))
                .toList();

        List<SearchHit> workHits = workQueueRepository.searchByText(pattern, PageRequest.of(0, 5)).stream()
                .map(w -> new SearchHit(
                        "Work Queue",
                        w.getId().toString(),
                        w.getTitle(),
                        w.getReferenceCode() + " · " + w.getStatus(),
                        w.getTargetRoute() != null ? w.getTargetRoute() : "/app/my-work"
                ))
                .toList();

        return java.util.stream.Stream.concat(instHits.stream(), workHits.stream()).toList();
    }
}
