package com.wexa.graphexplorer.config;

import org.neo4j.driver.AuthTokens;
import org.neo4j.driver.Driver;
import org.neo4j.driver.GraphDatabase;
import org.neo4j.driver.Config;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import jakarta.annotation.PreDestroy;

/**
 * Wires up the official Neo4j Bolt driver against CognoDB.
 * CognoDB speaks openCypher over the same Bolt protocol (5.0-5.4) as Neo4j,
 * so the stock driver works unmodified — we just point it at the
 * bolt+s:// URI CognoDB Cloud gives us.
 */
@Configuration
public class Neo4jDriverConfig {

    private Driver driver;

    @Bean
    public Driver neo4jDriver(
            @Value("${cognodb.uri}") String uri,
            @Value("${cognodb.user}") String user,
            @Value("${cognodb.password}") String password) {

        if (uri == null || uri.isBlank() || password == null || password.isBlank()) {
            System.err.println(
                "[Neo4jDriverConfig] Missing CognoDB connection details. Set COGNODB_URI, " +
                "COGNODB_USER and COGNODB_PASSWORD as environment variables before starting the app. " +
                "See backend/.env.example."
            );
        }

        this.driver = GraphDatabase.driver(
                uri,
                AuthTokens.basic(user, password),
                Config.builder()
                        .withMaxConnectionPoolSize(20)
                        .withConnectionAcquisitionTimeout(10, java.util.concurrent.TimeUnit.SECONDS)
                        .build()
        );
        return this.driver;
    }

    @PreDestroy
    public void closeDriver() {
        if (driver != null) {
            driver.close();
        }
    }
}
