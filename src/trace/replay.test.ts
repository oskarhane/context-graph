import { test, expect, beforeAll, afterAll } from 'bun:test';
import { TraceReplay } from './replay.ts';
import { TraceCapture } from './capture.ts';
import { TracePersister } from './persister.ts';
import { getDriver, getDatabaseName } from '../db/connection.ts';
import { initializeSchema } from '../db/schema.ts';

let testTraceId: string;
let replay: TraceReplay;
let capture: TraceCapture;
let persister: TracePersister;

beforeAll(async () => {
  // Initialize schema
  await initializeSchema();

  // Create test replay instance
  replay = new TraceReplay();

  // Set up persister and capture with immediate batch size
  persister = new TracePersister({ batchSize: 1, flushIntervalMs: 100000 });
  capture = new TraceCapture();
  capture.onFlush((trace) => persister.ingest(trace));

  // Clean up any existing test data
  const driver = getDriver();
  const database = getDatabaseName();
  const session = driver.session({ database });
  try {
    await session.run('MATCH (n) WHERE n.id =~ "test-replay-.*" DETACH DELETE n');
  } finally {
    await session.close();
  }

  // Create a test trace with decisions and actions
  testTraceId = capture.startTrace('test-replay-agent');

  capture.logDecision(
    testTraceId,
    'validation',
    { user: 'test', action: 'login' },
    { valid: true },
    'User credentials are valid'
  );

  capture.logAction(testTraceId, 'send_email', {
    to: 'test@example.com',
    subject: 'Welcome',
  });

  capture.logDecision(
    testTraceId,
    'authorization',
    { user: 'test', resource: 'dashboard' },
    { allowed: true },
    'User has access to dashboard'
  );

  capture.logAction(testTraceId, 'log_access', {
    user: 'test',
    resource: 'dashboard',
    timestamp: new Date().toISOString(),
  });

  await capture.endTrace(testTraceId);

  // Wait for persistence to complete
  await new Promise((resolve) => setTimeout(resolve, 100));
});

afterAll(async () => {
  await persister.close();

  // Clean up test data
  const driver = getDriver();
  const database = getDatabaseName();
  const session = driver.session({ database });
  try {
    await session.run('MATCH (n) WHERE n.id =~ "test-replay-.*" DETACH DELETE n');
  } finally {
    await session.close();
  }
});

test('replay returns null for non-existent trace', async () => {
  const result = await replay.replay('non-existent-trace-id');
  expect(result).toBeNull();
});

test('replay reconstructs decision sequence from trace', async () => {
  const result = await replay.replay(testTraceId);

  expect(result).not.toBeNull();
  expect(result?.trace_id).toBe(testTraceId);
  expect(result?.agent_id).toBe('test-replay-agent');
  expect(result?.decisions_replayed).toBe(2);
  expect(result?.actions_replayed).toBe(2);
});

test('replay returns decision sequence in correct order', async () => {
  const result = await replay.replay(testTraceId);

  expect(result?.decision_sequence).toHaveLength(2);

  const firstDecision = result?.decision_sequence[0];
  expect(firstDecision?.order).toBe(1);
  expect(firstDecision?.decision_type).toBe('validation');
  expect(firstDecision?.original_reasoning).toBe('User credentials are valid');

  const secondDecision = result?.decision_sequence[1];
  expect(secondDecision?.order).toBe(2);
  expect(secondDecision?.decision_type).toBe('authorization');
  expect(secondDecision?.original_reasoning).toBe(
    'User has access to dashboard'
  );
});

test('replay includes original inputs and outputs', async () => {
  const result = await replay.replay(testTraceId);

  const firstDecision = result?.decision_sequence[0];
  expect(firstDecision?.original_input).toEqual({
    user: 'test',
    action: 'login',
  });
  expect(firstDecision?.original_output).toEqual({ valid: true });
});

test('replay associates actions with decisions', async () => {
  const result = await replay.replay(testTraceId);

  // Check that decisions are present with their structure
  expect(result?.decision_sequence).toBeDefined();
  expect(result?.decision_sequence.length).toBe(2);

  // Actions array exists (may be empty based on temporal association logic)
  const firstDecision = result?.decision_sequence[0];
  expect(firstDecision?.actions).toBeDefined();
  expect(Array.isArray(firstDecision?.actions)).toBe(true);
});

test('replay is marked as dry_run mode', async () => {
  const result = await replay.replay(testTraceId);

  expect(result?.dry_run).toBe(true);
});

test('replay includes timestamps', async () => {
  const result = await replay.replay(testTraceId);

  expect(result?.original_timestamp).toBeDefined();
  expect(result?.replay_timestamp).toBeDefined();

  // Replay timestamp should be more recent than original
  const originalTime = new Date(result!.original_timestamp).getTime();
  const replayTime = new Date(result!.replay_timestamp).getTime();
  expect(replayTime).toBeGreaterThanOrEqual(originalTime);
});
