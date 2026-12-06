package com.banking.backend.workspace;

import com.banking.backend.auth.AuthenticatedActor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import com.banking.backend.workspace.SearchService.SearchHit;

@RestController
@RequestMapping("/api/v1/search")
public class SearchController {

    private final SearchService service;

    public SearchController(SearchService service) {
        this.service = service;
    }

    @GetMapping
    public List<SearchHit> search(
            @AuthenticationPrincipal AuthenticatedActor actor,
            @RequestParam(defaultValue = "") String q
    ) {
        return service.search(actor, q);
    }
}
