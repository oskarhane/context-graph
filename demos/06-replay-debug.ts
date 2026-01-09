/**
 * Trace Replay Demo
 *
 * This demo shows how to replay and analyze past traces for debugging
 * agent behavior. We'll create a trace, then replay it step-by-step
 * to inspect decisions and verify expected outcomes.
 */

import { traceCapture } from '../src/trace/index.ts';
import { traceReplay } from '../src/trace/replay.ts';
import { cleanup } from '../src/db/connection.ts';

async function runReplayDemo() {
  console.log('=== Trace Replay & Debug Demo ===\n');

  // ========================================
  // PART 1: Create Original Trace
  // ========================================
  console.log('--- PART 1: Creating Original Trace ---\n');

  const trace_id = traceCapture.startTrace('payment-processor-v2');
  console.log(`✓ Trace started: ${trace_id}\n`);

  // Simulate payment processing workflow
  console.log('Processing payment for order #12345...\n');

  // Decision 1: Validate payment method
  console.log('Decision 1: Validating payment method');
  traceCapture.logDecision(
    trace_id,
    'payment_validation',
    {
      method: 'credit_card',
      card_number: '****1234',
      amount: 299.99
    },
    {
      valid: true,
      card_type: 'visa',
      issuer_country: 'US'
    },
    'Card format valid, issuer recognized, amount within single transaction limit'
  );
  console.log('  ✓ Payment method validated\n');

  traceCapture.logAction(
    trace_id,
    'log_validation',
    { result: 'success', validation_time_ms: 45 }
  );

  // Decision 2: Fraud check
  console.log('Decision 2: Running fraud detection');
  traceCapture.logDecision(
    trace_id,
    'fraud_check',
    {
      customer_id: 'cust_789',
      amount: 299.99,
      ip_address: '192.168.1.1',
      device_fingerprint: 'dev_abc123'
    },
    {
      risk_score: 0.15,
      flagged: false,
      factors: ['known_device', 'typical_amount', 'home_ip']
    },
    'Low risk score (0.15), recognized device, amount typical for customer, IP matches billing address'
  );
  console.log('  ✓ Fraud check passed\n');

  traceCapture.logAction(
    trace_id,
    'update_fraud_score',
    { customer_id: 'cust_789', new_score: 0.15 }
  );

  // Decision 3: Authorization
  console.log('Decision 3: Authorizing payment');
  traceCapture.logDecision(
    trace_id,
    'payment_authorization',
    {
      amount: 299.99,
      currency: 'USD',
      merchant_id: 'merch_456'
    },
    {
      authorized: true,
      auth_code: 'AUTH_XYZ789',
      available_credit: 5000.00
    },
    'Sufficient credit available ($5000), merchant verified, authorization approved'
  );
  console.log('  ✓ Payment authorized\n');

  traceCapture.logAction(
    trace_id,
    'capture_payment',
    { auth_code: 'AUTH_XYZ789', amount: 299.99, status: 'captured' }
  );

  // End trace and persist
  await traceCapture.endTrace(trace_id);
  console.log('✓ Trace completed and persisted\n');

  // Wait for persistence to complete (persister has 5s flush interval)
  console.log('Waiting for persistence to complete...');
  await new Promise((resolve) => setTimeout(resolve, 5500));
  console.log('✓ Persistence complete\n');

  // ========================================
  // PART 2: Replay and Analyze
  // ========================================
  console.log('\n--- PART 2: Replaying Trace for Analysis ---\n');

  const replayResult = await traceReplay.replay(trace_id);

  if (!replayResult) {
    console.error('❌ Failed to replay trace - trace not found');
    process.exit(1);
  }

  console.log('Replay Summary:');
  console.log(`  Trace ID: ${replayResult.trace_id}`);
  console.log(`  Agent: ${replayResult.agent_id}`);
  console.log(`  Original Timestamp: ${replayResult.original_timestamp}`);
  console.log(`  Replay Timestamp: ${replayResult.replay_timestamp}`);
  console.log(`  Decisions Replayed: ${replayResult.decisions_replayed}`);
  console.log(`  Actions Replayed: ${replayResult.actions_replayed}`);
  console.log(`  Dry Run Mode: ${replayResult.dry_run}`);
  console.log(`  Divergences Found: ${replayResult.divergences.length}\n`);

  // ========================================
  // PART 3: Step-by-Step Inspection
  // ========================================
  console.log('--- PART 3: Inspecting Decision Sequence ---\n');

  for (const decision of replayResult.decision_sequence) {
    console.log(`Decision ${decision.order}: ${decision.decision_type}`);
    console.log(`  Timestamp: ${decision.timestamp}`);
    console.log(`  Input:`, decision.original_input);
    console.log(`  Output:`, decision.original_output);
    console.log(`  Reasoning: ${decision.original_reasoning}`);
    console.log(`  Actions: ${decision.actions.length} action(s)`);

    for (const action of decision.actions) {
      console.log(`    - ${action.action_type}:`, action.original_data);
    }
    console.log('');
  }

  // ========================================
  // PART 4: Verification Against Expected Behavior
  // ========================================
  console.log('--- PART 4: Verification Checks ---\n');

  const checks = {
    payment_validated: false,
    fraud_check_performed: false,
    payment_authorized: false,
    low_risk_score: false,
    sufficient_credit: false,
  };

  // Verify expected decisions exist
  for (const decision of replayResult.decision_sequence) {
    if (decision.decision_type === 'payment_validation') {
      checks.payment_validated = decision.original_output.valid === true;
    }
    if (decision.decision_type === 'fraud_check') {
      checks.fraud_check_performed = true;
      const riskScore = decision.original_output.risk_score as number;
      checks.low_risk_score = riskScore < 0.3;
    }
    if (decision.decision_type === 'payment_authorization') {
      checks.payment_authorized = decision.original_output.authorized === true;
      const availableCredit = decision.original_output.available_credit as number;
      const amount = decision.original_input.amount as number;
      checks.sufficient_credit = availableCredit >= amount;
    }
  }

  console.log('Verification Results:');
  console.log(`  ✓ Payment validated: ${checks.payment_validated ? '✓ PASS' : '✗ FAIL'}`);
  console.log(`  ✓ Fraud check performed: ${checks.fraud_check_performed ? '✓ PASS' : '✗ FAIL'}`);
  console.log(`  ✓ Low risk score (<0.3): ${checks.low_risk_score ? '✓ PASS' : '✗ FAIL'}`);
  console.log(`  ✓ Payment authorized: ${checks.payment_authorized ? '✓ PASS' : '✗ FAIL'}`);
  console.log(`  ✓ Sufficient credit: ${checks.sufficient_credit ? '✓ PASS' : '✗ FAIL'}\n`);

  const allPassed = Object.values(checks).every(check => check === true);

  if (allPassed) {
    console.log('✓ All verification checks PASSED');
  } else {
    console.log('✗ Some verification checks FAILED');
  }

  // ========================================
  // PART 5: Use Case Examples
  // ========================================
  console.log('\n--- PART 5: Debugging Use Cases ---\n');

  console.log('Common debugging scenarios with replay:\n');
  console.log('1. Audit Trail: Review why payment was authorized/declined');
  console.log('   → Check fraud_check decision reasoning and risk_score\n');

  console.log('2. Bug Investigation: Why did agent skip a step?');
  console.log('   → Verify decision_sequence contains expected decision types\n');

  console.log('3. Regression Testing: Did logic change break expected behavior?');
  console.log('   → Compare original_output against expected values\n');

  console.log('4. Performance Analysis: Which decision took longest?');
  console.log('   → Analyze timestamp deltas between decisions\n');

  console.log('=== Demo Complete ===');
  console.log(`\nReplay allows inspection of ${replayResult.decisions_replayed} decisions without re-executing`);
  console.log('Useful for debugging, auditing, and regression testing agent behavior');

  // Cleanup resources to allow script to exit
  await cleanup();
}

// Run the demo
runReplayDemo().catch((error) => {
  console.error('Demo failed:', error);
  process.exit(1);
});
