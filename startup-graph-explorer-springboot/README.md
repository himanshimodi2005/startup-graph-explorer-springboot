# Startup Ecosystem Explorer (Spring Boot edition)

A small web app for exploring the network behind a startup ecosystem — who founded
what, who invested in whom, who sits on which board, and how any two people in the
network are actually connected. Backend is **Java / Spring Boot**, using the
official **Neo4j Java driver** against **CognoDB** (openCypher over Bolt).

---

## 1. Why a graph database?

The interesting questions in a startup ecosystem are almost all about **paths and
connections**, not rows:

- *"How is founder A connected to founder B?"* — could be direct (co-founders),
  or three hops away through a shared investor and a board seat. The number of
  hops isn't known in advance.
- *"Which investors are two degrees away from this founder, through their own
  investors' other portfolio companies?"* — a friend-of-a-friend query.
- *"Which investors share a portfolio company with investor X, but have never
  directly co-invested with X in the same round?"* — needs one pattern (shared
  companies) intersected with the **absence** of another pattern (same-round
  co-investment), across two people's neighbourhoods at once.

In a relational schema each of these becomes a self-join per hop — a fixed,
hand-written join for every extra degree of separation, plus a `NOT EXISTS`
anti-join for the co-investor case, and you must decide the maximum hop count
*before* writing the query. In a graph model, `shortestPath((a)-[:FOUNDED|INVESTED_IN|WORKED_AT|BOARD_MEMBER_OF*1..6]-(b))`
finds the connection whether it's 1 hop or 5, through any mix of relationship
types, in one readable line. That's the whole pitch: the data *is* a network,
so store it as one.

---

## 2. Data model

```
   (:Person {name, role, title})
        │
        ├──[:FOUNDED]────────────────►  (:Company {name, sector, founded, stage})
        │
        ├──[:INVESTED_IN {round, amount, date}]──►  (:Company)
        │
        ├──[:WORKED_AT {role, start, end}]───────►  (:Company)
        │
        └──[:BOARD_MEMBER_OF]────────────────────►  (:Company)
```

- **`Person`** — founders, investors, and advisors (`role`: `Founder | Investor | Advisor`).
- **`Company`** — startups, with `sector`, `founded` year, and funding `stage`.
- **`FOUNDED`** — many-to-many: co-founders, serial founders.
- **`INVESTED_IN`** — `round`, `amount`, `date` live **on the relationship**,
  so the same two people can relate to the same company across multiple rounds.
- **`WORKED_AT`** — prior employment, `role`/`start`/`end` on the edge.
- **`BOARD_MEMBER_OF`** — board membership.

---

## 3. Project structure

```
startup-graph-explorer-springboot/
├── backend/
│   ├── pom.xml
│   ├── .env.example
│   └── src/main/
│       ├── java/com/wexa/graphexplorer/
│       │   ├── GraphExplorerApplication.java   # Spring Boot entry point
│       │   ├── config/
│       │   │   ├── Neo4jDriverConfig.java       # Driver bean, reads env vars
│       │   │   └── CorsConfig.java
│       │   ├── controller/
│       │   │   └── GraphController.java         # REST routes, graceful errors
│       │   ├── service/
│       │   │   ├── GraphService.java            # Runs Cypher, shapes JSON
│       │   │   └── SeedRunner.java              # Loads sample data (--seed)
│       │   └── util/
│       │       └── CypherQueries.java           # All Cypher, parameterised
│       └── resources/
│           ├── application.properties
│           └── seed/data.json                    # Sample dataset
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── app.js                                     # Same UI as before, talks to :4000
├── .gitignore
└── README.md
```

---

## 4. Set up CognoDB Cloud (do this first)

1. Go to **https://console.cognodb.com/signup** and create a free account (no
   credit card required).
2. From the console, create a **free (c0) instance** and pick a region — it
   provisions in under a minute. Each workspace gets one free instance.
3. Copy the connection URI (`bolt+s://<instance-id>.databases.cognodb.cloud`)
   and the generated password for the `cognodb` user. **The password is shown
   exactly once** — save it immediately.
4. Keep this instance **running** while you use the app.

---

## 5. Run it locally

### Prerequisites
- **Java 17+** (`java -version`)
- **Maven 3.8+** (`mvn -version`) — or use the included wrapper if you add one
- Any static file server for the frontend (Node's `npx serve`, Python's
  `http.server`, or just open `index.html` directly)

### Backend

```bash
cd backend

# Set your CognoDB credentials as environment variables (see .env.example)
export COGNODB_URI=bolt+s://<your-instance-id>.databases.cognodb.cloud
export COGNODB_USER=cognodb
export COGNODB_PASSWORD=<your-generated-password>

# Load the sample dataset (idempotent — safe to re-run)
mvn spring-boot:run -Dspring-boot.run.arguments=--seed

# Start the API
mvn spring-boot:run
```

You should see Spring Boot's startup banner followed by:
```
Tomcat started on port 4000 (http) ...
Started GraphExplorerApplication in X.XXX seconds
```

To build a runnable jar instead:
```bash
mvn clean package
java -jar target/graph-explorer-1.0.0.jar --seed   # load data once
java -jar target/graph-explorer-1.0.0.jar          # then run normally
```

### Frontend

```bash
cd frontend
npx serve .
```

Open the printed URL. If your backend isn't on `localhost:4000`, edit the
`window.API_BASE` line near the bottom of `index.html` first.

---

## 6. The main queries, explained

All queries live in `CypherQueries.java` and are always run with a parameter
map from `GraphService` — never string-concatenated.

**Multi-hop traversal (`SHORTEST_PATH`, ≥ 2 hops)** — powers the **Path
finder** tab: shortest chain of relationships between two people, any length
up to 6 hops, any mix of relationship types, either direction.

**The query relational databases find awkward (`POTENTIAL_CO_INVESTORS`)** —
powers the **Co-investors** tab: for a given investor, other investors who
share a portfolio company but have never backed the *same round* of the *same*
company alongside them. Needs an anti-join across two different neighbourhood
shapes — natural as a Cypher pattern match, a multi-way self-join + `NOT
EXISTS` in SQL.

**`INDIRECT_EXPOSURE`** — a second 2+ hop traversal: for a founder, companies
their own investors have *also* backed elsewhere.

---

## 7. Screenshots

### Graph View
![Graph View](screenshots/graph-view.png)

### Path Finder
![Path Finder](screenshots/path-finder.png)

### Co-investors
![Co-investors](screenshots/co-investors.png)

---

## 8. Notes on error handling

`Neo4jDriverConfig` centralises the driver connection. Every route in
`GraphController` catches failures and returns a clean `503` with a readable
message instead of a stack trace — the frontend surfaces that message
directly in the graph panel and each tab's result area.
