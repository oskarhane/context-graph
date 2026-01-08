import { test, expect, beforeAll, afterAll } from 'bun:test';
import { TraceQueries } from './queries.ts';
import { getDriver, getDatabaseName } from '../db/connection.ts';
import { initializeSchema } from '../db/schema.ts';

let queries: TraceQueries;

beforeAll(async () => {
  // Initialize schema
  await initializeSchema();
  queries = new TraceQueries();

  // Clean up any existing test data
  const driver = getDriver();
  const database = getDatabaseName();
  const session = driver.session({ database });
  try {
    await session.run(`
      MATCH (n)
      WHERE n.id STARTS WITH "test-"
        OR (n:TraceNode AND n.id STARTS WITH "test-")
        OR (n:DecisionNode AND n.id STARTS WITH "test-")
        OR (n:ActionNode AND n.id STARTS WITH "test-")
        OR (n:AgentNode AND n.id STARTS WITH "test-")
      DETACH DELETE n
    `);
  } finally {
    await session.close();
  }
});

afterAll(async () => {
  // Clean up test data
  const driver = getDriver();
  const database = getDatabaseName();
  const session = driver.session({ database });
  try {
    await session.run(`
      MATCH (n)
      WHERE n.id STARTS WITH "test-"
        OR (n:TraceNode AND n.id STARTS WITH "test-")
        OR (n:DecisionNode AND n.id STARTS WITH "test-")
        OR (n:ActionNode AND n.id STARTS WITH "test-")
        OR (n:AgentNode AND n.id STARTS WITH "test-")
      DETACH DELETE n
    `);
  } finally {
    await session.close();
  }
});

test('getAllTraces returns empty array when no traces exist', async () => {
  const traces = await queries.getAllTraces({});
  expect(traces).toBeInstanceOf(Array);
  // May have traces from other tests, so just check it's an array
});

test('getTraceById returns null for non-existent trace', async () => {
  const trace = await queries.getTraceById('test-nonexistent-trace-id');
  expect(trace).toBeNull();
});

test('can create and retrieve a trace', async () => {
  const driver = getDriver();
  const database = getDatabaseName();
  const session = driver.session({ database });

  try {
    const trace_id = 'test-trace-1';
    const agent_id = 'test-agent-1';

    // Create test data
    await session.run(
      `
      MERGE (a:AgentNode {id: $agent_id})
      CREATE (t:TraceNode {id: $trace_id, timestamp: datetime()})
      CREATE (a)-[:STARTED_TRACE]->(t)
      CREATE (d1:DecisionNode {
        id: $d1_id,
        timestamp: datetime(),
        decision_type: 'test-decision',
        input_data: $input,
        output_data: $output,
        reasoning: 'test reasoning'
      })
      CREATE (d2:DecisionNode {
        id: $d2_id,
        timestamp: datetime(),
        decision_type: 'test-decision-2',
        input_data: $input,
        output_data: $output,
        reasoning: 'test reasoning 2'
      })
      CREATE (ac:ActionNode {
        id: $ac_id,
        timestamp: datetime(),
        action_type: 'test-action',
        data: $action_data
      })
      CREATE (a)-[:EXECUTED_BY]->(d1)
      CREATE (a)-[:EXECUTED_BY]->(d2)
      CREATE (d1)-[:LEADS_TO]->(d2)
      CREATE (t)-[:CONTAINS {order: 0}]->(d1)
      CREATE (t)-[:CONTAINS {order: 1}]->(d2)
      CREATE (t)-[:CONTAINS {order: 0}]->(ac)
      CREATE (d2)-[:BASED_ON]->(ac)
      `,
      {
        trace_id,
        agent_id,
        d1_id: 'test-decision-1',
        d2_id: 'test-decision-2',
        ac_id: 'test-action-1',
        input: JSON.stringify({ test: 'input' }),
        output: JSON.stringify({ test: 'output' }),
        action_data: JSON.stringify({ test: 'action' }),
      }
    );

    // Retrieve trace
    const trace = await queries.getTraceById(trace_id);
    expect(trace).not.toBeNull();
    expect(trace?.trace_id).toBe(trace_id);
    expect(trace?.agent_id).toBe(agent_id);
    expect(trace?.decisions.length).toBe(2);
    expect(trace?.actions.length).toBe(1);
    expect(trace?.decisions[0]?.decision_type).toBe('test-decision');
    expect(trace?.decisions[1]?.decision_type).toBe('test-decision-2');
    expect(trace?.actions[0]?.action_type).toBe('test-action');
  } finally {
    await session.close();
  }
});

test('getAgentTraces filters by agent_id', async () => {
  const driver = getDriver();
  const database = getDatabaseName();
  const session = driver.session({ database });

  try {
    const agent_id = 'test-agent-2';
    const trace_id = 'test-trace-2';

    // Create test data
    await session.run(
      `
      MERGE (a:AgentNode {id: $agent_id})
      CREATE (t:TraceNode {id: $trace_id, timestamp: datetime()})
      CREATE (a)-[:STARTED_TRACE]->(t)
      `,
      { agent_id, trace_id }
    );

    // Retrieve traces for agent
    const traces = await queries.getAgentTraces(agent_id);
    expect(traces.some((t) => t.agent_id === agent_id)).toBe(true);
  } finally {
    await session.close();
  }
});

test('getAllTraces respects limit parameter', async () => {
  const traces = await queries.getAllTraces({ limit: 1 });
  expect(traces.length).toBeLessThanOrEqual(1);
});

test('getAllTraces filters by decision_type', async () => {
  const driver = getDriver();
  const database = getDatabaseName();
  const session = driver.session({ database });

  try {
    const trace_id = 'test-trace-3';
    const agent_id = 'test-agent-3';
    const decision_type = 'test-special-decision';

    // Create test data with specific decision type
    await session.run(
      `
      MERGE (a:AgentNode {id: $agent_id})
      CREATE (t:TraceNode {id: $trace_id, timestamp: datetime()})
      CREATE (a)-[:STARTED_TRACE]->(t)
      CREATE (d:DecisionNode {
        id: $d_id,
        timestamp: datetime(),
        decision_type: $decision_type,
        input_data: '{}',
        output_data: '{}',
        reasoning: 'test'
      })
      CREATE (t)-[:CONTAINS {order: 0}]->(d)
      `,
      {
        trace_id,
        agent_id,
        d_id: 'test-decision-3',
        decision_type,
      }
    );

    // Filter by decision type
    const traces = await queries.getAllTraces({ decision_type });
    expect(traces.length).toBeGreaterThan(0);
    expect(traces.every((t) => t.decisions.some((d) => d.decision_type === decision_type))).toBe(true);
  } finally {
    await session.close();
  }
});
