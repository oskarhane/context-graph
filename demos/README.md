# Context Graph Demos

Enterprise AI agent scenarios showcasing context-graph library usage.

## Prerequisites

- Bun runtime installed
- Neo4j database running (see main README for setup)
- Environment variables configured in `.env`

## Running Demos

Each demo is a standalone TypeScript file that can be run with:

```bash
bun run demos/01-basic-trace.ts
bun run demos/02-ecommerce-order.ts
bun run demos/03-support-ticket.ts
bun run demos/04-finance-reconciliation.ts
bun run demos/05-multi-agent.ts
bun run demos/06-replay-debug.ts
bun run demos/07-query-precedent.ts
bun run demos/08-bulk-analysis.ts
bun run demos/09-full-demo-agent.ts
# Or use the shortcut:
bun run demo-agent
```

## Available Demos

1. **01-basic-trace.ts** - Basic trace capture fundamentals
2. **02-ecommerce-order.ts** - E-commerce order processing with inventory, pricing, fraud checks
3. **03-support-ticket.ts** - Customer support ticket routing and escalation
4. **04-finance-reconciliation.ts** - Invoice matching and exception handling
5. **05-multi-agent.ts** - Multi-agent coordination with shared context
6. **06-replay-debug.ts** - Trace replay for debugging and analysis
7. **07-query-precedent.ts** - Querying past traces for consistent decision-making
8. **08-bulk-analysis.ts** - Batch processing and pattern analysis across traces
9. **09-full-demo-agent.ts** - Complete loan approval agent with Anthropic Claude integration (see [09-full-demo-agent-result.md](09-full-demo-agent-result.md) for example output)

## What to Look For

### 01-basic-trace.ts
- `startTrace()` - Initialize trace session
- `logDecision()` - Capture decision with reasoning
- `logAction()` - Record actions taken
- `endTrace()` - Flush to persistence
- Trace ID output for further exploration

### 02-ecommerce-order.ts
- Multi-step decision workflow (inventory → pricing → fraud → payment)
- Entity linking (order_id, customer_id)
- Realistic e-commerce data structures
- Context capture from multiple sources

### 03-support-ticket.ts
- Ticket classification and routing logic
- Human-in-the-loop approval patterns
- Capturing context from ticket, customer history, policies
- Escalation decision reasoning

### 04-finance-reconciliation.ts
- Rule-based matching logic
- Exception handling and approval workflows
- External system references (ERP integration)
- Capturing "why" decisions were made

### 05-multi-agent.ts
- Agent coordination patterns
- Querying another agent's trace for precedent
- Passing context via trace_id
- Handoff workflows between agents

### 06-replay-debug.ts
- Replaying traces step-by-step
- Inspecting decisions and comparing outcomes
- Verification against expected behavior
- Debugging agent issues

### 07-query-precedent.ts
- Querying similar past decisions
- Pattern matching across traces
- Using precedent to inform new decisions
- Consistency enforcement

### 08-bulk-analysis.ts
- Processing multiple traces in batch
- Aggregate statistics (approval rates, decision times)
- Pattern identification across many decisions
- Performance evaluation metrics

### 09-full-demo-agent.ts
- Complete end-to-end loan approval workflow with 5 decision steps
- Integration with Anthropic Claude API for AI-powered reasoning
- Validation → risk assessment → employment verification → terms calculation → final approval
- Real AI agent decision-making captured in trace graph
- Neo4j query output for exploring trace in database
- Example output available in [09-full-demo-agent-result.md](09-full-demo-agent-result.md)

## Verifying Demos

> **📋 For detailed verification documentation, see [VERIFICATION.md](./VERIFICATION.md)**

### Running All Demos

To verify all demos execute correctly:

```bash
bun run verify-demos
```

This runs all demos (01-09) sequentially, clearing the target database before each run. Each demo is validated for correct exit codes and expected output patterns.

**Example output:**
```
Running demos in database: demo
✓ 01-basic-trace.ts (passed)
✓ 02-ecommerce-order.ts (passed)
✓ 03-support-ticket.ts (passed)
✓ 04-finance-reconciliation.ts (passed)
✓ 05-multi-agent.ts (passed)
✓ 06-replay-debug.ts (passed)
✓ 07-query-precedent.ts (passed)
✓ 08-bulk-analysis.ts (passed)
✓ 09-full-demo-agent.ts (passed)

Summary: 9/9 demos passed
```

### Custom Database Target

Use the `NEO4J_DATABASE` environment variable to run demos against a different database:

```bash
NEO4J_DATABASE=mydb bun run verify-demos
```

The database will be automatically created if it doesn't exist.

### Clearing Database

To manually clear the target database:

```bash
bun run clear-db
```

This removes all nodes and relationships from the target database (defaults to "demo").

**Example with custom database:**
```bash
NEO4J_DATABASE=mydb bun run clear-db
```

**Example output:**
```
Database 'mydb' cleared: 47 nodes deleted
```

### Demo 09 Requirements

Demo 09 (full-demo-agent.ts) requires the Anthropic API key to run:

```bash
ANTHROPIC_API_KEY=sk-... bun run verify-demos
```

If `ANTHROPIC_API_KEY` is not set, demo 09 will be skipped with a warning (not counted as failure).
