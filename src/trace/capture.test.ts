import { test, expect, beforeEach } from 'bun:test';
import { TraceCapture, type TraceData } from './capture.ts';

let capture: TraceCapture;

beforeEach(() => {
  capture = new TraceCapture();
});

test('startTrace returns trace_id', () => {
  const trace_id = capture.startTrace('agent-1');
  expect(trace_id).toBeDefined();
  expect(typeof trace_id).toBe('string');
  expect(trace_id.length).toBeGreaterThan(0);
});

test('logDecision captures decision data', async () => {
  const trace_id = capture.startTrace('agent-1');

  let flushedTrace: TraceData | undefined;
  capture.onFlush(async (trace) => {
    flushedTrace = trace;
  });

  capture.logDecision(
    trace_id,
    'approval',
    { request: 'test' },
    { approved: true },
    'meets criteria'
  );

  await capture.endTrace(trace_id);

  // Wait for async flush
  await Bun.sleep(10);

  expect(flushedTrace).toBeDefined();
  expect(flushedTrace!.agent_id).toBe('agent-1');
  expect(flushedTrace!.decisions.length).toBe(1);
  expect(flushedTrace!.decisions[0]?.decision_type).toBe('approval');
  expect(flushedTrace!.decisions[0]?.reasoning).toBe('meets criteria');
});

test('logAction captures action data', async () => {
  const trace_id = capture.startTrace('agent-2');

  let flushedTrace: TraceData | undefined;
  capture.onFlush(async (trace) => {
    flushedTrace = trace;
  });

  capture.logAction(trace_id, 'send_email', { to: 'test@example.com' });

  await capture.endTrace(trace_id);

  // Wait for async flush
  await Bun.sleep(10);

  expect(flushedTrace).toBeDefined();
  expect(flushedTrace!.actions.length).toBe(1);
  expect(flushedTrace!.actions[0]?.action_type).toBe('send_email');
  expect(flushedTrace!.actions[0]?.data.to).toBe('test@example.com');
});

test('endTrace flushes and removes from buffer', async () => {
  const trace_id = capture.startTrace('agent-3');

  expect(capture.getBufferSize()).toBe(1);

  await capture.endTrace(trace_id);

  expect(capture.getBufferSize()).toBe(0);
});

test('multiple traces can be active simultaneously', () => {
  const trace1 = capture.startTrace('agent-1');
  const trace2 = capture.startTrace('agent-2');

  expect(capture.getBufferSize()).toBe(2);
  expect(trace1).not.toBe(trace2);

  capture.logDecision(trace1, 'type1', {}, {}, 'reason1');
  capture.logDecision(trace2, 'type2', {}, {}, 'reason2');

  expect(capture.getBufferSize()).toBe(2);
});

test('logDecision on non-existent trace logs error', () => {
  const consoleSpy = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => {
    consoleSpy.push(args);
  };

  capture.logDecision('invalid-id', 'test', {}, {}, 'reason');

  console.error = originalError;

  expect(consoleSpy.length).toBe(1);
});

test('onFlush handles errors gracefully', async () => {
  const trace_id = capture.startTrace('agent-4');

  // Suppress expected error output
  const originalConsoleError = console.error;
  let errorLogged = false;
  console.error = (...args: any[]) => {
    if (String(args[0]).includes('Trace flush callback failed')) {
      errorLogged = true;
    } else {
      originalConsoleError(...args);
    }
  };

  try {
    capture.onFlush(async () => {
      throw new Error('Test error');
    });

    let successCallbackCalled = false;
    capture.onFlush(async () => {
      successCallbackCalled = true;
    });

    await capture.endTrace(trace_id);

    // Wait for async operations
    await Bun.sleep(10);

    // Verify error was logged
    expect(errorLogged).toBe(true);

    // Second callback should still run despite first failing
    expect(successCallbackCalled).toBe(true);
  } finally {
    console.error = originalConsoleError;
  }
});

test('timestamps are captured correctly', async () => {
  const beforeStart = new Date();
  const trace_id = capture.startTrace('agent-5');

  let flushedTrace: TraceData | undefined;
  capture.onFlush(async (trace) => {
    flushedTrace = trace;
  });

  capture.logDecision(trace_id, 'test', {}, {}, 'reason');

  await capture.endTrace(trace_id);
  await Bun.sleep(10);

  const afterEnd = new Date();

  expect(flushedTrace).toBeDefined();
  expect(flushedTrace!.timestamp.getTime()).toBeGreaterThanOrEqual(
    beforeStart.getTime()
  );
  expect(flushedTrace!.timestamp.getTime()).toBeLessThanOrEqual(
    afterEnd.getTime()
  );
  expect(flushedTrace!.decisions[0]?.timestamp).toBeDefined();
});
