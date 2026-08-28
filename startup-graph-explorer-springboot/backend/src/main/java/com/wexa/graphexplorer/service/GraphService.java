package com.wexa.graphexplorer.service;

import com.wexa.graphexplorer.util.CypherQueries;
import org.neo4j.driver.Driver;
import org.neo4j.driver.Record;
import org.neo4j.driver.Result;
import org.neo4j.driver.Session;
import org.neo4j.driver.Value;
import org.neo4j.driver.types.Node;
import org.neo4j.driver.types.Path;
import org.neo4j.driver.types.Relationship;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.*;

/**
 * Talks to CognoDB through the Neo4j driver. Every public method here runs
 * exactly one parameterised Cypher statement from CypherQueries and turns
 * the driver's Record/Node/Relationship objects into plain Maps/Lists so the
 * controller layer can hand them straight to Jackson for JSON serialization.
 */
@Service
public class GraphService {

    private final Driver driver;

    @Autowired
    public GraphService(Driver driver) {
        this.driver = driver;
    }

    public void verifyConnectivity() {
        driver.verifyConnectivity();
    }

    // ---------------- node/relationship -> Map helpers ----------------

    private Map<String, Object> nodeToMap(Node node) {
        if (node == null) return null;
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", String.valueOf(node.id()));
        List<String> labels = new ArrayList<>();
        node.labels().forEach(labels::add);
        map.put("labels", labels);
        node.asMap().forEach(map::put);
        return map;
    }

    private Map<String, Object> relToMap(Relationship rel) {
        if (rel == null) return null;
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", String.valueOf(rel.id()));
        map.put("type", rel.type());
        map.put("start", String.valueOf(rel.startNodeId()));
        map.put("end", String.valueOf(rel.endNodeId()));
        rel.asMap().forEach(map::put);
        return map;
    }

    // ---------------- overview graph ----------------

    public Map<String, Object> getOverviewGraph(int limit) {
        try (Session session = driver.session()) {
            Result result = session.run(CypherQueries.OVERVIEW, Map.of("limit", limit));

            Map<String, Object> nodesById = new LinkedHashMap<>();
            List<Map<String, Object>> edges = new ArrayList<>();

            while (result.hasNext()) {
                Record rec = result.next();
                Map<String, Object> p = nodeToMap(rec.get("p").asNode());
                Map<String, Object> c = nodeToMap(rec.get("c").asNode());
                Map<String, Object> r = relToMap(rec.get("r").asRelationship());

                p.put("type", "Person");
                c.put("type", "Company");
                nodesById.put((String) p.get("id"), p);
                nodesById.put((String) c.get("id"), c);
                edges.add(r);
            }

            Map<String, Object> response = new LinkedHashMap<>();
            response.put("nodes", new ArrayList<>(nodesById.values()));
            response.put("edges", edges);
            return response;
        }
    }

    // ---------------- search ----------------

    public List<Map<String, Object>> search(String term) {
        try (Session session = driver.session()) {
            Result result = session.run(CypherQueries.SEARCH, Map.of("term", term));
            List<Map<String, Object>> results = new ArrayList<>();
            while (result.hasNext()) {
                Node n = result.next().get("n").asNode();
                Map<String, Object> m = nodeToMap(n);
                List<String> labels = (List<String>) m.get("labels");
                m.put("type", labels.isEmpty() ? "Unknown" : labels.get(0));
                results.add(m);
            }
            return results;
        }
    }

    // ---------------- person neighborhood ----------------

    public Map<String, Object> getPersonNeighborhood(String name) {
        try (Session session = driver.session()) {
            Result result = session.run(CypherQueries.PERSON_NEIGHBORHOOD, Map.of("name", name));
            List<Record> records = result.list();
            if (records.isEmpty()) return null;

            Map<String, Object> person = nodeToMap(records.get(0).get("p").asNode());
            List<Map<String, Object>> companies = new ArrayList<>();
            for (Record rec : records) {
                Value cVal = rec.get("c");
                Value rVal = rec.get("r");
                if (!cVal.isNull()) {
                    Map<String, Object> entry = new LinkedHashMap<>();
                    entry.put("company", nodeToMap(cVal.asNode()));
                    entry.put("relationship", relToMap(rVal.asRelationship()));
                    companies.add(entry);
                }
            }

            Map<String, Object> response = new LinkedHashMap<>();
            response.put("person", person);
            response.put("companies", companies);
            return response;
        }
    }

    // ---------------- company detail ----------------

    public Map<String, Object> getCompanyDetail(String name) {
        try (Session session = driver.session()) {
            Result result = session.run(CypherQueries.COMPANY_DETAIL, Map.of("name", name));
            if (!result.hasNext()) return null;

            Record rec = result.next();
            Map<String, Object> response = new LinkedHashMap<>();
            response.put("company", nodeToMap(rec.get("c").asNode()));

            List<String> founders = new ArrayList<>();
            rec.get("founders").asList(Value::asString).forEach(f -> {
                if (f != null) founders.add(f);
            });
            response.put("founders", founders);

            List<Map<String, Object>> investors = new ArrayList<>();
            for (Value v : rec.get("investors").asList(x -> x)) {
                Map<String, Object> m = v.asMap();
                if (m.get("name") != null) investors.add(m);
            }
            response.put("investors", investors);

            List<String> board = new ArrayList<>();
            rec.get("boardMembers").asList(Value::asString).forEach(b -> {
                if (b != null) board.add(b);
            });
            response.put("boardMembers", board);

            return response;
        }
    }

    // ---------------- MULTI-HOP: shortest path ----------------

    public Map<String, Object> findShortestPath(String from, String to) {
        try (Session session = driver.session()) {
            Result result = session.run(CypherQueries.SHORTEST_PATH, Map.of("from", from, "to", to));
            if (!result.hasNext()) {
                return Map.of("found", false);
            }

            Path path = result.next().get("path").asPath();
            List<Map<String, Object>> segments = new ArrayList<>();
            for (Path.Segment seg : path) {
                Map<String, Object> segment = new LinkedHashMap<>();
                segment.put("start", nodeToMap(seg.start()));
                segment.put("relationship", relToMap(seg.relationship()));
                segment.put("end", nodeToMap(seg.end()));
                segments.add(segment);
            }

            Map<String, Object> response = new LinkedHashMap<>();
            response.put("found", true);
            response.put("hops", segments.size());
            response.put("segments", segments);
            return response;
        }
    }

    // ---------------- AWKWARD-FOR-SQL: potential co-investors ----------------

    public List<Map<String, Object>> findPotentialCoInvestors(String investorName) {
        try (Session session = driver.session()) {
            Result result = session.run(CypherQueries.POTENTIAL_CO_INVESTORS, Map.of("investorName", investorName));
            List<Map<String, Object>> results = new ArrayList<>();
            while (result.hasNext()) {
                Record rec = result.next();
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("candidate", rec.get("candidate").asString());
                m.put("sharedCompanies", rec.get("sharedCompanies").asList(Value::asString));
                results.add(m);
            }
            return results;
        }
    }

    // ---------------- indirect exposure ----------------

    public List<Map<String, Object>> findIndirectExposure(String founderName) {
        try (Session session = driver.session()) {
            Result result = session.run(CypherQueries.INDIRECT_EXPOSURE, Map.of("founderName", founderName));
            List<Map<String, Object>> results = new ArrayList<>();
            while (result.hasNext()) {
                Record rec = result.next();
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("company", rec.get("company").asString());
                m.put("viaInvestor", rec.get("viaInvestor").asString());
                results.add(m);
            }
            return results;
        }
    }
}
