/**
 * Querying Traces for Precedent Demo
 *
 * This demo shows how agents can query historical traces to find precedent
 * for consistent decision-making. We simulate a discount approval workflow
 * where the agent learns from past similar decisions.
 *
 * This demonstrates:
 * - Creating multiple traces with variations
 * - Querying for traces with specific decision patterns
 * - Extracting precedent from similar past decisions
 * - Using precedent to inform new decisions
 * - Maintaining consistency across agent decisions
 */

import { traceCapture, tracePersister } from '../src/trace/index.ts';
import { traceQueries } from '../src/api/queries.ts';
import { cleanup } from '../src/db/connection.ts';

// Data structures
interface DiscountRequest {
  request_id: string;
  customer_id: string;
  customer_type: 'standard' | 'vip' | 'enterprise';
  order_value: number;
  discount_requested: number;
  reason: string;
}

interface Customer {
  customer_id: string;
  name: string;
  type: 'standard' | 'vip' | 'enterprise';
  lifetime_value: number;
  account_age_months: number;
  order_count: number;
}

async function createHistoricalTrace(
  customer: Customer,
  discountPercent: number,
  orderValue: number,
  approved: boolean,
  reason: string
) {
  const trace_id = traceCapture.startTrace('discount-approval-agent');

  traceCapture.logDecision(
    trace_id,
    'discount_approval',
    {
      customer_id: customer.customer_id,
      customer_type: customer.type,
      customer_lifetime_value: customer.lifetime_value,
      account_age_months: customer.account_age_months,
      order_count: customer.order_count,
      order_value: orderValue,
      discount_requested: discountPercent,
    },
    {
      approved,
      discount_percent: discountPercent,
      discount_amount: (orderValue * discountPercent) / 100,
      final_value: orderValue * (1 - discountPercent / 100),
    },
    reason
  );

  traceCapture.logAction(trace_id, 'discount_notification', {
    customer_id: customer.customer_id,
    approved,
    discount_percent: discountPercent,
  });

  await traceCapture.endTrace(trace_id);
  return trace_id;
}

async function runQueryPrecedentDemo() {
  console.log('=== Querying Traces for Precedent Demo ===\n');

  // === STEP 1: Create Historical Traces ===
  console.log('--- Step 1: Creating Historical Discount Decisions ---\n');

  // Historical customer profiles
  const historicalCustomers: Customer[] = [
    {
      customer_id: 'CUST-001',
      name: 'Alice Johnson',
      type: 'vip',
      lifetime_value: 50000,
      account_age_months: 24,
      order_count: 45,
    },
    {
      customer_id: 'CUST-002',
      name: 'Bob Smith',
      type: 'vip',
      lifetime_value: 75000,
      account_age_months: 36,
      order_count: 62,
    },
    {
      customer_id: 'CUST-003',
      name: 'Carol White',
      type: 'vip',
      lifetime_value: 60000,
      account_age_months: 18,
      order_count: 38,
    },
    {
      customer_id: 'CUST-004',
      name: 'David Lee',
      type: 'enterprise',
      lifetime_value: 250000,
      account_age_months: 48,
      order_count: 120,
    },
    {
      customer_id: 'CUST-005',
      name: 'Eva Martinez',
      type: 'standard',
      lifetime_value: 5000,
      account_age_months: 6,
      order_count: 8,
    },
    {
      customer_id: 'CUST-006',
      name: 'Frank Brown',
      type: 'vip',
      lifetime_value: 45000,
      account_age_months: 20,
      order_count: 35,
    },
  ];

  // Create historical traces with various discount scenarios
  const historicalTraces: string[] = [];

  console.log('Creating historical discount decisions...');

  // VIP customer - 18% discount approved
  let trace_id = await createHistoricalTrace(
    historicalCustomers[0]!,
    18,
    5000,
    true,
    'VIP customer with 24-month history and $50K lifetime value. 18% discount approved for large order.'
  );
  historicalTraces.push(trace_id);
  console.log(
    `  ✓ Trace 1: ${historicalCustomers[0]!.name} (VIP) - 18% discount APPROVED on $5,000 order`
  );

  // VIP customer - 20% discount approved
  trace_id = await createHistoricalTrace(
    historicalCustomers[1]!,
    20,
    8000,
    true,
    'VIP customer with 36-month history and $75K lifetime value. 20% discount approved for premium relationship.'
  );
  historicalTraces.push(trace_id);
  console.log(
    `  ✓ Trace 2: ${historicalCustomers[1]!.name} (VIP) - 20% discount APPROVED on $8,000 order`
  );

  // VIP customer - 16% discount approved
  trace_id = await createHistoricalTrace(
    historicalCustomers[2]!,
    16,
    3500,
    true,
    'VIP customer with 18-month history and $60K lifetime value. 16% discount approved within VIP policy.'
  );
  historicalTraces.push(trace_id);
  console.log(
    `  ✓ Trace 3: ${historicalCustomers[2]!.name} (VIP) - 16% discount APPROVED on $3,500 order`
  );

  // Enterprise customer - 25% discount approved
  trace_id = await createHistoricalTrace(
    historicalCustomers[3]!,
    25,
    15000,
    true,
    'Enterprise customer with 48-month history and $250K lifetime value. 25% discount approved for strategic account.'
  );
  historicalTraces.push(trace_id);
  console.log(
    `  ✓ Trace 4: ${historicalCustomers[3]!.name} (Enterprise) - 25% discount APPROVED on $15,000 order`
  );

  // Standard customer - 10% discount rejected
  trace_id = await createHistoricalTrace(
    historicalCustomers[4]!,
    10,
    500,
    false,
    'Standard customer with only 6-month history and $5K lifetime value. 10% discount exceeds standard customer policy (max 5%).'
  );
  historicalTraces.push(trace_id);
  console.log(
    `  ✓ Trace 5: ${historicalCustomers[4]!.name} (Standard) - 10% discount REJECTED on $500 order`
  );

  // VIP customer - 15% discount approved
  trace_id = await createHistoricalTrace(
    historicalCustomers[5]!,
    15,
    4200,
    true,
    'VIP customer with 20-month history and $45K lifetime value. 15% discount approved within standard VIP threshold.'
  );
  historicalTraces.push(trace_id);
  console.log(
    `  ✓ Trace 6: ${historicalCustomers[5]!.name} (VIP) - 15% discount APPROVED on $4,200 order\n`
  );

  // Flush all traces to database
  await tracePersister.flush();
  await new Promise((resolve) => setTimeout(resolve, 1000));

  console.log(`✓ Created ${historicalTraces.length} historical traces\n`);

  // === STEP 2: Query for Precedent ===
  console.log('--- Step 2: Querying for Similar Decisions ---\n');

  // Get all traces from discount approval agent
  console.log('Querying all discount approval traces...');
  const allTraces = await traceQueries.getAgentTraces('discount-approval-agent', 50);
  console.log(`  ✓ Retrieved ${allTraces.length} traces from discount-approval-agent\n`);

  // Filter for approved VIP discounts >= 15%
  console.log('Analyzing precedent: VIP customers with discounts >= 15%...');
  const vipApprovals = allTraces.filter((trace) => {
    const discountDecision = trace.decisions.find((d) => d.decision_type === 'discount_approval');
    if (!discountDecision) return false;

    const customerType = discountDecision.input_data.customer_type;
    const discountPercent = discountDecision.input_data.discount_requested as number;
    const approved = discountDecision.output_data.approved;

    return customerType === 'vip' && discountPercent >= 15 && approved;
  });

  console.log(`  ✓ Found ${vipApprovals.length} precedent cases:\n`);

  // Show precedent details
  for (const trace of vipApprovals) {
    const decision = trace.decisions.find((d) => d.decision_type === 'discount_approval');
    if (!decision) continue;

    const customerId = decision.input_data.customer_id;
    const customerType = decision.input_data.customer_type;
    const lifetimeValue = decision.input_data.customer_lifetime_value as number;
    const accountAge = decision.input_data.account_age_months as number;
    const discountPercent = decision.input_data.discount_requested as number;
    const orderValue = decision.input_data.order_value as number;

    console.log(`    • Customer ${customerId} (${customerType})`);
    console.log(`      - Lifetime Value: $${lifetimeValue.toLocaleString()}`);
    console.log(`      - Account Age: ${accountAge} months`);
    console.log(`      - Discount: ${discountPercent}% on $${orderValue.toLocaleString()} order`);
    console.log(`      - Reasoning: ${decision.reasoning.substring(0, 80)}...`);
    console.log('');
  }

  // Calculate precedent statistics
  const vipDiscounts = vipApprovals.map((trace) => {
    const decision = trace.decisions.find((d) => d.decision_type === 'discount_approval');
    return decision?.input_data.discount_requested as number;
  });

  const avgDiscount = vipDiscounts.reduce((a, b) => a + b, 0) / vipDiscounts.length;
  const maxDiscount = Math.max(...vipDiscounts);
  const minDiscount = Math.min(...vipDiscounts);

  console.log('  Precedent Statistics for VIP Customers (>= 15% discount):');
  console.log(`    - Average Discount: ${avgDiscount.toFixed(1)}%`);
  console.log(`    - Min Discount: ${minDiscount}%`);
  console.log(`    - Max Discount: ${maxDiscount}%`);
  console.log(`    - Approval Rate: 100% (${vipApprovals.length}/${vipApprovals.length})\n`);

  // === STEP 3: Apply Precedent to New Decision ===
  console.log('--- Step 3: Applying Precedent to New Decision ---\n');

  // New discount request
  const newCustomer: Customer = {
    customer_id: 'CUST-007',
    name: 'Grace Wilson',
    type: 'vip',
    lifetime_value: 55000,
    account_age_months: 22,
    order_count: 42,
  };

  const newRequest: DiscountRequest = {
    request_id: 'REQ-1234',
    customer_id: newCustomer.customer_id,
    customer_type: newCustomer.type,
    order_value: 6000,
    discount_requested: 17,
    reason: 'bulk_order',
  };

  console.log(`New discount request received:`);
  console.log(`  Customer: ${newCustomer.name} (${newCustomer.type})`);
  console.log(`  Lifetime Value: $${newCustomer.lifetime_value.toLocaleString()}`);
  console.log(`  Account Age: ${newCustomer.account_age_months} months`);
  console.log(`  Order Count: ${newCustomer.order_count}`);
  console.log(`  Order Value: $${newRequest.order_value.toLocaleString()}`);
  console.log(`  Discount Requested: ${newRequest.discount_requested}%\n`);

  // Start new trace with precedent analysis
  const new_trace_id = traceCapture.startTrace('discount-approval-agent');

  // Decision 1: Query precedent
  console.log('Decision 1: Analyzing precedent...');
  traceCapture.logDecision(
    new_trace_id,
    'precedent_analysis',
    {
      request_id: newRequest.request_id,
      customer_id: newCustomer.customer_id,
      customer_type: newCustomer.type,
      query_criteria: {
        customer_type: 'vip',
        min_discount: 15,
        approved_only: true,
      },
    },
    {
      precedent_cases_found: vipApprovals.length,
      avg_precedent_discount: avgDiscount.toFixed(1),
      min_precedent_discount: minDiscount,
      max_precedent_discount: maxDiscount,
      precedent_approval_rate: 100,
      requested_discount: newRequest.discount_requested,
      within_precedent_range: newRequest.discount_requested <= maxDiscount,
    },
    `Found ${vipApprovals.length} precedent cases for VIP customers with 15%+ discounts. ` +
      `Historical range: ${minDiscount}%-${maxDiscount}% (avg ${avgDiscount.toFixed(1)}%). ` +
      `Requested ${newRequest.discount_requested}% is within precedent range.`
  );
  console.log(`  ✓ Found ${vipApprovals.length} relevant precedent cases`);
  console.log(`  ✓ Requested discount (${newRequest.discount_requested}%) within historical range\n`);

  // Decision 2: Apply precedent to make decision
  console.log('Decision 2: Making approval decision based on precedent...');

  // Decision logic based on precedent
  const withinPrecedentRange = newRequest.discount_requested <= maxDiscount;
  const customerQualifies =
    newCustomer.type === 'vip' &&
    newCustomer.lifetime_value >= 40000 &&
    newCustomer.account_age_months >= 12;

  const approved = withinPrecedentRange && customerQualifies;

  traceCapture.logDecision(
    new_trace_id,
    'discount_approval',
    {
      request_id: newRequest.request_id,
      customer_id: newCustomer.customer_id,
      customer_type: newCustomer.type,
      customer_lifetime_value: newCustomer.lifetime_value,
      account_age_months: newCustomer.account_age_months,
      order_count: newCustomer.order_count,
      order_value: newRequest.order_value,
      discount_requested: newRequest.discount_requested,
      precedent_applied: true,
      precedent_cases: vipApprovals.length,
      precedent_max: maxDiscount,
    },
    {
      approved,
      discount_percent: newRequest.discount_requested,
      discount_amount: (newRequest.order_value * newRequest.discount_requested) / 100,
      final_value: newRequest.order_value * (1 - newRequest.discount_requested / 100),
      confidence: 'high',
      precedent_aligned: true,
    },
    approved
      ? `Discount approved based on precedent. Customer profile (${newCustomer.type}, ` +
          `$${newCustomer.lifetime_value.toLocaleString()} LTV, ${newCustomer.account_age_months} months) ` +
          `matches ${vipApprovals.length} similar historical approvals. ${newRequest.discount_requested}% ` +
          `discount is within established range (${minDiscount}%-${maxDiscount}%).`
      : `Discount rejected. Does not meet precedent criteria.`
  );

  console.log(`  ✓ Decision: ${approved ? 'APPROVED' : 'REJECTED'}`);
  console.log(`  ✓ Confidence: HIGH (based on ${vipApprovals.length} precedent cases)`);
  console.log(`  ✓ Discount Amount: $${((newRequest.order_value * newRequest.discount_requested) / 100).toFixed(2)}`);
  console.log(`  ✓ Final Value: $${(newRequest.order_value * (1 - newRequest.discount_requested / 100)).toFixed(2)}\n`);

  // Log action
  traceCapture.logAction(new_trace_id, 'discount_notification', {
    customer_id: newCustomer.customer_id,
    approved,
    discount_percent: newRequest.discount_requested,
    precedent_based: true,
  });

  await traceCapture.endTrace(new_trace_id);
  await tracePersister.flush();

  console.log('=== Demo Complete ===\n');
  console.log('Key Takeaways:');
  console.log(`  • Created ${historicalTraces.length} historical discount decision traces`);
  console.log(`  • Queried and found ${vipApprovals.length} relevant precedent cases for VIP customers`);
  console.log(
    `  • Established precedent range: ${minDiscount}%-${maxDiscount}% (avg ${avgDiscount.toFixed(1)}%)`
  );
  console.log(
    `  • Applied precedent to approve ${newRequest.discount_requested}% discount for ${newCustomer.name}`
  );
  console.log('  • Decision made with HIGH confidence based on consistent historical patterns\n');

  console.log('Precedent Query Benefits:');
  console.log('  - Ensures consistency across similar decisions');
  console.log('  - Provides confidence through historical validation');
  console.log('  - Reduces arbitrary decision-making');
  console.log('  - Creates institutional knowledge that persists');
  console.log('  - Enables agents to learn from past decisions\n');

  console.log(`New trace ID: ${new_trace_id}`);

  // Cleanup resources to allow script to exit
  await cleanup();
}

// Run the demo
runQueryPrecedentDemo().catch((error) => {
  console.error('Demo failed:', error);
  process.exit(1);
});
