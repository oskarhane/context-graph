/**
 * Bulk Trace Processing Demo
 *
 * This demo shows how to analyze agent performance by processing multiple
 * traces in batch. We simulate loan approval workflows and analyze patterns
 * across many decisions to evaluate agent performance.
 *
 * This demonstrates:
 * - Generating sample traces with realistic variations
 * - Processing traces in batch
 * - Calculating aggregate statistics (approval rates, decision times)
 * - Identifying patterns and anomalies
 * - Performance evaluation across multiple decisions
 */

import { traceCapture, tracePersister } from '../src/trace/index.ts';
import { traceQueries } from '../src/api/queries.ts';
import type { TraceResponse } from '../src/api/queries.ts';
import { cleanup } from '../src/db/connection.ts';

// Data structures
interface LoanApplication {
  application_id: string;
  applicant_name: string;
  loan_amount: number;
  credit_score: number;
  annual_income: number;
  debt_to_income_ratio: number;
  employment_years: number;
  loan_purpose: 'home' | 'auto' | 'business' | 'personal';
}

interface LoanDecision {
  approved: boolean;
  interest_rate?: number;
  loan_term_months?: number;
  monthly_payment?: number;
  conditions?: string[];
}

// Generate sample loan applications with variation
function generateLoanApplications(count: number): LoanApplication[] {
  const purposes: Array<'home' | 'auto' | 'business' | 'personal'> = [
    'home',
    'auto',
    'business',
    'personal',
  ];
  const names = [
    'Alice Johnson',
    'Bob Smith',
    'Carol Williams',
    'David Brown',
    'Eva Martinez',
    'Frank Davis',
    'Grace Wilson',
    'Henry Taylor',
    'Iris Anderson',
    'Jack Thomas',
    'Kate Jackson',
    'Leo White',
    'Maria Harris',
    'Nathan Clark',
    'Olivia Lewis',
    'Peter Walker',
    'Quinn Hall',
    'Rachel Allen',
    'Samuel Young',
    'Tina King',
  ];

  const applications: LoanApplication[] = [];

  for (let i = 0; i < count; i++) {
    // Generate varied but realistic loan data
    const creditScore = 600 + Math.floor(Math.random() * 250); // 600-850
    const annualIncome = 30000 + Math.floor(Math.random() * 150000); // $30K-$180K
    const debtToIncomeRatio = 0.15 + Math.random() * 0.5; // 15%-65%
    const employmentYears = Math.floor(Math.random() * 20); // 0-20 years
    const loanAmount =
      creditScore > 720 ? 50000 + Math.floor(Math.random() * 450000) : 10000 + Math.floor(Math.random() * 90000); // Higher amounts for better credit
    const purpose = purposes[Math.floor(Math.random() * purposes.length)]!;

    applications.push({
      application_id: `APP-${String(i + 1).padStart(4, '0')}`,
      applicant_name: names[i % names.length]!,
      loan_amount: loanAmount,
      credit_score: creditScore,
      annual_income: annualIncome,
      debt_to_income_ratio: Math.round(debtToIncomeRatio * 100) / 100,
      employment_years: employmentYears,
      loan_purpose: purpose,
    });
  }

  return applications;
}

// Process a single loan application and create trace
async function processLoanApplication(app: LoanApplication): Promise<string> {
  const trace_id = traceCapture.startTrace('loan-approval-agent');

  // Decision 1: Credit assessment
  const creditTier =
    app.credit_score >= 740 ? 'excellent' : app.credit_score >= 670 ? 'good' : app.credit_score >= 580 ? 'fair' : 'poor';

  traceCapture.logDecision(
    trace_id,
    'credit_assessment',
    {
      application_id: app.application_id,
      credit_score: app.credit_score,
    },
    {
      credit_tier: creditTier,
      risk_level: creditTier === 'excellent' || creditTier === 'good' ? 'low' : 'medium',
    },
    `Credit score ${app.credit_score} categorized as ${creditTier}. ` +
      `${creditTier === 'excellent' || creditTier === 'good' ? 'Low' : 'Medium'} risk profile.`
  );

  // Decision 2: Income verification
  const incomeToLoanRatio = app.annual_income / app.loan_amount;
  const incomeAdequate = incomeToLoanRatio >= 0.25; // Annual income should be at least 25% of loan

  traceCapture.logDecision(
    trace_id,
    'income_verification',
    {
      application_id: app.application_id,
      annual_income: app.annual_income,
      loan_amount: app.loan_amount,
      income_to_loan_ratio: incomeToLoanRatio,
    },
    {
      income_adequate: incomeAdequate,
      income_to_loan_ratio: Math.round(incomeToLoanRatio * 100) / 100,
    },
    `Income verification: Annual income $${app.annual_income.toLocaleString()} vs loan amount $${app.loan_amount.toLocaleString()}. ` +
      `Ratio: ${(incomeToLoanRatio * 100).toFixed(1)}%. ${incomeAdequate ? 'Adequate' : 'Insufficient'} income.`
  );

  // Decision 3: Debt analysis
  const debtAcceptable = app.debt_to_income_ratio <= 0.43; // Standard DTI threshold

  traceCapture.logDecision(
    trace_id,
    'debt_analysis',
    {
      application_id: app.application_id,
      debt_to_income_ratio: app.debt_to_income_ratio,
    },
    {
      debt_acceptable: debtAcceptable,
      dti_threshold: 0.43,
    },
    `Debt-to-income ratio ${(app.debt_to_income_ratio * 100).toFixed(1)}% vs threshold 43%. ` +
      `${debtAcceptable ? 'Within' : 'Exceeds'} acceptable limits.`
  );

  // Decision 4: Employment stability check
  const employmentStable = app.employment_years >= 2; // Prefer 2+ years employment

  traceCapture.logDecision(
    trace_id,
    'employment_check',
    {
      application_id: app.application_id,
      employment_years: app.employment_years,
    },
    {
      employment_stable: employmentStable,
      years_threshold: 2,
    },
    `Employment history: ${app.employment_years} years. ` +
      `${employmentStable ? 'Stable' : 'Limited'} employment stability.`
  );

  // Decision 5: Final approval decision
  const approved =
    (creditTier === 'excellent' || creditTier === 'good') &&
    incomeAdequate &&
    debtAcceptable &&
    employmentStable;

  // Calculate terms if approved
  let interestRate: number | undefined;
  let loanTermMonths: number | undefined;
  let monthlyPayment: number | undefined;
  const conditions: string[] = [];

  if (approved) {
    // Interest rate based on credit tier
    interestRate =
      creditTier === 'excellent'
        ? 3.5 + Math.random() * 1
        : creditTier === 'good'
          ? 4.5 + Math.random() * 1.5
          : 6.0 + Math.random() * 2;
    interestRate = Math.round(interestRate * 100) / 100;

    // Loan term based on amount and purpose
    loanTermMonths =
      app.loan_purpose === 'home' ? 360 : app.loan_purpose === 'auto' ? 60 : app.loan_purpose === 'business' ? 120 : 48;

    // Calculate monthly payment
    const monthlyRate = interestRate / 100 / 12;
    monthlyPayment =
      (app.loan_amount * monthlyRate * Math.pow(1 + monthlyRate, loanTermMonths)) /
      (Math.pow(1 + monthlyRate, loanTermMonths) - 1);
    monthlyPayment = Math.round(monthlyPayment * 100) / 100;

    // Add conditions for borderline cases
    if (app.employment_years < 5) {
      conditions.push('Proof of continued employment required');
    }
    if (app.debt_to_income_ratio > 0.36) {
      conditions.push('Additional debt documentation required');
    }
  }

  traceCapture.logDecision(
    trace_id,
    'final_approval',
    {
      application_id: app.application_id,
      applicant_name: app.applicant_name,
      loan_amount: app.loan_amount,
      loan_purpose: app.loan_purpose,
      credit_tier: creditTier,
      income_adequate: incomeAdequate,
      debt_acceptable: debtAcceptable,
      employment_stable: employmentStable,
    },
    {
      approved,
      interest_rate: interestRate,
      loan_term_months: loanTermMonths,
      monthly_payment: monthlyPayment,
      conditions: conditions.length > 0 ? conditions : undefined,
    },
    approved
      ? `Loan approved: $${app.loan_amount.toLocaleString()} at ${interestRate}% for ${loanTermMonths} months. ` +
          `Monthly payment: $${monthlyPayment?.toLocaleString()}. ${conditions.length > 0 ? `Conditions: ${conditions.join(', ')}` : 'No special conditions.'}`
      : `Loan denied. Failed criteria: ${[!incomeAdequate && 'insufficient income', !debtAcceptable && 'high debt ratio', !employmentStable && 'employment stability', (creditTier !== 'excellent' && creditTier !== 'good') && 'credit score'].filter(Boolean).join(', ')}.`
  );

  // Log action based on decision
  traceCapture.logAction(trace_id, approved ? 'approval_notification' : 'denial_notification', {
    application_id: app.application_id,
    applicant_name: app.applicant_name,
    approved,
    notification_sent: true,
  });

  await traceCapture.endTrace(trace_id);
  return trace_id;
}

// Analyze multiple traces for patterns
async function analyzeBulkTraces(traces: TraceResponse[]) {
  console.log('=== Bulk Trace Analysis ===\n');

  // Extract all final approval decisions
  const approvalDecisions = traces
    .map((trace) => {
      const finalDecision = trace.decisions.find((d) => d.decision_type === 'final_approval');
      return finalDecision ? { trace, decision: finalDecision } : null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  // Calculate approval statistics
  const totalApplications = approvalDecisions.length;
  const approvedCount = approvalDecisions.filter((item) => item.decision.output_data.approved === true).length;
  const deniedCount = totalApplications - approvedCount;
  const approvalRate = (approvedCount / totalApplications) * 100;

  console.log('--- Overall Statistics ---\n');
  console.log(`Total Applications Processed: ${totalApplications}`);
  console.log(`Approved: ${approvedCount} (${approvalRate.toFixed(1)}%)`);
  console.log(`Denied: ${deniedCount} (${(100 - approvalRate).toFixed(1)}%)\n`);

  // Analyze by credit tier
  const creditTierStats = new Map<
    string,
    { total: number; approved: number; avgInterestRate: number; interestRates: number[] }
  >();

  for (const { decision } of approvalDecisions) {
    const creditTier = decision.input_data.credit_tier as string;
    const approved = decision.output_data.approved as boolean;
    const interestRate = decision.output_data.interest_rate as number | undefined;

    if (!creditTierStats.has(creditTier)) {
      creditTierStats.set(creditTier, { total: 0, approved: 0, avgInterestRate: 0, interestRates: [] });
    }

    const stats = creditTierStats.get(creditTier)!;
    stats.total++;
    if (approved) {
      stats.approved++;
      if (interestRate) {
        stats.interestRates.push(interestRate);
      }
    }
  }

  console.log('--- Approval Rate by Credit Tier ---\n');
  for (const [tier, stats] of creditTierStats.entries()) {
    const tierApprovalRate = (stats.approved / stats.total) * 100;
    const avgRate =
      stats.interestRates.length > 0
        ? stats.interestRates.reduce((a, b) => a + b, 0) / stats.interestRates.length
        : 0;

    console.log(`${tier.toUpperCase()}:`);
    console.log(`  Applications: ${stats.total}`);
    console.log(`  Approved: ${stats.approved} (${tierApprovalRate.toFixed(1)}%)`);
    if (avgRate > 0) {
      console.log(`  Avg Interest Rate: ${avgRate.toFixed(2)}%`);
    }
    console.log('');
  }

  // Analyze by loan purpose
  const purposeStats = new Map<string, { total: number; approved: number; totalAmount: number; approvedAmount: number }>();

  for (const { decision } of approvalDecisions) {
    const purpose = decision.input_data.loan_purpose as string;
    const approved = decision.output_data.approved as boolean;
    const loanAmount = decision.input_data.loan_amount as number;

    if (!purposeStats.has(purpose)) {
      purposeStats.set(purpose, { total: 0, approved: 0, totalAmount: 0, approvedAmount: 0 });
    }

    const stats = purposeStats.get(purpose)!;
    stats.total++;
    stats.totalAmount += loanAmount;
    if (approved) {
      stats.approved++;
      stats.approvedAmount += loanAmount;
    }
  }

  console.log('--- Approval Rate by Loan Purpose ---\n');
  for (const [purpose, stats] of purposeStats.entries()) {
    const purposeApprovalRate = (stats.approved / stats.total) * 100;
    const avgLoanAmount = stats.totalAmount / stats.total;
    const avgApprovedAmount = stats.approved > 0 ? stats.approvedAmount / stats.approved : 0;

    console.log(`${purpose.toUpperCase()}:`);
    console.log(`  Applications: ${stats.total}`);
    console.log(`  Approved: ${stats.approved} (${purposeApprovalRate.toFixed(1)}%)`);
    console.log(`  Avg Loan Amount: $${Math.round(avgLoanAmount).toLocaleString()}`);
    if (avgApprovedAmount > 0) {
      console.log(`  Avg Approved Amount: $${Math.round(avgApprovedAmount).toLocaleString()}`);
    }
    console.log('');
  }

  // Calculate decision timing statistics
  console.log('--- Decision Timing Analysis ---\n');

  const decisionTimes: number[] = [];
  for (const { trace } of approvalDecisions) {
    const traceStart = new Date(trace.timestamp).getTime();
    const finalDecision = trace.decisions[trace.decisions.length - 1];
    if (finalDecision) {
      const decisionEnd = new Date(finalDecision.timestamp).getTime();
      const durationMs = decisionEnd - traceStart;
      decisionTimes.push(durationMs);
    }
  }

  if (decisionTimes.length > 0) {
    const avgTime = decisionTimes.reduce((a, b) => a + b, 0) / decisionTimes.length;
    const minTime = Math.min(...decisionTimes);
    const maxTime = Math.max(...decisionTimes);

    console.log(`Average Decision Time: ${avgTime.toFixed(0)}ms`);
    console.log(`Fastest Decision: ${minTime.toFixed(0)}ms`);
    console.log(`Slowest Decision: ${maxTime.toFixed(0)}ms\n`);
  }

  // Identify common denial reasons
  console.log('--- Common Denial Reasons ---\n');

  const denialReasons = new Map<string, number>();
  const deniedApplications = approvalDecisions.filter((item) => item.decision.output_data.approved === false);

  for (const { decision } of deniedApplications) {
    const reasoning = decision.reasoning;

    // Extract failure reasons from reasoning text
    if (reasoning.includes('insufficient income')) {
      denialReasons.set('Insufficient Income', (denialReasons.get('Insufficient Income') || 0) + 1);
    }
    if (reasoning.includes('high debt ratio')) {
      denialReasons.set('High Debt-to-Income Ratio', (denialReasons.get('High Debt-to-Income Ratio') || 0) + 1);
    }
    if (reasoning.includes('employment stability')) {
      denialReasons.set('Employment Instability', (denialReasons.get('Employment Instability') || 0) + 1);
    }
    if (reasoning.includes('credit score')) {
      denialReasons.set('Low Credit Score', (denialReasons.get('Low Credit Score') || 0) + 1);
    }
  }

  // Sort by frequency
  const sortedReasons = Array.from(denialReasons.entries()).sort((a, b) => b[1] - a[1]);

  for (const [reason, count] of sortedReasons) {
    const percentage = (count / deniedCount) * 100;
    console.log(`  ${reason}: ${count} cases (${percentage.toFixed(1)}% of denials)`);
  }

  if (sortedReasons.length === 0) {
    console.log('  No denials in this batch');
  }

  console.log('');

  // Identify applications with conditions
  console.log('--- Applications with Special Conditions ---\n');

  const withConditions = approvalDecisions.filter(
    (item) => item.decision.output_data.approved === true && item.decision.output_data.conditions
  );

  console.log(`Approved with Conditions: ${withConditions.length} of ${approvedCount} approvals\n`);

  if (withConditions.length > 0) {
    const conditionCounts = new Map<string, number>();

    for (const { decision } of withConditions) {
      const conditions = decision.output_data.conditions as string[] | undefined;
      if (conditions) {
        for (const condition of conditions) {
          conditionCounts.set(condition, (conditionCounts.get(condition) || 0) + 1);
        }
      }
    }

    for (const [condition, count] of Array.from(conditionCounts.entries()).sort((a, b) => b[1] - a[1])) {
      console.log(`  "${condition}": ${count} applications`);
    }
    console.log('');
  }

  // Interest rate distribution for approved loans
  console.log('--- Interest Rate Distribution (Approved Loans) ---\n');

  const approvedWithRates = approvalDecisions.filter(
    (item) => item.decision.output_data.approved === true && item.decision.output_data.interest_rate
  );

  if (approvedWithRates.length > 0) {
    const rates = approvedWithRates.map((item) => item.decision.output_data.interest_rate as number);
    const avgRate = rates.reduce((a, b) => a + b, 0) / rates.length;
    const minRate = Math.min(...rates);
    const maxRate = Math.max(...rates);

    console.log(`Average Interest Rate: ${avgRate.toFixed(2)}%`);
    console.log(`Best Rate: ${minRate.toFixed(2)}%`);
    console.log(`Highest Rate: ${maxRate.toFixed(2)}%`);

    // Distribution buckets
    const buckets = new Map<string, number>();
    for (const rate of rates) {
      if (rate < 4) {
        buckets.set('< 4%', (buckets.get('< 4%') || 0) + 1);
      } else if (rate < 5) {
        buckets.set('4-5%', (buckets.get('4-5%') || 0) + 1);
      } else if (rate < 6) {
        buckets.set('5-6%', (buckets.get('5-6%') || 0) + 1);
      } else if (rate < 7) {
        buckets.set('6-7%', (buckets.get('6-7%') || 0) + 1);
      } else {
        buckets.set('7%+', (buckets.get('7%+') || 0) + 1);
      }
    }

    console.log('\nRate Distribution:');
    for (const [bucket, count] of Array.from(buckets.entries())) {
      const pct = (count / rates.length) * 100;
      console.log(`  ${bucket}: ${count} loans (${pct.toFixed(1)}%)`);
    }
  }

  console.log('\n');
}

async function runBulkAnalysisDemo() {
  console.log('=== Bulk Trace Processing Demo ===\n');

  // === STEP 1: Generate Sample Applications ===
  console.log('--- Step 1: Generating Sample Loan Applications ---\n');

  const applicationCount = 15;
  const applications = generateLoanApplications(applicationCount);

  console.log(`Generated ${applicationCount} loan applications with varied characteristics:\n`);
  console.log('Sample Applications:');
  for (let i = 0; i < 3; i++) {
    const app = applications[i]!;
    console.log(`  ${i + 1}. ${app.applicant_name} - $${app.loan_amount.toLocaleString()} ${app.loan_purpose} loan`);
    console.log(`     Credit: ${app.credit_score}, Income: $${app.annual_income.toLocaleString()}, DTI: ${(app.debt_to_income_ratio * 100).toFixed(1)}%`);
  }
  console.log(`  ... and ${applicationCount - 3} more\n`);

  // === STEP 2: Process All Applications ===
  console.log('--- Step 2: Processing All Applications ---\n');

  console.log('Processing loan applications...');
  const traceIds: string[] = [];

  for (let i = 0; i < applications.length; i++) {
    const app = applications[i]!;
    const trace_id = await processLoanApplication(app);
    traceIds.push(trace_id);

    if ((i + 1) % 5 === 0) {
      console.log(`  ✓ Processed ${i + 1}/${applications.length} applications...`);
    }
  }

  console.log(`✓ All ${applications.length} applications processed\n`);

  // Flush to database
  console.log('Flushing traces to database...');
  await tracePersister.flush();
  await new Promise((resolve) => setTimeout(resolve, 1000));
  console.log('✓ Traces persisted\n');

  // === STEP 3: Retrieve and Analyze ===
  console.log('--- Step 3: Retrieving Traces for Analysis ---\n');

  console.log('Querying all loan approval traces...');
  const allTraces = await traceQueries.getAgentTraces('loan-approval-agent', 100);
  console.log(`✓ Retrieved ${allTraces.length} traces\n`);

  // === STEP 4: Perform Bulk Analysis ===
  await analyzeBulkTraces(allTraces);

  // === Summary ===
  console.log('=== Demo Complete ===\n');
  console.log('Key Takeaways:');
  console.log(`  • Processed ${applicationCount} loan applications in batch`);
  console.log('  • Analyzed patterns across credit tiers, loan purposes, and decision criteria');
  console.log('  • Calculated aggregate statistics: approval rates, interest rates, timing');
  console.log('  • Identified common denial reasons and special conditions');
  console.log('  • Generated actionable insights for agent performance evaluation\n');

  console.log('Bulk Analysis Benefits:');
  console.log('  - Evaluate agent performance across many decisions');
  console.log('  - Identify patterns and trends in decision-making');
  console.log('  - Spot anomalies and inconsistencies');
  console.log('  - Generate aggregate metrics for reporting');
  console.log('  - Inform policy adjustments based on data\n');

  console.log(`Processed trace IDs: ${traceIds.slice(0, 3).join(', ')}... and ${traceIds.length - 3} more`);

  // Cleanup resources to allow script to exit
  await cleanup();
}

// Run the demo
runBulkAnalysisDemo().catch((error) => {
  console.error('Demo failed:', error);
  process.exit(1);
});
