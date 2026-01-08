# PRD: Context Graph MVP - Agent Decision Audit Trail

## Introduction

Minimal working prototype of Neo4j-powered context graph system for capturing and auditing AI agent decisions. Focuses on trace capture, storage, and queryable audit trails using Bun full-stack with custom agent orchestration hooks. Target: 1-2 month MVP demonstrating governance/compliance for agent debugging.

## Goals

- Capture agent decision traces in real-time with custom instrumentation
- Store traces as queryable Neo4j graphs using neo4j-driver
- Provide audit trail API for governance/debugging use cases
- Demonstrate end-to-end flow: agent execution → trace capture → Neo4j storage → audit query

## User Stories

### US-001: Setup Neo4j connection and schema
**Description:** As a developer, I need Neo4j connected with basic schema so traces can be persisted.

**Acceptance Criteria:**
- [ ] Neo4j driver initialized from .env credentials (NEO4J_URL, NEO4J_USER, NEO4J_PASS)
- [ ] Connection test utility (`bun run scripts/test-neo4j.ts`) succeeds
- [ ] Core node types defined: DecisionNode, AgentNode, ActionNode
- [ ] Core relationship types defined: EXECUTED_BY, LEADS_TO, BASED_ON
- [ ] Typecheck passes

### US-002: Create trace capture library
**Description:** As an agent developer, I need instrumentation hooks to capture decision traces without disrupting agent logic.

**Acceptance Criteria:**
- [ ] TraceCapture class with methods: startTrace(), logDecision(), logAction(), endTrace()
- [ ] Captures: timestamp, agent_id, decision_type, input_data, output_data, reasoning
- [ ] Returns trace_id for each session
- [ ] Non-blocking (async writes to buffer)
- [ ] Typecheck passes

### US-003: Implement trace persistence to Neo4j
**Description:** As a platform, I need traces written to Neo4j as structured graphs for later querying.

**Acceptance Criteria:**
- [ ] TracePersister service ingests buffered traces
- [ ] Creates nodes: (Agent)-[EXECUTED_BY]->(Decision)-[LEADS_TO]->(Action)
- [ ] Stores metadata: timestamp, decision_type, reasoning, input/output as properties
- [ ] Handles errors gracefully (logs failed writes, continues)
- [ ] Batch writes for efficiency (configurable batch size)
- [ ] Typecheck passes

### US-004: Build audit query API
**Description:** As a compliance officer, I want REST API to query decision traces for audit purposes.

**Acceptance Criteria:**
- [ ] Bun.serve() API with routes: GET /traces, GET /traces/:id, GET /agents/:id/traces
- [ ] Query params: agent_id, decision_type, date_range, limit
- [ ] Returns: trace graph with decisions, actions, timestamps, reasoning
- [ ] Cypher queries for: all traces, single trace, agent history, decision type filter
- [ ] JSON response format
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

### US-005: Create demo agent with instrumentation
**Description:** As a developer, I need example agent demonstrating trace capture for validation.

**Acceptance Criteria:**
- [ ] Simple agent making 3-5 decisions (e.g., process request → validate → approve/reject)
- [ ] Uses Anthropic API (from .env) for decision reasoning
- [ ] Integrated with TraceCapture hooks at each step
- [ ] Runnable via `bun run demo-agent.ts`
- [ ] Produces queryable trace in Neo4j
- [ ] Typecheck passes

### US-006: Build audit trail viewer UI
**Description:** As a compliance officer, I want simple UI to browse and inspect audit trails.

**Acceptance Criteria:**
- [ ] HTML page served via Bun.serve() at /audit
- [ ] Lists recent traces (agent, timestamp, decision count)
- [ ] Click trace → detail view with full decision graph
- [ ] Shows: agent_id, decisions, reasoning, timestamps, input/output
- [ ] Uses fetch() to /traces API
- [ ] Basic styling (readable, no design required)
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

### US-007: Add immutable audit trail features
**Description:** As a compliance officer, I need tamper-proof audit trails for regulatory requirements.

**Acceptance Criteria:**
- [ ] Each trace node includes content_hash (SHA-256 of decision data)
- [ ] Traces marked with immutable: true property
- [ ] API endpoint GET /traces/:id/verify validates hash integrity
- [ ] Verification returns: valid/invalid, original_hash, computed_hash
- [ ] Typecheck passes

### US-008: Create replay functionality
**Description:** As a developer, I want to replay past traces for debugging agent behavior.

**Acceptance Criteria:**
- [ ] POST /traces/:id/replay endpoint
- [ ] Fetches trace graph from Neo4j
- [ ] Reconstructs decision sequence with original inputs
- [ ] Returns replay results (decisions, timing, divergence from original)
- [ ] Does not execute real actions (dry-run mode)
- [ ] Typecheck passes

## Functional Requirements

- FR-1: Connect to Neo4j via neo4j-driver using credentials from .env
- FR-2: Define schema: Agent, Decision, Action nodes with relationships
- FR-3: Instrument agent execution with non-blocking trace capture hooks
- FR-4: Persist traces to Neo4j as graph structures with metadata properties
- FR-5: Expose REST API for querying traces (filter by agent, type, date)
- FR-6: Provide audit trail UI for browsing and inspecting traces
- FR-7: Generate content hashes for immutable audit trails
- FR-8: Support replay of historical traces for debugging
- FR-9: Use Bun for runtime, server, and bundling (no Node.js dependencies)
- FR-10: Use Anthropic API for demo agent decision reasoning

## Non-Goals

- No multi-agent coordination (single agent traces only)
- No RAG/fine-tuning/agent improvement loops
- No Palantir/external tool integrations
- No production-scale performance optimization
- No user authentication/authorization (open API for MVP)
- No advanced graph algorithms or precedent matching
- No frontend framework (vanilla HTML/JS only)
- No deployment/infrastructure setup
- No finance/domain-specific modules

## Technical Considerations

- **Stack**: Bun runtime, neo4j-driver (JavaScript driver for Neo4j), TypeScript
- **API**: Bun.serve() with REST routes
- **DB**: Neo4j (local instance at localhost:7687)
- **Frontend**: HTML imports with inline TypeScript (Bun bundling)
- **Agent**: Anthropic Claude API via @anthropic-ai/sdk or fetch
- **Environment**: .env auto-loaded by Bun (NEO4J_URL, NEO4J_USER, NEO4J_PASS, ANTHROPIC_API_KEY)
- **Project Structure**:
  - `src/neo4j/` - connection, schema, queries
  - `src/trace/` - capture library, persister
  - `src/api/` - REST endpoints
  - `src/demo/` - demo agent
  - `public/` - audit UI HTML

## Success Metrics

- Demo agent produces queryable trace in Neo4j (<5s end-to-end)
- Audit API returns trace with full decision graph (<1s query time)
- UI displays trace details in browser successfully
- Hash verification confirms immutability (100% pass rate)
- Replay reconstructs original decision sequence accurately
- Zero crashes during demo execution

## Open Questions

None - MVP scope is minimal and well-defined.
