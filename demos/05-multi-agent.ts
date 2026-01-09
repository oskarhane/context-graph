/**
 * Multi-Agent Coordination Demo
 *
 * This demo shows how traces capture coordination between multiple agents.
 * We simulate a contract approval workflow where three agents coordinate:
 * 1. Sales Agent - Initial contract review and pricing
 * 2. Finance Agent - Budget approval and payment terms
 * 3. Legal Agent - Contract compliance and final approval
 *
 * This demonstrates:
 * - Multiple agents working on the same business process
 * - Agents querying previous traces for precedent
 * - Passing context between agents via trace_id references
 * - Coordination patterns in multi-agent systems
 */

import { traceCapture, tracePersister } from '../src/trace/index.ts';
import { traceQueries } from '../src/api/queries.ts';
import { cleanup } from '../src/db/connection.ts';

// Shared data structures
interface Contract {
  contract_id: string;
  client_name: string;
  deal_value: number;
  contract_type: string;
  duration_months: number;
  payment_terms: string;
  special_clauses: string[];
}

interface ClientProfile {
  client_id: string;
  name: string;
  industry: string;
  credit_rating: string;
  previous_contracts: number;
  total_revenue: number;
}

async function runMultiAgentDemo() {
  console.log('=== Multi-Agent Coordination Demo ===\n');

  // Sample contract proposal
  const contract: Contract = {
    contract_id: 'CNT-2024-1234',
    client_name: 'Acme Corp',
    deal_value: 250000,
    contract_type: 'enterprise_saas',
    duration_months: 24,
    payment_terms: 'net_30',
    special_clauses: ['custom_integration', 'dedicated_support', '15_percent_discount'],
  };

  const client: ClientProfile = {
    client_id: 'CLIENT-5678',
    name: 'Acme Corp',
    industry: 'manufacturing',
    credit_rating: 'A-',
    previous_contracts: 2,
    total_revenue: 180000,
  };

  console.log(`Processing contract ${contract.contract_id} for ${client.name}`);
  console.log(`Deal value: $${contract.deal_value.toLocaleString()}\n`);

  // === AGENT 1: SALES AGENT ===
  console.log('--- Agent 1: Sales Agent ---');
  const sales_trace_id = traceCapture.startTrace('sales-agent');
  console.log(`✓ Sales agent started trace: ${sales_trace_id}\n`);

  // Decision 1: Client qualification
  console.log('Decision 1: Qualifying client...');
  const isQualified = client.credit_rating.startsWith('A') || client.previous_contracts > 0;

  traceCapture.logDecision(
    sales_trace_id,
    'client_qualification',
    {
      contract_id: contract.contract_id,
      client_id: client.client_id,
      client_profile: {
        credit_rating: client.credit_rating,
        previous_contracts: client.previous_contracts,
        total_revenue: client.total_revenue,
      },
    },
    {
      qualified: isQualified,
      reason: isQualified ? 'existing_client_with_good_credit' : 'qualification_failed',
      proceed_to_finance: isQualified,
    },
    isQualified
      ? `Client qualified: ${client.previous_contracts} previous contracts, ${client.credit_rating} credit rating`
      : 'Client does not meet minimum qualification criteria'
  );
  console.log(`  ✓ Client qualified: ${isQualified}\n`);

  // Decision 2: Pricing approval
  console.log('Decision 2: Reviewing pricing and discount...');
  const discountPercent = 15;
  const standardPrice = contract.deal_value / (1 - discountPercent / 100);
  const discountAmount = standardPrice - contract.deal_value;

  traceCapture.logDecision(
    sales_trace_id,
    'pricing_approval',
    {
      contract_id: contract.contract_id,
      standard_price: standardPrice.toFixed(2),
      discount_percent: discountPercent,
      discount_amount: discountAmount.toFixed(2),
      final_value: contract.deal_value,
      client_history: {
        previous_contracts: client.previous_contracts,
        total_revenue: client.total_revenue,
      },
    },
    {
      approved: true,
      requires_finance_approval: discountPercent >= 10,
      final_value: contract.deal_value,
    },
    `15% discount approved for existing client with ${client.previous_contracts} contracts. Requires finance approval due to discount > 10%`
  );
  console.log('  ✓ Pricing approved, flagged for finance review due to 15% discount\n');

  // Action: Handoff to finance
  console.log('Action 1: Preparing handoff to finance agent...');
  traceCapture.logAction(sales_trace_id, 'agent_handoff', {
    from_agent: 'sales-agent',
    to_agent: 'finance-agent',
    contract_id: contract.contract_id,
    handoff_reason: 'discount_approval_required',
    context_trace_id: sales_trace_id,
  });
  console.log('  ✓ Handoff prepared\n');

  await traceCapture.endTrace(sales_trace_id);
  console.log(`✓ Sales agent completed trace: ${sales_trace_id}\n`);

  // Wait for persistence
  await tracePersister.flush();
  await new Promise((resolve) => setTimeout(resolve, 500));

  // === AGENT 2: FINANCE AGENT ===
  console.log('--- Agent 2: Finance Agent ---');
  const finance_trace_id = traceCapture.startTrace('finance-agent');
  console.log(`✓ Finance agent started trace: ${finance_trace_id}\n`);

  // Decision 3: Query precedent from sales agent
  console.log('Decision 3: Querying sales agent trace for context...');
  const salesTrace = await traceQueries.getTraceById(sales_trace_id);

  if (!salesTrace) {
    console.log('  ✗ Could not retrieve sales trace\n');
    await traceCapture.endTrace(finance_trace_id);
    return;
  }

  // Extract relevant context from sales trace
  const pricingDecision = salesTrace.decisions.find((d) => d.decision_type === 'pricing_approval');
  const clientQualification = salesTrace.decisions.find((d) => d.decision_type === 'client_qualification');

  traceCapture.logDecision(
    finance_trace_id,
    'precedent_query',
    {
      contract_id: contract.contract_id,
      queried_trace_id: sales_trace_id,
      query_type: 'context_retrieval',
    },
    {
      trace_found: true,
      decisions_retrieved: salesTrace.decisions.length,
      relevant_decisions: ['client_qualification', 'pricing_approval'],
      sales_agent_recommendation: pricingDecision?.output_data.approved,
      discount_flagged: pricingDecision?.output_data.requires_finance_approval,
    },
    `Retrieved sales agent context: client qualified with ${client.previous_contracts} contracts, 15% discount requires finance approval`
  );
  console.log('  ✓ Retrieved sales agent context from previous trace\n');

  // Decision 4: Budget and discount approval
  console.log('Decision 4: Reviewing budget impact and discount...');
  const annualBudget = 5000000;
  const budgetImpact = (contract.deal_value / contract.duration_months) * 12;
  const budgetUtilization = (budgetImpact / annualBudget) * 100;

  const approveDiscount = budgetUtilization < 10 && discountPercent <= 20;

  traceCapture.logDecision(
    finance_trace_id,
    'budget_approval',
    {
      contract_id: contract.contract_id,
      deal_value: contract.deal_value,
      duration_months: contract.duration_months,
      annualized_revenue: budgetImpact.toFixed(2),
      annual_budget: annualBudget,
      budget_utilization_percent: budgetUtilization.toFixed(2),
      discount_percent: discountPercent,
      referenced_trace: sales_trace_id,
    },
    {
      approved: approveDiscount,
      budget_impact: budgetImpact.toFixed(2),
      requires_legal_review: contract.special_clauses.length > 0,
      proceed_to_legal: approveDiscount,
    },
    approveDiscount
      ? `Budget approved: ${budgetUtilization.toFixed(2)}% utilization, 15% discount within policy. Special clauses require legal review.`
      : 'Budget approval denied: exceeds budget utilization threshold'
  );
  console.log(`  ✓ Budget and discount approved (${budgetUtilization.toFixed(1)}% budget utilization)\n`);

  // Decision 5: Payment terms approval
  console.log('Decision 5: Reviewing payment terms...');
  const approvedPaymentTerms = ['net_15', 'net_30', 'net_45'];
  const paymentTermsValid = approvedPaymentTerms.includes(contract.payment_terms);

  traceCapture.logDecision(
    finance_trace_id,
    'payment_terms_approval',
    {
      contract_id: contract.contract_id,
      client_id: client.client_id,
      requested_terms: contract.payment_terms,
      client_credit_rating: client.credit_rating,
      client_payment_history: {
        previous_contracts: client.previous_contracts,
      },
    },
    {
      approved: paymentTermsValid,
      approved_terms: contract.payment_terms,
      credit_limit: contract.deal_value * 1.2,
    },
    paymentTermsValid
      ? `Payment terms ${contract.payment_terms} approved for client with ${client.credit_rating} credit rating`
      : `Payment terms ${contract.payment_terms} not in approved list`
  );
  console.log('  ✓ Payment terms approved\n');

  // Action: Handoff to legal
  console.log('Action 2: Preparing handoff to legal agent...');
  traceCapture.logAction(finance_trace_id, 'agent_handoff', {
    from_agent: 'finance-agent',
    to_agent: 'legal-agent',
    contract_id: contract.contract_id,
    handoff_reason: 'special_clauses_review',
    context_trace_ids: [sales_trace_id, finance_trace_id],
  });
  console.log('  ✓ Handoff prepared\n');

  await traceCapture.endTrace(finance_trace_id);
  console.log(`✓ Finance agent completed trace: ${finance_trace_id}\n`);

  // Wait for persistence
  await tracePersister.flush();
  await new Promise((resolve) => setTimeout(resolve, 500));

  // === AGENT 3: LEGAL AGENT ===
  console.log('--- Agent 3: Legal Agent ---');
  const legal_trace_id = traceCapture.startTrace('legal-agent');
  console.log(`✓ Legal agent started trace: ${legal_trace_id}\n`);

  // Decision 6: Query precedents from both previous agents
  console.log('Decision 6: Querying previous agent traces for context...');
  const financeTrace = await traceQueries.getTraceById(finance_trace_id);

  if (!financeTrace) {
    console.log('  ✗ Could not retrieve finance trace\n');
    await traceCapture.endTrace(legal_trace_id);
    return;
  }

  const budgetDecision = financeTrace.decisions.find((d) => d.decision_type === 'budget_approval');
  const paymentDecision = financeTrace.decisions.find((d) => d.decision_type === 'payment_terms_approval');

  traceCapture.logDecision(
    legal_trace_id,
    'precedent_query',
    {
      contract_id: contract.contract_id,
      queried_trace_ids: [sales_trace_id, finance_trace_id],
      query_type: 'multi_agent_context_retrieval',
    },
    {
      traces_found: 2,
      sales_approved: true,
      finance_approved: budgetDecision?.output_data.approved,
      payment_terms_approved: paymentDecision?.output_data.approved,
      special_clauses_count: contract.special_clauses.length,
    },
    `Retrieved context from 2 previous agents: Sales qualified client, Finance approved budget and payment terms. Now reviewing ${contract.special_clauses.length} special clauses.`
  );
  console.log('  ✓ Retrieved context from sales and finance agents\n');

  // Decision 7: Compliance check on special clauses
  console.log('Decision 7: Reviewing special clauses for compliance...');
  const approvedClauses = [
    'custom_integration',
    'dedicated_support',
    '15_percent_discount',
    'data_residency',
  ];

  const nonCompliantClauses = contract.special_clauses.filter(
    (clause) => !approvedClauses.includes(clause)
  );

  const allClausesCompliant = nonCompliantClauses.length === 0;

  traceCapture.logDecision(
    legal_trace_id,
    'compliance_review',
    {
      contract_id: contract.contract_id,
      special_clauses: contract.special_clauses,
      contract_type: contract.contract_type,
      referenced_traces: [sales_trace_id, finance_trace_id],
    },
    {
      compliant: allClausesCompliant,
      reviewed_clauses: contract.special_clauses.length,
      non_compliant_clauses: nonCompliantClauses,
      approved_for_signature: allClausesCompliant,
    },
    allClausesCompliant
      ? `All ${contract.special_clauses.length} special clauses are compliant with standard terms. Contract approved for signature.`
      : `Non-compliant clauses found: ${nonCompliantClauses.join(', ')}. Requires legal counsel review.`
  );
  console.log(`  ✓ Compliance review completed: ${allClausesCompliant ? 'all clauses compliant' : 'issues found'}\n`);

  // Decision 8: Final approval decision
  console.log('Decision 8: Making final contract approval decision...');
  const finalApproval = allClausesCompliant;

  traceCapture.logDecision(
    legal_trace_id,
    'final_approval',
    {
      contract_id: contract.contract_id,
      deal_value: contract.deal_value,
      coordination_trace_ids: [sales_trace_id, finance_trace_id, legal_trace_id],
      approval_chain: {
        sales_approved: true,
        finance_approved: true,
        legal_approved: allClausesCompliant,
      },
    },
    {
      approved: finalApproval,
      approval_timestamp: new Date().toISOString(),
      next_steps: finalApproval ? 'send_for_signature' : 'return_to_sales',
      agent_coordination_complete: true,
    },
    finalApproval
      ? `Contract fully approved by all 3 agents (sales → finance → legal). Ready for signature.`
      : 'Contract approval blocked by legal compliance issues'
  );
  console.log(`  ✓ Final decision: ${finalApproval ? 'APPROVED' : 'REJECTED'}\n`);

  // Action: Contract approval notification
  console.log('Action 3: Sending approval notification...');
  traceCapture.logAction(legal_trace_id, 'contract_approval_notification', {
    contract_id: contract.contract_id,
    approved: finalApproval,
    approval_chain: ['sales-agent', 'finance-agent', 'legal-agent'],
    trace_chain: [sales_trace_id, finance_trace_id, legal_trace_id],
    notification_recipients: ['sales_team', 'finance_team', 'legal_team', 'client'],
  });
  console.log('  ✓ Notification sent\n');

  await traceCapture.endTrace(legal_trace_id);
  console.log(`✓ Legal agent completed trace: ${legal_trace_id}\n`);

  // Wait for final persistence
  await tracePersister.flush();

  console.log('=== Demo Complete ===\n');
  console.log('Multi-Agent Coordination Summary:');
  console.log(`Contract: ${contract.contract_id}`);
  console.log(`Client: ${client.name}`);
  console.log(`Deal Value: $${contract.deal_value.toLocaleString()}`);
  console.log(`Final Status: ${finalApproval ? 'APPROVED' : 'REJECTED'}\n`);
  console.log('Agent Coordination Chain:');
  console.log(`  1. Sales Agent:   ${sales_trace_id}`);
  console.log(`  2. Finance Agent: ${finance_trace_id}`);
  console.log(`  3. Legal Agent:   ${legal_trace_id}\n`);
  console.log('Key Coordination Patterns Demonstrated:');
  console.log('  • Sales agent qualified client and flagged discount for finance review');
  console.log('  • Finance agent queried sales trace to retrieve client context');
  console.log('  • Legal agent queried both sales and finance traces for full context');
  console.log('  • Each agent built upon previous decisions with full traceability');
  console.log('  • Complete decision chain preserved across agent boundaries\n');
  console.log('These traces demonstrate how agents can coordinate by:');
  console.log('  - Passing trace_id references between agents');
  console.log('  - Querying previous agent decisions for context');
  console.log('  - Building shared understanding across multi-agent workflows');
  console.log('  - Maintaining complete audit trail of coordination');

  // Cleanup resources to allow script to exit
  await cleanup();
}

// Run the demo
runMultiAgentDemo().catch((error) => {
  console.error('Demo failed:', error);
  process.exit(1);
});
