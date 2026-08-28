package com.wexa.graphexplorer.controller;

import com.wexa.graphexplorer.service.GraphService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Thin REST layer over GraphService. Every route is wrapped so a CognoDB
 * outage returns a clean 503 with a readable message instead of a raw
 * stack trace — mirrors the graceful-error-handling requirement in the
 * assignment brief.
 */
@RestController
@RequestMapping("/api")
public class GraphController {

    private final GraphService graphService;

    @Autowired
    public GraphController(GraphService graphService) {
        this.graphService = graphService;
    }

    private ResponseEntity<Map<String, Object>> dbUnreachable(Exception e) {
        System.err.println("[api] query failed: " + e.getMessage());
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of(
                "error", "The graph database is unreachable right now. Please check your CognoDB instance is running and try again."
        ));
    }

    @GetMapping("/health")
    public ResponseEntity<?> health() {
        try {
            graphService.verifyConnectivity();
            return ResponseEntity.ok(Map.of("status", "ok"));
        } catch (Exception e) {
            return dbUnreachable(e);
        }
    }

    @GetMapping("/graph")
    public ResponseEntity<?> getGraph(@RequestParam(defaultValue = "80") int limit) {
        try {
            return ResponseEntity.ok(graphService.getOverviewGraph(limit));
        } catch (Exception e) {
            return dbUnreachable(e);
        }
    }

    @GetMapping("/search")
    public ResponseEntity<?> search(@RequestParam(name = "q", defaultValue = "") String term) {
        try {
            if (term.isBlank()) return ResponseEntity.ok(Map.of("results", List.of()));
            return ResponseEntity.ok(Map.of("results", graphService.search(term)));
        } catch (Exception e) {
            return dbUnreachable(e);
        }
    }

    @GetMapping("/person/{name}")
    public ResponseEntity<?> getPerson(@PathVariable String name) {
        try {
            Map<String, Object> data = graphService.getPersonNeighborhood(name);
            if (data == null) return ResponseEntity.status(404).body(Map.of("error", "Person not found"));
            return ResponseEntity.ok(data);
        } catch (Exception e) {
            return dbUnreachable(e);
        }
    }

    @GetMapping("/company/{name}")
    public ResponseEntity<?> getCompany(@PathVariable String name) {
        try {
            Map<String, Object> data = graphService.getCompanyDetail(name);
            if (data == null) return ResponseEntity.status(404).body(Map.of("error", "Company not found"));
            return ResponseEntity.ok(data);
        } catch (Exception e) {
            return dbUnreachable(e);
        }
    }

    // MULTI-HOP TRAVERSAL endpoint
    @GetMapping("/path")
    public ResponseEntity<?> getPath(@RequestParam String from, @RequestParam String to) {
        try {
            if (from.isBlank() || to.isBlank()) {
                return ResponseEntity.badRequest().body(Map.of("error", "from and to query params are required"));
            }
            return ResponseEntity.ok(graphService.findShortestPath(from, to));
        } catch (Exception e) {
            return dbUnreachable(e);
        }
    }

    // AWKWARD-FOR-SQL endpoint
    @GetMapping("/co-investors")
    public ResponseEntity<?> getCoInvestors(@RequestParam String investor) {
        try {
            if (investor.isBlank()) {
                return ResponseEntity.badRequest().body(Map.of("error", "investor query param is required"));
            }
            return ResponseEntity.ok(Map.of("results", graphService.findPotentialCoInvestors(investor)));
        } catch (Exception e) {
            return dbUnreachable(e);
        }
    }

    @GetMapping("/indirect-exposure")
    public ResponseEntity<?> getIndirectExposure(@RequestParam String founder) {
        try {
            if (founder.isBlank()) {
                return ResponseEntity.badRequest().body(Map.of("error", "founder query param is required"));
            }
            return ResponseEntity.ok(Map.of("results", graphService.findIndirectExposure(founder)));
        } catch (Exception e) {
            return dbUnreachable(e);
        }
    }
}
