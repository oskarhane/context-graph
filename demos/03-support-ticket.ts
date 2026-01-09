/**
 * Customer Support Ticket Triage Demo
 *
 * This demo shows how to capture agent decisions in a customer support
 * ticket triage workflow. The workflow includes severity assessment,
 * category classification, routing, and escalation decisions.
 *
 * This demonstrates:
 * - Multi-source context capture (ticket, customer history, policy)
 * - Decision reasoning for support workflows
 * - Human-in-the-loop approval for escalations
 * - Linking decisions to business entities (ticket_id, customer_id)
 */

import { traceCapture } from '../src/trace/index.ts';
import { cleanup } from '../src/db/connection.ts';

// Support ticket data structures
interface Ticket {
  ticket_id: string;
  customer_id: string;
  subject: string;
  description: string;
  created_at: string;
  channel: 'email' | 'chat' | 'phone' | 'web';
}

interface CustomerHistory {
  customer_id: string;
  name: string;
  account_type: 'free' | 'premium' | 'enterprise';
  lifetime_value: number;
  open_tickets: number;
  previous_escalations: number;
  satisfaction_score: number; // 0-5 scale
  months_as_customer: number;
}

interface SupportPolicy {
  max_response_time_hours: Record<string, number>;
  escalation_threshold_score: number;
  premium_customer_priority: boolean;
}

async function runSupportTicketDemo() {
  console.log('=== Customer Support Ticket Triage Demo ===\n');

  // Sample data
  const ticket: Ticket = {
    ticket_id: 'ticket_78901',
    customer_id: 'cust_54321',
    subject: 'Cannot access premium features after payment',
    description:
      'I upgraded to premium 2 hours ago and paid successfully, but I still cannot access any premium features. The app shows I am on the free plan. This is urgent as I need these features for a client presentation tomorrow.',
    created_at: new Date().toISOString(),
    channel: 'email',
  };

  const customerHistory: CustomerHistory = {
    customer_id: 'cust_54321',
    name: 'Marcus Chen',
    account_type: 'premium',
    lifetime_value: 2400,
    open_tickets: 1,
    previous_escalations: 0,
    satisfaction_score: 4.5,
    months_as_customer: 14,
  };

  const policy: SupportPolicy = {
    max_response_time_hours: {
      critical: 1,
      high: 4,
      medium: 12,
      low: 48,
    },
    escalation_threshold_score: 7.5,
    premium_customer_priority: true,
  };

  // Start trace for ticket triage workflow
  const trace_id = traceCapture.startTrace('support-ticket-agent');
  console.log(`✓ Trace started for ticket: ${ticket.ticket_id}\n`);

  // Decision 1: Severity Assessment
  console.log('Decision 1: Assessing ticket severity...');

  const urgencyIndicators = [];
  let severityScore = 0;

  // Analyze ticket content for urgency
  if (
    ticket.description.toLowerCase().includes('urgent') ||
    ticket.description.toLowerCase().includes('asap') ||
    ticket.description.toLowerCase().includes('tomorrow')
  ) {
    urgencyIndicators.push('urgency_keywords');
    severityScore += 2;
  }

  if (ticket.description.toLowerCase().includes('cannot access')) {
    urgencyIndicators.push('access_blocked');
    severityScore += 3;
  }

  if (ticket.description.toLowerCase().includes('paid')) {
    urgencyIndicators.push('payment_related');
    severityScore += 2;
  }

  // Customer history factors
  if (customerHistory.account_type === 'enterprise') {
    urgencyIndicators.push('enterprise_customer');
    severityScore += 3;
  } else if (customerHistory.account_type === 'premium') {
    urgencyIndicators.push('premium_customer');
    severityScore += 1;
  }

  if (customerHistory.previous_escalations > 2) {
    urgencyIndicators.push('history_of_escalations');
    severityScore += 1;
  }

  if (customerHistory.satisfaction_score < 3) {
    urgencyIndicators.push('low_satisfaction');
    severityScore += 2;
  }

  let severity: 'critical' | 'high' | 'medium' | 'low';
  if (severityScore >= 8) {
    severity = 'critical';
  } else if (severityScore >= 5) {
    severity = 'high';
  } else if (severityScore >= 2) {
    severity = 'medium';
  } else {
    severity = 'low';
  }

  traceCapture.logDecision(
    trace_id,
    'severity_assessment',
    {
      ticket_id: ticket.ticket_id,
      customer_id: ticket.customer_id,
      ticket_content: {
        subject: ticket.subject,
        description: ticket.description,
        channel: ticket.channel,
      },
      customer_context: {
        account_type: customerHistory.account_type,
        lifetime_value: customerHistory.lifetime_value,
        satisfaction_score: customerHistory.satisfaction_score,
        previous_escalations: customerHistory.previous_escalations,
      },
      policy_context: {
        max_response_time_hours: policy.max_response_time_hours,
      },
    },
    {
      severity,
      severity_score: severityScore,
      urgency_indicators: urgencyIndicators,
      sla_hours: policy.max_response_time_hours[severity],
    },
    `Assessed as ${severity} severity (score: ${severityScore}/10). Factors: ${urgencyIndicators.join(', ')}. Premium customer with payment issue and time-sensitive need requires ${policy.max_response_time_hours[severity]}-hour SLA.`
  );

  console.log(
    `  ✓ Severity: ${severity.toUpperCase()} (score: ${severityScore}/10)\n`
  );

  // Decision 2: Category Classification
  console.log('Decision 2: Classifying ticket category...');

  const categoryKeywords = {
    billing: ['payment', 'paid', 'charge', 'invoice', 'refund', 'subscription'],
    access: ['cannot access', 'login', 'password', 'locked out', 'permission'],
    technical: ['error', 'crash', 'bug', 'broken', 'not working'],
    feature_request: ['feature', 'would like', 'suggestion', 'could you add'],
    account: ['upgrade', 'downgrade', 'plan', 'account settings'],
  };

  const categoryScores: Record<string, number> = {};
  const ticketText = (ticket.subject + ' ' + ticket.description).toLowerCase();

  for (const [category, keywords] of Object.entries(categoryKeywords)) {
    categoryScores[category] = keywords.filter((kw) =>
      ticketText.includes(kw)
    ).length;
  }

  const primaryCategory = Object.entries(categoryScores).reduce((a, b) =>
    b[1] > a[1] ? b : a
  )[0];

  const secondaryCategories = Object.entries(categoryScores)
    .filter(([cat, score]) => cat !== primaryCategory && score > 0)
    .map(([cat]) => cat);

  traceCapture.logDecision(
    trace_id,
    'category_classification',
    {
      ticket_id: ticket.ticket_id,
      customer_id: ticket.customer_id,
      ticket_text: ticketText,
      keyword_matches: categoryScores,
    },
    {
      primary_category: primaryCategory,
      secondary_categories: secondaryCategories,
      confidence: (categoryScores[primaryCategory] ?? 0) / 3, // 0-1 scale
      requires_multi_team: secondaryCategories.length > 1,
    },
    `Classified as ${primaryCategory} (${categoryScores[primaryCategory] ?? 0} keyword matches)${
      secondaryCategories.length > 0
        ? `. Also involves: ${secondaryCategories.join(', ')}`
        : ''
    }. ${
      secondaryCategories.length > 1
        ? 'Multi-category issue requires coordination between teams.'
        : ''
    }`
  );

  console.log(
    `  ✓ Category: ${primaryCategory} ${
      secondaryCategories.length > 0
        ? `(+ ${secondaryCategories.join(', ')})`
        : ''
    }\n`
  );

  // Decision 3: Routing Decision
  console.log('Decision 3: Routing ticket to appropriate team...');

  const teamMapping: Record<
    string,
    { team: string; tier: 'tier1' | 'tier2' | 'tier3' }
  > = {
    billing: { team: 'billing_support', tier: 'tier1' },
    access: { team: 'technical_support', tier: 'tier2' },
    technical: { team: 'technical_support', tier: 'tier2' },
    feature_request: { team: 'product_team', tier: 'tier1' },
    account: { team: 'account_management', tier: 'tier1' },
  };

  const routing = teamMapping[primaryCategory] ?? { team: 'general_support', tier: 'tier1' as const };
  const priorityBoost =
    customerHistory.account_type === 'enterprise' ||
    (customerHistory.account_type === 'premium' &&
      policy.premium_customer_priority);

  // Check if we need specialized routing for complex cases
  const requiresSpecializedRouting =
    secondaryCategories.length > 1 || severity === 'critical';

  const finalRouting = requiresSpecializedRouting
    ? { team: 'specialized_support', tier: 'tier3' as const }
    : routing;

  traceCapture.logDecision(
    trace_id,
    'routing',
    {
      ticket_id: ticket.ticket_id,
      customer_id: ticket.customer_id,
      category: primaryCategory,
      secondary_categories: secondaryCategories,
      severity,
      customer_tier: customerHistory.account_type,
      policy: {
        premium_customer_priority: policy.premium_customer_priority,
      },
    },
    {
      team: finalRouting.team,
      tier: finalRouting.tier,
      priority_boosted: priorityBoost,
      specialized_routing: requiresSpecializedRouting,
      estimated_first_response_minutes:
        finalRouting.tier === 'tier3' ? 30 : finalRouting.tier === 'tier2' ? 60 : 120,
    },
    requiresSpecializedRouting
      ? `Routing to specialized support (${finalRouting.tier}) due to ${
          severity === 'critical' ? 'critical severity' : 'multi-category complexity'
        }. ${priorityBoost ? 'Priority boosted for premium customer.' : ''}`
      : `Standard routing to ${finalRouting.team} (${finalRouting.tier}) for ${primaryCategory} issues. ${
          priorityBoost ? 'Priority boosted for premium customer.' : ''
        }`
  );

  console.log(
    `  ✓ Routed to: ${finalRouting.team} (${finalRouting.tier})${
      priorityBoost ? ' [PRIORITY]' : ''
    }\n`
  );

  // Action: Assign to Team
  console.log('Action 1: Assigning ticket to team...');
  traceCapture.logAction(trace_id, 'ticket_assignment', {
    ticket_id: ticket.ticket_id,
    team: finalRouting.team,
    tier: finalRouting.tier,
    priority: priorityBoost ? 'high' : 'normal',
    sla_deadline: new Date(
      Date.now() + (policy.max_response_time_hours[severity] ?? 24) * 3600000
    ).toISOString(),
  });
  console.log('  ✓ Ticket assigned to team queue\n');

  // Decision 4: Escalation Check
  console.log('Decision 4: Evaluating need for escalation...');

  let escalationScore = 0;
  const escalationFactors = [];

  if (severity === 'critical') {
    escalationScore += 4;
    escalationFactors.push('critical_severity');
  } else if (severity === 'high') {
    escalationScore += 2;
    escalationFactors.push('high_severity');
  }

  if (customerHistory.account_type === 'enterprise') {
    escalationScore += 3;
    escalationFactors.push('enterprise_account');
  } else if (customerHistory.account_type === 'premium') {
    escalationScore += 1;
    escalationFactors.push('premium_account');
  }

  if (customerHistory.lifetime_value > 1000) {
    escalationScore += 2;
    escalationFactors.push('high_lifetime_value');
  }

  if (customerHistory.satisfaction_score < 3) {
    escalationScore += 2;
    escalationFactors.push('at_risk_customer');
  }

  if (primaryCategory === 'billing' && ticketText.includes('paid')) {
    escalationScore += 2;
    escalationFactors.push('payment_issue');
  }

  const requiresEscalation = escalationScore >= policy.escalation_threshold_score;
  const requiresHumanApproval = requiresEscalation;

  traceCapture.logDecision(
    trace_id,
    'escalation_check',
    {
      ticket_id: ticket.ticket_id,
      customer_id: ticket.customer_id,
      severity,
      category: primaryCategory,
      customer_profile: {
        account_type: customerHistory.account_type,
        lifetime_value: customerHistory.lifetime_value,
        satisfaction_score: customerHistory.satisfaction_score,
        previous_escalations: customerHistory.previous_escalations,
      },
      policy: {
        escalation_threshold: policy.escalation_threshold_score,
      },
    },
    {
      requires_escalation: requiresEscalation,
      escalation_score: escalationScore,
      threshold: policy.escalation_threshold_score,
      escalation_factors: escalationFactors,
      requires_human_approval: requiresHumanApproval,
      escalation_level: requiresEscalation ? 'manager' : null,
    },
    requiresEscalation
      ? `Escalation required (score: ${escalationScore}/${policy.escalation_threshold_score}). Factors: ${escalationFactors.join(', ')}. Premium customer with payment issue after upgrade meets escalation criteria. Requires manager approval.`
      : `No escalation needed (score: ${escalationScore}/${policy.escalation_threshold_score}). Can be handled by assigned tier.`
  );

  if (requiresEscalation) {
    console.log(
      `  ⚠ ESCALATION REQUIRED (score: ${escalationScore}/${policy.escalation_threshold_score})\n`
    );

    // Simulate human-in-the-loop approval
    console.log('Action 2: Requesting manager approval for escalation...');
    traceCapture.logAction(trace_id, 'human_approval_request', {
      ticket_id: ticket.ticket_id,
      escalation_reason: escalationFactors.join(', '),
      escalation_score: escalationScore,
      requested_from: 'support_manager',
      context: {
        customer_name: customerHistory.name,
        account_type: customerHistory.account_type,
        issue_summary: ticket.subject,
      },
    });
    console.log('  ✓ Approval request sent to manager\n');

    // Simulate approval
    console.log('Simulating manager approval...');
    const approvalGranted = true; // In real system, this would wait for human input
    const approvalReasoning =
      'Approved: Premium customer with payment processing issue and time-sensitive presentation need. Aligns with customer retention priority.';

    traceCapture.logAction(trace_id, 'human_approval_response', {
      ticket_id: ticket.ticket_id,
      approved: approvalGranted,
      approved_by: 'manager_sarah_johnson',
      reasoning: approvalReasoning,
      timestamp: new Date().toISOString(),
    });
    console.log(`  ✓ Manager approval: ${approvalGranted ? 'GRANTED' : 'DENIED'}`);
    console.log(`    Reasoning: "${approvalReasoning}"\n`);

    if (approvalGranted) {
      console.log('Action 3: Escalating ticket to manager...');
      traceCapture.logAction(trace_id, 'ticket_escalation', {
        ticket_id: ticket.ticket_id,
        from_team: finalRouting.team,
        to_team: 'manager_queue',
        escalation_level: 'manager',
        priority: 'urgent',
      });
      console.log('  ✓ Ticket escalated to manager queue\n');
    }
  } else {
    console.log(`  ✓ No escalation needed (score: ${escalationScore}/${policy.escalation_threshold_score})\n`);
  }

  // End trace
  console.log('Finalizing ticket triage trace...');
  await traceCapture.endTrace(trace_id);
  console.log('  ✓ Ticket triage complete\n');

  console.log('=== Demo Complete ===');
  console.log(`\nTicket ID: ${ticket.ticket_id}`);
  console.log(`Trace ID: ${trace_id}`);
  console.log(`Customer: ${customerHistory.name} (${customerHistory.account_type})`);
  console.log(`Severity: ${severity.toUpperCase()}`);
  console.log(`Routed to: ${finalRouting.team}`);
  console.log(`Escalated: ${requiresEscalation ? 'YES' : 'NO'}`);
  console.log(
    '\nThis trace captures multi-source context (ticket, customer history, policy)'
  );
  console.log(
    'and demonstrates human-in-the-loop approval for escalation decisions.'
  );

  // Cleanup resources to allow script to exit
  await cleanup();
}

// Run the demo
runSupportTicketDemo().catch((error) => {
  console.error('Demo failed:', error);
  process.exit(1);
});
