# PRD: Demo Folder for Context-Graph Library

## Introduction

Create a comprehensive demo folder showcasing how the context-graph library is commonly used across different enterprise AI agent scenarios. Demos will be standalone scripts demonstrating progressive complexity—from simple traces to realistic multi-step workflows—covering core features like trace capture, replay, verification, and querying.

## Goals

- Provide clear, runnable examples for each major library feature
- Demonstrate realistic enterprise AI agent use cases (e-commerce, support, finance)
- Show progressive complexity from basic to advanced workflows
- Enable developers to quickly understand library capabilities and usage patterns
- Create reusable reference implementations for common scenarios

## User Stories

### US-001: Create demo folder structure
**Description:** As a developer, I need an organized demo folder so I can easily find relevant examples.

**Acceptance Criteria:**
- [ ] Create `demos/` directory at project root
- [ ] Add `demos/README.md` with overview and running instructions
- [ ] Structure supports categorization by complexity/use-case
- [ ] Typecheck passes

### US-002: Basic trace capture demo
**Description:** As a developer new to the library, I want a simple example showing basic trace capture so I can understand the fundamentals.

**Acceptance Criteria:**
- [ ] Create `demos/01-basic-trace.ts` with 2-3 decision workflow
- [ ] Demonstrates `startTrace()`, `logDecision()`, `logAction()`, `endTrace()`
- [ ] Includes console output showing trace progression
- [ ] Comments explain each API call
- [ ] Script runs successfully with `bun run demos/01-basic-trace.ts`
- [ ] Typecheck passes

### US-003: E-commerce order processing demo
**Description:** As a developer building e-commerce agents, I want to see order processing with inventory, pricing, and fraud checks so I can model my workflow.

**Acceptance Criteria:**
- [ ] Create `demos/02-ecommerce-order.ts` with realistic order flow
- [ ] Includes 4-6 decisions: inventory check, pricing calculation, fraud detection, payment processing
- [ ] Uses realistic e-commerce data structures (cart, products, customer)
- [ ] Shows how decisions link to entities (order_id, customer_id)
- [ ] Script runs successfully with sample order data
- [ ] Typecheck passes

### US-004: Customer support ticket demo
**Description:** As a developer building support agents, I want to see ticket routing and escalation logic so I can understand context capture for support workflows.

**Acceptance Criteria:**
- [ ] Create `demos/03-support-ticket.ts` with ticket triage workflow
- [ ] Includes decisions: severity assessment, category classification, routing, escalation
- [ ] Demonstrates capturing context from multiple sources (ticket, customer history, policy)
- [ ] Shows human-in-the-loop approval for escalations
- [ ] Script runs successfully with sample ticket
- [ ] Typecheck passes

### US-005: Financial reconciliation demo
**Description:** As a developer building finance agents, I want to see invoice matching and exception handling so I can capture accounting decision logic.

**Acceptance Criteria:**
- [ ] Create `demos/04-finance-reconciliation.ts` with invoice matching workflow
- [ ] Includes decisions: matching rules, discrepancy detection, exception approval
- [ ] Shows how to capture "why" an exception was granted
- [ ] Demonstrates linking to external systems (ERP references)
- [ ] Script runs successfully with sample invoices
- [ ] Typecheck passes

### US-006: Multi-agent coordination demo
**Description:** As a developer building multi-agent systems, I want to see how traces capture coordination between agents so I can implement shared context.

**Acceptance Criteria:**
- [ ] Create `demos/05-multi-agent.ts` with 2-3 coordinating agents
- [ ] Shows one agent querying another's trace for precedent
- [ ] Demonstrates passing context between agents via trace_id
- [ ] Realistic scenario (e.g., sales agent → finance agent → legal agent)
- [ ] Script runs successfully showing agent handoffs
- [ ] Typecheck passes

### US-007: Trace replay demo
**Description:** As a developer debugging agents, I want to see how to replay and analyze past traces so I can troubleshoot issues.

**Acceptance Criteria:**
- [ ] Create `demos/06-replay-debug.ts` using replay functionality
- [ ] First creates a trace, then replays it step-by-step
- [ ] Shows how to inspect decisions and compare outcomes
- [ ] Demonstrates verification against expected behavior
- [ ] Script runs successfully showing replay analysis
- [ ] Typecheck passes

### US-008: Querying traces for precedent demo
**Description:** As a developer building agents that learn from history, I want to see how to query similar past traces so agents can apply consistent logic.

**Acceptance Criteria:**
- [ ] Create `demos/07-query-precedent.ts` showing trace queries
- [ ] Creates multiple traces with variations
- [ ] Queries for similar decisions (e.g., "all discounts > 15% for VIP customers")
- [ ] Shows how agent uses precedent to inform new decision
- [ ] Script runs successfully with query results
- [ ] Typecheck passes

### US-009: Bulk trace processing demo
**Description:** As a developer analyzing agent performance, I want to see batch trace analysis so I can evaluate patterns across many decisions.

**Acceptance Criteria:**
- [ ] Create `demos/08-bulk-analysis.ts` processing multiple traces
- [ ] Generates 10-20 sample traces with variations
- [ ] Analyzes patterns (approval rates, average decision time, common exceptions)
- [ ] Outputs summary statistics
- [ ] Script runs successfully showing analysis results
- [ ] Typecheck passes

### US-010: Demo folder README
**Description:** As a developer exploring demos, I need clear documentation explaining what each demo does and how to run them.

**Acceptance Criteria:**
- [ ] Create `demos/README.md` with overview section
- [ ] List all demos with one-line descriptions
- [ ] Include prerequisites (Neo4j, API keys if needed)
- [ ] Show how to run each demo (`bun run demos/XX-name.ts`)
- [ ] Add "What to look for" section highlighting key concepts per demo
- [ ] Typecheck passes

## Functional Requirements

- FR-1: All demos must be standalone `.ts` files in `demos/` directory
- FR-2: Each demo must run successfully with `bun run demos/{filename}.ts`
- FR-3: Demos numbered 01-08 for progressive complexity
- FR-4: Each demo includes console output explaining what's happening
- FR-5: Demos use realistic data structures relevant to use case
- FR-6: Comments explain library API usage at key points
- FR-7: All demos connect to Neo4j using existing connection logic
- FR-8: Demos include sample data inline (no external files required)
- FR-9: Each demo outputs trace_id for further exploration via API
- FR-10: README provides quick-start guide and demo descriptions

## Non-Goals

- No UI/web interface for demos (CLI only)
- No real external API integrations (mock/simulate data)
- No error handling demos (happy path focus per user choice)
- No performance benchmarking or load testing
- No authentication/authorization examples
- No production deployment configurations

## Technical Considerations

- Reuse existing library exports from `src/trace/index.ts`
- Use same Neo4j connection pattern as `demo-agent.ts`
- Keep each demo focused (50-150 lines typical)
- Use TypeScript types for clarity
- Ensure demos work with existing test database setup
- No new dependencies beyond existing ones

## Success Metrics

- Developer can run any demo in < 30 seconds
- Each demo clearly illustrates specific library capability
- Demos cover 80%+ of common library usage patterns
- README enables developer to find relevant demo in < 2 minutes
- Code examples are copy-paste ready for real projects

## Open Questions

None - requirements clarified via user responses (1D, 2C, 3A, 4D, 5A).
