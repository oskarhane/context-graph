import { test, expect, beforeEach, afterEach, describe } from 'bun:test';
import { TracePersister } from './persister.ts';
import type { TraceData } from './capture.ts';
import { getDriver, getDatabaseName } from '../db/connection.ts';
import { initializeSchema } from '../db/schema.ts';

describe('TracePersister', () => {
  let persister: TracePersister;

  beforeEach(async () => {
    // Initialize schema
    await initializeSchema();

    // Create persister with small batch size for testing
    persister = new TracePersister({
      batchSize: 2,
      flushIntervalMs: 10000, // Long interval to test manual flush
    });
  });

  afterEach(async () => {
    await persister.close();

    // Clean up test data
    const driver = getDriver();
    const database = getDatabaseName();
    const session = driver.session({ database });
    try {
      await session.run('MATCH (n) DETACH DELETE n');
    } finally {
      await session.close();
    }
  });

  test('ingest adds trace to queue', async () => {
    const trace: TraceData = {
      trace_id: 'test-trace-1',
      agent_id: 'test-agent-1',
      timestamp: new Date(),
      decisions: [],
      actions: [],
    };

    await persister.ingest(trace);
    expect(persister.getQueueSize()).toBe(1);
  });

  test('flush writes traces to Neo4j', async () => {
    const trace: TraceData = {
      trace_id: 'test-trace-2',
      agent_id: 'test-agent-2',
      timestamp: new Date(),
      decisions: [
        {
          id: 'decision-1',
          timestamp: new Date(),
          decision_type: 'validate',
          input_data: { request: 'test' },
          output_data: { valid: true },
          reasoning: 'Input is valid',
        },
      ],
      actions: [
        {
          id: 'action-1',
          timestamp: new Date(),
          action_type: 'log',
          data: { message: 'Validated successfully' },
        },
      ],
    };

    await persister.ingest(trace);
    await persister.flush();

    // Verify in Neo4j
    const driver = getDriver();
    const database = getDatabaseName();
    const session = driver.session({ database });
    try {
      const result = await session.run(
        'MATCH (t:TraceNode {id: $trace_id}) RETURN t',
        { trace_id: trace.trace_id }
      );
      expect(result.records.length).toBe(1);

      // Verify agent created
      const agentResult = await session.run(
        'MATCH (a:AgentNode {id: $agent_id}) RETURN a',
        { agent_id: trace.agent_id }
      );
      expect(agentResult.records.length).toBe(1);

      // Verify decision created
      const decisionResult = await session.run(
        'MATCH (d:DecisionNode {id: $decision_id}) RETURN d',
        { decision_id: 'decision-1' }
      );
      expect(decisionResult.records.length).toBe(1);

      // Verify action created
      const actionResult = await session.run(
        'MATCH (ac:ActionNode {id: $action_id}) RETURN ac',
        { action_id: 'action-1' }
      );
      expect(actionResult.records.length).toBe(1);

      // Verify relationships
      const relResult = await session.run(
        'MATCH (a:AgentNode)-[:EXECUTED_BY]->(d:DecisionNode) WHERE a.id = $agent_id RETURN d',
        { agent_id: trace.agent_id }
      );
      expect(relResult.records.length).toBe(1);
    } finally {
      await session.close();
    }
  });

  test('batch flush triggers automatically', async () => {
    const trace1: TraceData = {
      trace_id: 'test-trace-3',
      agent_id: 'test-agent-3',
      timestamp: new Date(),
      decisions: [],
      actions: [],
    };

    const trace2: TraceData = {
      trace_id: 'test-trace-4',
      agent_id: 'test-agent-3',
      timestamp: new Date(),
      decisions: [],
      actions: [],
    };

    // Batch size is 2, so this should trigger auto-flush
    await persister.ingest(trace1);
    await persister.ingest(trace2);

    // Wait a bit for async flush
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Queue should be empty after auto-flush
    expect(persister.getQueueSize()).toBe(0);

    // Verify in Neo4j
    const driver = getDriver();
    const database = getDatabaseName();
    const session = driver.session({ database });
    try {
      const result = await session.run(
        'MATCH (t:TraceNode) WHERE t.id IN [$id1, $id2] RETURN t',
        { id1: trace1.trace_id, id2: trace2.trace_id }
      );
      expect(result.records.length).toBe(2);
    } finally {
      await session.close();
    }
  });

  test('handles multiple decisions with LEADS_TO relationships', async () => {
    const trace: TraceData = {
      trace_id: 'test-trace-5',
      agent_id: 'test-agent-5',
      timestamp: new Date(),
      decisions: [
        {
          id: 'decision-1',
          timestamp: new Date(),
          decision_type: 'validate',
          input_data: { request: 'test' },
          output_data: { valid: true },
          reasoning: 'Input is valid',
        },
        {
          id: 'decision-2',
          timestamp: new Date(),
          decision_type: 'process',
          input_data: { validated: true },
          output_data: { processed: true },
          reasoning: 'Processing validated input',
        },
        {
          id: 'decision-3',
          timestamp: new Date(),
          decision_type: 'approve',
          input_data: { processed: true },
          output_data: { approved: true },
          reasoning: 'Approving processed request',
        },
      ],
      actions: [],
    };

    await persister.ingest(trace);
    await persister.flush();

    // Verify LEADS_TO relationships
    const driver = getDriver();
    const database = getDatabaseName();
    const session = driver.session({ database });
    try {
      const result = await session.run(`
        MATCH (d1:DecisionNode {id: 'decision-1'})-[:LEADS_TO]->(d2:DecisionNode {id: 'decision-2'})
        MATCH (d2)-[:LEADS_TO]->(d3:DecisionNode {id: 'decision-3'})
        RETURN d1, d2, d3
      `);
      expect(result.records.length).toBe(1);
    } finally {
      await session.close();
    }
  });

  test('gracefully handles write errors', async () => {
    const trace: TraceData = {
      trace_id: 'test-trace-6',
      agent_id: 'test-agent-6',
      timestamp: new Date(),
      decisions: [],
      actions: [],
    };

    await persister.ingest(trace);
    await persister.flush();

    // Spy on console.error to verify error handling and suppress output
    const originalConsoleError = console.error;
    let errorLogged = false;
    console.error = (...args: any[]) => {
      // Check if it's the expected error (either from flush or writeTrace)
      const message = String(args[0]);
      const errorObj = args[1];
      if (message.includes('Failed to write batch to Neo4j') ||
          message.includes('test-trace-6') ||
          (errorObj && String(errorObj).includes('test-trace-6'))) {
        errorLogged = true;
      } else {
        // Log unexpected errors normally
        originalConsoleError(...args);
      }
    };

    try {
      // Try to write same trace again (should fail due to unique constraint)
      // But should not crash the persister
      const duplicateTrace: TraceData = { ...trace };
      await persister.ingest(duplicateTrace);

      // The flush will fail, but persister continues (doesn't re-queue)
      await persister.flush();

      // Verify error was logged
      expect(errorLogged).toBe(true);

      // Persister should still be operational (queue should be empty)
      expect(persister.getQueueSize()).toBe(0);

      // Verify we can still write new traces after error
      const newTrace: TraceData = {
        trace_id: 'test-trace-7',
        agent_id: 'test-agent-7',
        timestamp: new Date(),
        decisions: [],
        actions: [],
      };
      await persister.ingest(newTrace);
      await persister.flush();

      const driver = getDriver();
      const database = getDatabaseName();
      const session = driver.session({ database });
      try {
        const result = await session.run(
          'MATCH (t:TraceNode {id: $trace_id}) RETURN t',
          { trace_id: newTrace.trace_id }
        );
        expect(result.records.length).toBe(1);
      } finally {
        await session.close();
      }
    } finally {
      // Restore console.error
      console.error = originalConsoleError;
    }
  });
});
