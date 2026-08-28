package com.wexa.graphexplorer.util;

/**
 * All Cypher lives here, in one place, and is always run with a parameter
 * map from the service layer — nothing is ever string-concatenated into
 * the Cypher text.
 */
public final class CypherQueries {

    private CypherQueries() {}

    // A bounded overview of the graph for the initial canvas view.
    public static final String OVERVIEW = """
        MATCH (p:Person)-[r:FOUNDED|INVESTED_IN|WORKED_AT|BOARD_MEMBER_OF]->(c:Company)
        RETURN p, r, c
        LIMIT $limit
        """;

    // Free-text search across people and companies.
    public static final String SEARCH = """
        MATCH (n)
        WHERE (n:Person OR n:Company) AND toLower(n.name) CONTAINS toLower($term)
        RETURN n
        LIMIT 15
        """;

    // A single person's full local neighborhood.
    public static final String PERSON_NEIGHBORHOOD = """
        MATCH (p:Person {name: $name})
        OPTIONAL MATCH (p)-[r:FOUNDED|INVESTED_IN|WORKED_AT|BOARD_MEMBER_OF]->(c:Company)
        RETURN p, r, c
        """;

    // MULTI-HOP TRAVERSAL (>= 2 hops): shortest path between two people
    // through any mix of relationship types, up to 6 hops, either direction.
    // The kind of variable-length, variable-relationship-type path query
    // that a relational schema needs a hand-written, fixed-depth recursive
    // CTE to even attempt.
    public static final String SHORTEST_PATH = """
        MATCH (a:Person {name: $from}), (b:Person {name: $to})
        MATCH path = shortestPath(
          (a)-[:FOUNDED|INVESTED_IN|WORKED_AT|BOARD_MEMBER_OF*1..6]-(b)
        )
        RETURN path
        """;

    // AWKWARD-FOR-SQL QUERY: investors who share a portfolio company with
    // investor X but have never co-invested directly in the same round.
    // A multi-way self-join plus a NOT EXISTS anti-join in SQL; a direct
    // pattern match here.
    public static final String POTENTIAL_CO_INVESTORS = """
        MATCH (x:Person {name: $investorName})-[:INVESTED_IN]->(shared:Company)<-[:INVESTED_IN]-(other:Person)
        WHERE other <> x
        WITH x, other, collect(DISTINCT shared.name) AS sharedCompanies
        WHERE NOT EXISTS {
          MATCH (x)-[:INVESTED_IN]->(direct:Company)<-[:INVESTED_IN]-(other)
          MATCH (x)-[rx:INVESTED_IN]->(direct)
          MATCH (other)-[ro:INVESTED_IN]->(direct)
          WHERE rx.round = ro.round
        }
        RETURN other.name AS candidate, sharedCompanies
        ORDER BY size(sharedCompanies) DESC
        LIMIT 10
        """;

    // A second 2+ hop traversal: companies a founder is indirectly exposed
    // to via their own investors' other portfolio bets.
    public static final String INDIRECT_EXPOSURE = """
        MATCH (p:Person {name: $founderName})-[:FOUNDED]->(:Company)<-[:INVESTED_IN]-(investor:Person)
        MATCH (investor)-[:INVESTED_IN]->(otherCompany:Company)
        WHERE NOT (p)-[:FOUNDED]->(otherCompany)
        RETURN DISTINCT otherCompany.name AS company, investor.name AS viaInvestor
        ORDER BY company
        LIMIT 25
        """;

    // Aggregate detail for the company panel.
    public static final String COMPANY_DETAIL = """
        MATCH (c:Company {name: $name})
        OPTIONAL MATCH (founder:Person)-[:FOUNDED]->(c)
        OPTIONAL MATCH (investor:Person)-[inv:INVESTED_IN]->(c)
        OPTIONAL MATCH (board:Person)-[:BOARD_MEMBER_OF]->(c)
        RETURN c,
               collect(DISTINCT founder.name) AS founders,
               collect(DISTINCT {name: investor.name, round: inv.round, amount: inv.amount}) AS investors,
               collect(DISTINCT board.name) AS boardMembers
        """;

    // ---- constraint / seed statements ----

    public static final String CONSTRAINT_PERSON =
        "CREATE CONSTRAINT person_name IF NOT EXISTS FOR (p:Person) REQUIRE p.name IS UNIQUE";

    public static final String CONSTRAINT_COMPANY =
        "CREATE CONSTRAINT company_name IF NOT EXISTS FOR (c:Company) REQUIRE c.name IS UNIQUE";

    public static final String MERGE_PERSON = """
        MERGE (p:Person {name: $name})
        SET p.role = $role, p.title = $title
        """;

    public static final String MERGE_COMPANY = """
        MERGE (c:Company {name: $name})
        SET c.sector = $sector, c.founded = $founded, c.stage = $stage
        """;

    public static final String MERGE_FOUNDED = """
        MATCH (p:Person {name: $person}), (c:Company {name: $company})
        MERGE (p)-[:FOUNDED]->(c)
        """;

    public static final String MERGE_INVESTED_IN = """
        MATCH (p:Person {name: $person}), (c:Company {name: $company})
        MERGE (p)-[r:INVESTED_IN]->(c)
        SET r.round = $round, r.amount = $amount, r.date = $date
        """;

    public static final String MERGE_WORKED_AT = """
        MATCH (p:Person {name: $person}), (c:Company {name: $company})
        MERGE (p)-[r:WORKED_AT]->(c)
        SET r.role = $role, r.start = $start, r.end = $end
        """;

    public static final String MERGE_BOARD_MEMBER_OF = """
        MATCH (p:Person {name: $person}), (c:Company {name: $company})
        MERGE (p)-[:BOARD_MEMBER_OF]->(c)
        """;
}
