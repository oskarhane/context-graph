import Anthropic from "@anthropic-ai/sdk";
import { traceCapture } from "../src/trace/index.ts";
import { closeDriver } from "../src/db/connection.ts";

const MODEL = "claude-sonnet-4-20250514";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// Demo agent that processes a loan approval request
async function loanApprovalAgent(applicantData: {
  name: string;
  credit_score: number;
  annual_income: number;
  requested_amount: number;
  employment_years: number;
}) {
  // Start trace
  const trace_id = traceCapture.startTrace("loan-approval-agent-v1");
  console.log(`\n🔍 Starting trace: ${trace_id}\n`);

  try {
    // Decision 1: Validate input data
    console.log("📋 Step 1: Validating applicant data...");
    const validationPrompt = `Validate this loan application data and identify any issues:
- Name: ${applicantData.name}
- Credit Score: ${applicantData.credit_score}
- Annual Income: $${applicantData.annual_income}
- Requested Amount: $${applicantData.requested_amount}
- Employment Years: ${applicantData.employment_years}

Return "valid" or list specific validation errors.`;

    const validationResponse = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1024,
      messages: [{ role: "user", content: validationPrompt }],
    });

    const firstContent = validationResponse.content[0];
    const validationResult =
      firstContent && firstContent.type === "text"
        ? firstContent.text
        : "error";

    traceCapture.logDecision(
      trace_id,
      "input_validation",
      { applicant: applicantData },
      { validation_result: validationResult },
      "Validate all required fields are present and within acceptable ranges",
    );

    console.log(`✓ Validation: ${validationResult.slice(0, 100)}...\n`);

    if (!validationResult.toLowerCase().includes("valid")) {
      traceCapture.logAction(trace_id, "reject_application", {
        reason: "validation_failed",
        details: validationResult,
      });
      console.log("❌ Application rejected due to validation failure\n");
      await traceCapture.endTrace(trace_id);
      return { approved: false, reason: "validation_failed" };
    }

    // Decision 2: Assess credit risk
    console.log("💳 Step 2: Assessing credit risk...");
    const riskPrompt = `Assess the credit risk for this loan application:
- Credit Score: ${applicantData.credit_score}
- Annual Income: $${applicantData.annual_income}
- Requested Amount: $${applicantData.requested_amount}
- Employment Years: ${applicantData.employment_years}
- Debt-to-Income Ratio: ${((applicantData.requested_amount / applicantData.annual_income) * 100).toFixed(1)}%

Rate the risk as: LOW, MEDIUM, or HIGH. Provide brief reasoning.`;

    const riskResponse = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1024,
      messages: [{ role: "user", content: riskPrompt }],
    });

    const riskContent = riskResponse.content[0];
    const riskAssessment =
      riskContent && riskContent.type === "text" ? riskContent.text : "error";

    traceCapture.logDecision(
      trace_id,
      "risk_assessment",
      {
        credit_score: applicantData.credit_score,
        debt_to_income_ratio:
          (applicantData.requested_amount / applicantData.annual_income) * 100,
      },
      { risk_level: riskAssessment },
      "Evaluate credit worthiness based on financial metrics",
    );

    console.log(`✓ Risk Assessment: ${riskAssessment.slice(0, 100)}...\n`);

    const isHighRisk = riskAssessment.toLowerCase().includes("high");

    // Decision 3: Check employment stability
    console.log("👔 Step 3: Checking employment stability...");
    const employmentPrompt = `Evaluate employment stability:
- Employment Years: ${applicantData.employment_years}
- Annual Income: $${applicantData.annual_income}

Is this employment history stable enough for a loan? Consider industry standards.`;

    const employmentResponse = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1024,
      messages: [{ role: "user", content: employmentPrompt }],
    });

    const employmentContent = employmentResponse.content[0];
    const employmentStability =
      employmentContent && employmentContent.type === "text"
        ? employmentContent.text
        : "error";

    traceCapture.logDecision(
      trace_id,
      "employment_verification",
      { employment_years: applicantData.employment_years },
      { stability_assessment: employmentStability },
      "Verify employment history meets lending requirements",
    );

    console.log(`✓ Employment: ${employmentStability.slice(0, 100)}...\n`);

    const hasStableEmployment =
      !employmentStability.toLowerCase().includes("unstable") &&
      !employmentStability.toLowerCase().includes("insufficient");

    // Decision 4: Calculate loan terms
    console.log("💰 Step 4: Calculating loan terms...");
    const termsPrompt = `Based on this risk profile, suggest appropriate loan terms:
- Risk Level: ${riskAssessment}
- Employment: ${employmentStability}
- Requested Amount: $${applicantData.requested_amount}

Suggest: interest rate range, loan duration, and any conditions.`;

    const termsResponse = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1024,
      messages: [{ role: "user", content: termsPrompt }],
    });

    const termsContent = termsResponse.content[0];
    const loanTerms =
      termsContent && termsContent.type === "text"
        ? termsContent.text
        : "error";

    traceCapture.logDecision(
      trace_id,
      "terms_calculation",
      {
        risk_level: riskAssessment,
        employment_stability: employmentStability,
      },
      { proposed_terms: loanTerms },
      "Determine appropriate interest rate and terms based on risk profile",
    );

    console.log(`✓ Terms: ${loanTerms.slice(0, 100)}...\n`);

    // Decision 5: Final approval decision
    console.log("🎯 Step 5: Making final approval decision...");
    const approvalPrompt = `Make final loan approval decision:
- Risk: ${riskAssessment}
- Employment: ${employmentStability}
- Proposed Terms: ${loanTerms}

Approve or reject? Provide clear reasoning.`;

    const approvalResponse = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1024,
      messages: [{ role: "user", content: approvalPrompt }],
    });

    const approvalContent = approvalResponse.content[0];
    const finalDecision =
      approvalContent && approvalContent.type === "text"
        ? approvalContent.text
        : "error";

    const approved =
      finalDecision.toLowerCase().includes("approve") &&
      !finalDecision.toLowerCase().includes("not approve") &&
      !finalDecision.toLowerCase().includes("reject");

    traceCapture.logDecision(
      trace_id,
      "final_approval",
      {
        risk_assessment: riskAssessment,
        employment_check: employmentStability,
        proposed_terms: loanTerms,
      },
      { approved, decision_text: finalDecision },
      "Synthesize all factors to make final approve/reject decision",
    );

    console.log(`✓ Final Decision: ${finalDecision.slice(0, 100)}...\n`);

    // Log final action
    if (approved) {
      traceCapture.logAction(trace_id, "approve_loan", {
        applicant: applicantData.name,
        amount: applicantData.requested_amount,
        terms: loanTerms,
      });
      console.log("✅ Loan APPROVED\n");
    } else {
      traceCapture.logAction(trace_id, "reject_loan", {
        applicant: applicantData.name,
        reason: isHighRisk ? "high_risk" : "policy_mismatch",
      });
      console.log("❌ Loan REJECTED\n");
    }

    // End trace and flush to Neo4j
    await traceCapture.endTrace(trace_id);
    console.log(`✓ Trace completed and persisted: ${trace_id}\n`);

    return {
      approved,
      trace_id,
      decision: finalDecision,
      terms: approved ? loanTerms : null,
    };
  } catch (error) {
    console.error("Error in loan approval agent:", error);
    traceCapture.logAction(trace_id, "error", { error: String(error) });
    await traceCapture.endTrace(trace_id);
    throw error;
  }
}

// Check for API key
if (!process.env.ANTHROPIC_API_KEY) {
  console.error("❌ Error: ANTHROPIC_API_KEY environment variable not set");
  console.error("This demo requires an Anthropic API key to function.");
  console.error("Set the key via: export ANTHROPIC_API_KEY=your-key-here\n");
  process.exit(1);
}

// Run demo with sample applicant
console.log("🚀 Loan Approval Agent Demo\n");
console.log("=".repeat(60));

const result = await loanApprovalAgent({
  name: "Jane Smith",
  credit_score: 720,
  annual_income: 75000,
  requested_amount: 25000,
  employment_years: 5,
});

console.log("=".repeat(60));
console.log("\n📊 Final Result:");
console.log(JSON.stringify(result, null, 2));
console.log("\n💡 Query this trace via API:");
console.log(`   GET http://localhost:3000/traces/${result.trace_id}`);
console.log("\n   Or view all traces:");
console.log("   GET http://localhost:3000/traces");
console.log("\n💡 Query this trace in Neo4j:");
console.log(
  `   MATCH (start:TraceNode {id: "${result.trace_id}"})-[*0..1]-(n)`,
);
console.log("   WITH collect(DISTINCT n) AS nodes");
console.log("   UNWIND nodes AS a");
console.log("   UNWIND nodes AS b");
console.log("   WITH nodes, a, b WHERE elementId(a) < elementId(b)");
console.log("   OPTIONAL MATCH (a)-[r]-(b)");
console.log("   RETURN nodes, collect(DISTINCT r) AS relationships\n");

console.log("=== Demo Complete ===\n");

// Close Neo4j driver to allow script to exit
await closeDriver();
