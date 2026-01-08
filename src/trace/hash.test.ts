import { test, expect } from 'bun:test';
import { generateTraceHash, verifyTraceHash } from './hash.ts';
import type { TraceData } from './capture.ts';

test('generateTraceHash - generates consistent hash for same data', async () => {
  const trace: TraceData = {
    trace_id: 'test-trace-1',
    agent_id: 'test-agent',
    timestamp: new Date('2024-01-01T00:00:00Z'),
    decisions: [
      {
        id: 'decision-1',
        timestamp: new Date('2024-01-01T00:00:01Z'),
        decision_type: 'approval',
        input_data: { amount: 1000 },
        output_data: { approved: true },
        reasoning: 'Test reasoning',
      },
    ],
    actions: [
      {
        id: 'action-1',
        timestamp: new Date('2024-01-01T00:00:02Z'),
        action_type: 'notify',
        data: { message: 'Approved' },
      },
    ],
  };

  const hash1 = await generateTraceHash(trace);
  const hash2 = await generateTraceHash(trace);

  expect(hash1).toBe(hash2);
  expect(hash1).toMatch(/^[a-f0-9]{64}$/); // SHA-256 hex string
});

test('generateTraceHash - different hashes for different data', async () => {
  const trace1: TraceData = {
    trace_id: 'test-trace-1',
    agent_id: 'test-agent',
    timestamp: new Date('2024-01-01T00:00:00Z'),
    decisions: [],
    actions: [],
  };

  const trace2: TraceData = {
    trace_id: 'test-trace-2',
    agent_id: 'test-agent',
    timestamp: new Date('2024-01-01T00:00:00Z'),
    decisions: [],
    actions: [],
  };

  const hash1 = await generateTraceHash(trace1);
  const hash2 = await generateTraceHash(trace2);

  expect(hash1).not.toBe(hash2);
});

test('verifyTraceHash - returns valid for matching hash', async () => {
  const trace: TraceData = {
    trace_id: 'test-trace-1',
    agent_id: 'test-agent',
    timestamp: new Date('2024-01-01T00:00:00Z'),
    decisions: [],
    actions: [],
  };

  const hash = await generateTraceHash(trace);
  const result = await verifyTraceHash(trace, hash);

  expect(result.valid).toBe(true);
  expect(result.computed_hash).toBe(hash);
  expect(result.original_hash).toBe(hash);
});

test('verifyTraceHash - returns invalid for mismatched hash', async () => {
  const trace: TraceData = {
    trace_id: 'test-trace-1',
    agent_id: 'test-agent',
    timestamp: new Date('2024-01-01T00:00:00Z'),
    decisions: [],
    actions: [],
  };

  const wrongHash = '0000000000000000000000000000000000000000000000000000000000000000';
  const result = await verifyTraceHash(trace, wrongHash);

  expect(result.valid).toBe(false);
  expect(result.computed_hash).not.toBe(wrongHash);
  expect(result.original_hash).toBe(wrongHash);
});

test('generateTraceHash - includes all trace data in hash', async () => {
  const baseTrace: TraceData = {
    trace_id: 'test-trace-1',
    agent_id: 'test-agent',
    timestamp: new Date('2024-01-01T00:00:00Z'),
    decisions: [
      {
        id: 'decision-1',
        timestamp: new Date('2024-01-01T00:00:01Z'),
        decision_type: 'approval',
        input_data: { amount: 1000 },
        output_data: { approved: true },
        reasoning: 'Test reasoning',
      },
    ],
    actions: [],
  };

  const modifiedTrace: TraceData = {
    trace_id: 'test-trace-1',
    agent_id: 'test-agent',
    timestamp: new Date('2024-01-01T00:00:00Z'),
    decisions: [
      {
        id: 'decision-1',
        timestamp: new Date('2024-01-01T00:00:01Z'),
        decision_type: 'approval',
        input_data: { amount: 1000 },
        output_data: { approved: true },
        reasoning: 'Modified reasoning',
      },
    ],
    actions: [],
  };

  const baseHash = await generateTraceHash(baseTrace);
  const modifiedHash = await generateTraceHash(modifiedTrace);

  expect(baseHash).not.toBe(modifiedHash);
});
