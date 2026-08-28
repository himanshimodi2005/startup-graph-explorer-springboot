package com.wexa.graphexplorer.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.neo4j.driver.Driver;
import org.neo4j.driver.Session;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

import com.wexa.graphexplorer.util.CypherQueries;

/**
 * Loads the sample startup ecosystem into CognoDB from
 * src/main/resources/seed/data.json.
 *
 * Only runs when the app is started with a "--seed" argument, so normal
 * `mvn spring-boot:run` / the packaged jar just serves the API as usual:
 *
 *   mvn spring-boot:run -Dspring-boot.run.arguments=--seed
 *
 * or, against the packaged jar:
 *
 *   java -jar target/graph-explorer-1.0.0.jar --seed
 *
 * Idempotent: every write uses MERGE, so re-running it will not create
 * duplicate nodes or relationships.
 */
@Component
public class SeedRunner implements ApplicationRunner {

    private final Driver driver;
    private final ObjectMapper mapper = new ObjectMapper();

    @Autowired
    public SeedRunner(Driver driver) {
        this.driver = driver;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        if (!args.containsOption("seed")) {
            return; // normal startup — do nothing
        }

        System.out.println("[seed] Verifying connection to CognoDB...");
        driver.verifyConnectivity();
        System.out.println("[seed] Connected. Loading data...");

        try (InputStream is = new ClassPathResource("seed/data.json").getInputStream()) {
            JsonNode root = mapper.readTree(is);

            try (Session session = driver.session()) {
                session.run(CypherQueries.CONSTRAINT_PERSON);
                session.run(CypherQueries.CONSTRAINT_COMPANY);

                int people = 0;
                for (JsonNode p : root.get("people")) {
                    session.run(CypherQueries.MERGE_PERSON, toParams(p));
                    people++;
                }
                System.out.println("[seed] Loaded " + people + " Person nodes.");

                int companies = 0;
                for (JsonNode c : root.get("companies")) {
                    session.run(CypherQueries.MERGE_COMPANY, toParams(c));
                    companies++;
                }
                System.out.println("[seed] Loaded " + companies + " Company nodes.");

                int founded = 0;
                for (JsonNode f : root.get("founded")) {
                    session.run(CypherQueries.MERGE_FOUNDED, toParams(f));
                    founded++;
                }
                System.out.println("[seed] Loaded " + founded + " FOUNDED relationships.");

                int invested = 0;
                for (JsonNode i : root.get("invested")) {
                    session.run(CypherQueries.MERGE_INVESTED_IN, toParams(i));
                    invested++;
                }
                System.out.println("[seed] Loaded " + invested + " INVESTED_IN relationships.");

                int workedAt = 0;
                for (JsonNode w : root.get("worked_at")) {
                    session.run(CypherQueries.MERGE_WORKED_AT, toParams(w));
                    workedAt++;
                }
                System.out.println("[seed] Loaded " + workedAt + " WORKED_AT relationships.");

                int board = 0;
                for (JsonNode b : root.get("board_member_of")) {
                    session.run(CypherQueries.MERGE_BOARD_MEMBER_OF, toParams(b));
                    board++;
                }
                System.out.println("[seed] Loaded " + board + " BOARD_MEMBER_OF relationships.");
            }
        }

        System.out.println("[seed] Done. Graph is ready to query.");
        System.exit(0); // seeding is a one-off task, not a long-running server
    }

    /** Converts a Jackson JsonNode object into a flat parameter map for the driver. */
    private Map<String, Object> toParams(JsonNode node) {
        Map<String, Object> params = new HashMap<>();
        node.fields().forEachRemaining(entry -> {
            JsonNode value = entry.getValue();
            if (value.isNull()) {
                params.put(entry.getKey(), null);
            } else if (value.isInt()) {
                params.put(entry.getKey(), value.asInt());
            } else if (value.isLong()) {
                params.put(entry.getKey(), value.asLong());
            } else if (value.isDouble() || value.isFloat()) {
                params.put(entry.getKey(), value.asDouble());
            } else if (value.isBoolean()) {
                params.put(entry.getKey(), value.asBoolean());
            } else {
                params.put(entry.getKey(), value.asText());
            }
        });
        return params;
    }
}
