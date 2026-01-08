bun run demo-agent
$ bun run demos/09-full-demo-agent.ts
🚀 Loan Approval Agent Demo

============================================================

🔍 Starting trace: 21475b52-ef56-4d46-8e6b-5ac169aabc21

📋 Step 1: Validating applicant data...
✓ Validation: Looking at this loan application data, I can identify the following validation issues:

**Validation...

💳 Step 2: Assessing credit risk...
✓ Risk Assessment: **RISK ASSESSMENT: LOW**

**Reasoning:**

This loan application presents low credit risk based on se...

👔 Step 3: Checking employment stability...
✓ Employment: Based on the provided information, this employment history shows **good stability** for loan approva...

💰 Step 4: Calculating loan terms...
✓ Terms: # RECOMMENDED LOAN TERMS

## **Interest Rate Range**
**5.5% - 7.5% APR**
- Base rate for excellent c...

🎯 Step 5: Making final approval decision...
✓ Final Decision: # FINAL LOAN DECISION: **APPROVED**

## **Approval Amount: $25,000**
**Recommended Terms: 6.0% APR, ...

✅ Loan APPROVED

✓ Trace completed and persisted: 21475b52-ef56-4d46-8e6b-5ac169aabc21

============================================================

📊 Final Result:
{
  "approved": true,
  "trace_id": "21475b52-ef56-4d46-8e6b-5ac169aabc21",
  "decision": "# FINAL LOAN DECISION: **APPROVED**\n\n## **Approval Amount: $25,000**\n**Recommended Terms: 6.0% APR, 48 months**\n\n---\n\n## **Decision Reasoning:**\n\n### **Strong Approval Justification:**\n✅ **Excellent Credit Profile** - 720 credit score demonstrates proven financial responsibility and low default risk\n\n✅ **Stable Employment** - 5 years of employment history exceeds industry standards and shows reliable income source\n\n✅ **Conservative Loan Metrics** - All key ratios fall within safe lending parameters:\n- Loan-to-income: 33% (well below 40% threshold)\n- Debt-to-income: 33.3% (within acceptable range)\n- Payment-to-income: 7.7% (very manageable)\n\n✅ **Appropriate Loan Size** - $25K request is reasonable relative to $75K annual income\n\n### **Risk Mitigation Factors:**\n- Low-risk borrower profile minimizes default probability\n- Strong payment capacity with income cushion\n- Fixed-rate structure provides payment predictability\n- Standard loan conditions protect lender interests\n\n### **Final Terms:**\n- **Amount:** $25,000\n- **Rate:** 6.0% APR (48 months)\n- **Monthly Payment:** ~$574\n- **Conditions:** Standard income/employment verification required\n\n---\n\n## **Recommendation: PROCEED WITH LOAN ORIGINATION**\n\nThis application presents an ideal lending opportunity - strong borrower credentials with minimal risk exposure. The proposed terms fairly reflect the borrower's excellent credit profile while maintaining profitability and appropriate risk management.\n\n**Next Step:** Issue conditional approval pending final documentation verification.",
  "terms": "# RECOMMENDED LOAN TERMS\n\n## **Interest Rate Range**\n**5.5% - 7.5% APR**\n- Base rate for excellent credit (720+ score): 5.5% - 6.5%\n- Final rate within range based on:\n  - Current market conditions\n  - Loan duration selected\n  - Existing customer relationship discounts\n\n## **Loan Duration Options**\n**Recommended: 3-5 years**\n- **3 years (36 months)**: ~$750/month payment, lowest total interest\n- **4 years (48 months)**: ~$580/month payment, balanced option\n- **5 years (60 months)**: ~$475/month payment, maximum affordability\n\n*All payment estimates based on 6.5% APR*\n\n## **Loan Conditions**\n\n### **Pre-Approval Requirements:**\n- Income verification (recent pay stubs + tax returns)\n- Employment verification letter\n- Bank statements (last 2-3 months)\n- Debt verification for DTI confirmation\n\n### **Loan Terms:**\n- **No prepayment penalties** (given low risk profile)\n- **Fixed rate loan** (recommended for payment stability)\n- **Automatic payment discount**: Additional 0.25% rate reduction\n- **Standard origination fee**: 1-2% of loan amount\n\n### **Special Considerations:**\n- **Fast-track approval** eligible due to strong credit profile\n- **Relationship pricing** available if existing customer\n- **Optional payment protection** insurance offered\n\n## **Final Recommendation**\n**Approve for full $25,000 at 6.0% APR for 48 months**\n- Monthly payment: ~$574\n- Total interest: ~$2,552\n- Comfortable 7.7% payment-to-income ratio\n\nThis structure balances affordability with reasonable payoff timeline while reflecting the borrower's excellent risk profile."
}

💡 Query this trace via API:
   GET http://localhost:3000/traces/21475b52-ef56-4d46-8e6b-5ac169aabc21

   Or view all traces:
   GET http://localhost:3000/traces

💡 Query this trace in Neo4j:
   MATCH (start:TraceNode {id: "21475b52-ef56-4d46-8e6b-5ac169aabc21"})-[*0..1]-(n)
   WITH collect(DISTINCT n) AS nodes
   UNWIND nodes AS a
   UNWIND nodes AS b
   WITH nodes, a, b WHERE elementId(a) < elementId(b)
   OPTIONAL MATCH (a)-[r]-(b)
   RETURN nodes, collect(DISTINCT r) AS relationships
