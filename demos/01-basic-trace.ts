/**
 * Basic Trace Capture Demo
 *
 * This demo shows the fundamentals of using context-graph to capture
 * agent decision traces. We'll create a simple 2-3 decision workflow
 * and demonstrate the core API methods.
 */

import { traceCapture } from '../src/trace/index.ts';
import { cleanup } from '../src/db/connection.ts';

async function runBasicTraceDemo() {
  console.log('=== Basic Trace Capture Demo ===\n');

  // Step 1: Start a new trace session
  // This initializes a buffer to collect all decisions and actions for this workflow
  const trace_id = traceCapture.startTrace('demo-agent-001');
  console.log(`✓ Trace started with ID: ${trace_id}\n`);

  // Step 2: Log first decision - validating input
  // Each decision captures: what was decided, the input data, output, and reasoning
  console.log('Decision 1: Validating user input...');
  traceCapture.logDecision(
    trace_id,
    'input_validation',
    { username: 'alice', age: 25 },
    { valid: true, errors: [] },
    'Username format correct, age within acceptable range (18-120)'
  );
  console.log('  ✓ Input validated successfully\n');

  // Step 3: Log an action - fetching data
  // Actions are operations performed as a result of decisions
  console.log('Action 1: Fetching user profile...');
  traceCapture.logAction(
    trace_id,
    'database_query',
    { query: 'SELECT * FROM users WHERE username = ?', params: ['alice'] }
  );
  console.log('  ✓ Profile fetched from database\n');

  // Step 4: Log second decision - authorization check
  console.log('Decision 2: Checking user permissions...');
  traceCapture.logDecision(
    trace_id,
    'authorization',
    { user_id: 'alice', resource: 'admin_panel', required_role: 'admin' },
    { authorized: false, granted_roles: ['user', 'viewer'] },
    'User lacks admin role, only has user and viewer roles'
  );
  console.log('  ✓ Authorization denied - missing admin role\n');

  // Step 5: Log third decision - fallback action
  console.log('Decision 3: Determining fallback response...');
  traceCapture.logDecision(
    trace_id,
    'error_handling',
    { error_type: 'unauthorized', user_context: { authenticated: true } },
    { action: 'redirect', destination: '/dashboard', show_message: true },
    'Authenticated user without permission should be redirected to their dashboard'
  );
  console.log('  ✓ Fallback action determined\n');

  // Step 6: Log final action
  console.log('Action 2: Redirecting user...');
  traceCapture.logAction(
    trace_id,
    'http_redirect',
    { status_code: 302, location: '/dashboard', message: 'Access denied' }
  );
  console.log('  ✓ User redirected\n');

  // Step 7: End the trace session
  // This flushes the trace data to the persistence layer (database)
  console.log('Ending trace and flushing to persistence layer...');
  await traceCapture.endTrace(trace_id);
  console.log('  ✓ Trace completed and persisted\n');

  console.log('=== Demo Complete ===');
  console.log(`\nTrace ID for further exploration: ${trace_id}`);
  console.log('This trace is now queryable for precedent analysis and debugging.');

  // Cleanup resources to allow script to exit
  await cleanup();
}

// Run the demo
runBasicTraceDemo().catch((error) => {
  console.error('Demo failed:', error);
  process.exit(1);
});
