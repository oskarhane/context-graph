import { test, expect, beforeAll, afterAll } from 'bun:test';
import { verifyTrace } from './verify.ts';
import { TraceCapture } from './capture.ts';
import { TracePersister } from './persister.ts';
import { getDriver, getDatabaseName } from '../db/connection.ts';
import { initializeSchema } from '../db/schema.ts';

let persister: TracePersister;
let capture: TraceCapture;

beforeAll(async () => {
  // Initialize schema
  await initializeSchema();

  // Set up persister and capture
  persister = new TracePersister({ batchSize: 1, flushIntervalMs: 100000 });
  capture = new TraceCapture();
  capture.onFlush((trace) => persister.ingest(trace));

  // Clean up test data
  const driver = getDriver();
  const database = getDatabaseName();
  const session = driver.session({ database });
  try {
    await session.run('MATCH (n) WHERE n.id =~ "test-.*" DETACH DELETE n');
  } finally {
    await session.close();
  }
});

afterAll(async () => {
  await persister.close();

  // Clean up test data
  const driver = getDriver();
  const database = getDatabaseName();
  const session = driver.session({ database });
  try {
    await session.run('MATCH (n) WHERE n.id =~ "test-.*" DETACH DELETE n');
  } finally {
    await session.close();
  }
});

test('verifyTrace - returns valid for unmodified trace', async () => {
  const traceId = capture.startTrace('test-agent-verify-1');

  capture.logDecision(traceId, 'test-decision', { input: 'test' }, { output: 'result' }, 'Test reasoning');
  capture.logAction(traceId, 'test-action', { action: 'test' });
  capture.endTrace(traceId);

  // Wait for persistence
  await new Promise((resolve) => setTimeout(resolve, 100));

  const result = await verifyTrace(traceId);

  expect(result).not.toBeNull();
  expect(result?.valid).toBe(true);
  expect(result?.trace_id).toBe(traceId);
  expect(result?.original_hash).toBe(result?.computed_hash);
});

test('verifyTrace - returns null for non-existent trace', async () => {
  const result = await verifyTrace('non-existent-trace');
  expect(result).toBeNull();
});

test('verifyTrace - detects tampering if hash is modified', async () => {
  const traceId = capture.startTrace('test-agent-verify-2');

  capture.logDecision(traceId, 'test-decision', { input: 'test' }, { output: 'result' }, 'Test reasoning');
  capture.endTrace(traceId);

  // Wait for persistence
  await new Promise((resolve) => setTimeout(resolve, 100));

  // Tamper with hash in database
  const driver = getDriver();
  const database = getDatabaseName();
  const session = driver.session({ database });
  try {
    await session.run(
      'MATCH (t:TraceNode {id: $trace_id}) SET t.content_hash = $fake_hash',
      {
        trace_id: traceId,
        fake_hash: '0000000000000000000000000000000000000000000000000000000000000000',
      }
    );
  } finally {
    await session.close();
  }

  const result = await verifyTrace(traceId);

  expect(result).not.toBeNull();
  expect(result?.valid).toBe(false);
  expect(result?.original_hash).not.toBe(result?.computed_hash);
});
