# context-graph

Neo4j-powered context graph system for capturing and auditing AI agent decisions. Traces agent decision-making in real-time, stores as queryable graphs, and provides audit trails for governance/compliance.

![Context Graph Visualization](.github/graph.png)

## Features

- Real-time agent decision trace capture with custom instrumentation
- Neo4j graph storage for queryable audit trails
- REST API for trace queries and analysis
- Immutable audit trails with content hash verification
- Trace replay for debugging agent behavior
- Multi-agent coordination with shared context
- Bulk trace analysis for performance evaluation

## Prerequisites

- [Bun](https://bun.sh) runtime (or npm)
- Neo4j database (local or remote)
- Anthropic API key (for demos)

## Installation

```bash
bun install
```

## Configuration

Copy `.env.example` to `.env` and configure:

```bash
NEO4J_URL=neo4j://localhost:7687
NEO4J_USER=neo4j
NEO4J_PASS=your_password
NEO4J_DATABASE=neo4j
ANTHROPIC_API_KEY=your_api_key
```

## Running Tests

```bash
bun test
```

Tests run against a separate test database. Setup test database:

```bash
bun run setup-test-db
```

## API Server

Start the REST API server:

```bash
bun run api
```

API endpoints:
- `GET /traces` - List all traces
- `GET /traces/:id` - Get specific trace
- `GET /agents/:id/traces` - Get agent's traces
- `POST /traces/:id/replay` - Replay trace for debugging
- `GET /traces/:id/verify` - Verify trace integrity

## Demos

The `demos/` folder contains standalone examples showcasing different use cases:

- **01-basic-trace.ts** - Basic trace capture fundamentals
- **02-ecommerce-order.ts** - E-commerce order processing with inventory, pricing, fraud checks
- **03-support-ticket.ts** - Customer support ticket triage and escalation
- **04-finance-reconciliation.ts** - Invoice matching and exception handling
- **05-multi-agent.ts** - Multi-agent coordination with shared context
- **06-replay-debug.ts** - Trace replay and debugging workflows
- **07-query-precedent.ts** - Querying historical traces for consistent decision-making
- **08-bulk-analysis.ts** - Bulk trace processing and performance analytics
- **09-full-demo-agent.ts** - Complete loan approval agent with Anthropic Claude integration

Run any demo:

```bash
bun run demos/01-basic-trace.ts
```

See [demos/README.md](demos/README.md) for detailed demo descriptions.

## Development

Type checking:

```bash
bun run typecheck
```

## Project Structure

- `src/neo4j/` - Neo4j connection, schema, queries
- `src/trace/` - Trace capture library and persistence
- `src/api/` - REST API endpoints
- `demos/` - Example implementations
- `plans/` - Product requirements documents

## License

MIT
