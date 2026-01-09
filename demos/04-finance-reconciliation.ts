/**
 * Financial Reconciliation Demo
 *
 * This demo shows how to capture agent decisions in a financial invoice
 * matching and reconciliation workflow. The workflow includes matching rules,
 * discrepancy detection, exception approval, and external system integration.
 *
 * This demonstrates:
 * - Invoice matching with purchase orders
 * - Discrepancy detection and tolerance rules
 * - Capturing the "why" behind exception approvals
 * - Linking to external systems (ERP references)
 * - Complex financial decision logic
 */

import { traceCapture } from '../src/trace/index.ts';
import { cleanup } from '../src/db/connection.ts';

// Financial data structures
interface PurchaseOrder {
  po_number: string;
  vendor_id: string;
  line_items: POLineItem[];
  total_amount: number;
  currency: string;
  created_date: string;
  created_by: string;
  status: 'open' | 'closed' | 'partial';
}

interface POLineItem {
  item_id: string;
  description: string;
  quantity: number;
  unit_price: number;
  total: number;
}

interface Invoice {
  invoice_number: string;
  vendor_id: string;
  po_reference: string;
  line_items: InvoiceLineItem[];
  total_amount: number;
  currency: string;
  invoice_date: string;
  due_date: string;
  erp_reference?: string;
}

interface InvoiceLineItem {
  item_id: string;
  description: string;
  quantity: number;
  unit_price: number;
  total: number;
}

interface Vendor {
  vendor_id: string;
  name: string;
  payment_terms: string;
  reliability_score: number; // 0-1 scale
  relationship_years: number;
  total_annual_spend: number;
}

interface ReconciliationPolicy {
  amount_tolerance_percent: number;
  quantity_tolerance_percent: number;
  auto_approve_threshold: number;
  requires_approval_above: number;
}

async function runFinanceReconciliationDemo() {
  console.log('=== Financial Reconciliation Demo ===\n');

  // Sample data
  const vendor: Vendor = {
    vendor_id: 'vendor_acme_corp',
    name: 'ACME Corporation',
    payment_terms: 'Net 30',
    reliability_score: 0.92,
    relationship_years: 5,
    total_annual_spend: 450000,
  };

  const purchaseOrder: PurchaseOrder = {
    po_number: 'PO-2024-00789',
    vendor_id: vendor.vendor_id,
    line_items: [
      {
        item_id: 'item_laptop_dell_5520',
        description: 'Dell Latitude 5520 Laptop',
        quantity: 10,
        unit_price: 1200.0,
        total: 12000.0,
      },
      {
        item_id: 'item_monitor_27inch',
        description: '27-inch Monitor',
        quantity: 10,
        unit_price: 350.0,
        total: 3500.0,
      },
      {
        item_id: 'item_docking_station',
        description: 'USB-C Docking Station',
        quantity: 10,
        unit_price: 180.0,
        total: 1800.0,
      },
    ],
    total_amount: 17300.0,
    currency: 'USD',
    created_date: '2024-01-15',
    created_by: 'procurement_team',
    status: 'open',
  };

  const invoice: Invoice = {
    invoice_number: 'INV-2024-05621',
    vendor_id: vendor.vendor_id,
    po_reference: purchaseOrder.po_number,
    line_items: [
      {
        item_id: 'item_laptop_dell_5520',
        description: 'Dell Latitude 5520 Laptop',
        quantity: 10,
        unit_price: 1200.0,
        total: 12000.0,
      },
      {
        item_id: 'item_monitor_27inch',
        description: '27-inch Monitor',
        quantity: 10,
        unit_price: 365.0, // Price difference!
        total: 3650.0,
      },
      {
        item_id: 'item_docking_station',
        description: 'USB-C Docking Station',
        quantity: 11, // Quantity difference!
        unit_price: 180.0,
        total: 1980.0,
      },
    ],
    total_amount: 17630.0, // $330 more than PO
    currency: 'USD',
    invoice_date: '2024-01-28',
    due_date: '2024-02-27',
    erp_reference: 'ERP-INV-2024-00156',
  };

  const policy: ReconciliationPolicy = {
    amount_tolerance_percent: 2.0, // 2% tolerance
    quantity_tolerance_percent: 5.0, // 5% tolerance
    auto_approve_threshold: 100.0, // Auto-approve discrepancies under $100
    requires_approval_above: 200.0, // Require manager approval above $200
  };

  const reconciliation_id = `recon_${Date.now()}`;

  // Start trace for reconciliation workflow
  const trace_id = traceCapture.startTrace('finance-reconciliation-agent');
  console.log(`✓ Trace started for reconciliation: ${reconciliation_id}\n`);

  // Decision 1: PO Matching Rules
  console.log('Decision 1: Applying purchase order matching rules...');

  const matchingRules = {
    vendor_match: invoice.vendor_id === purchaseOrder.vendor_id,
    po_reference_valid: invoice.po_reference === purchaseOrder.po_number,
    currency_match: invoice.currency === purchaseOrder.currency,
    po_status_valid: purchaseOrder.status === 'open',
  };

  const allRulesPassed = Object.values(matchingRules).every((rule) => rule);
  const failedRules = Object.entries(matchingRules)
    .filter(([_, passed]) => !passed)
    .map(([rule]) => rule);

  traceCapture.logDecision(
    trace_id,
    'po_matching_rules',
    {
      reconciliation_id,
      invoice: {
        invoice_number: invoice.invoice_number,
        vendor_id: invoice.vendor_id,
        po_reference: invoice.po_reference,
        currency: invoice.currency,
        erp_reference: invoice.erp_reference,
      },
      purchase_order: {
        po_number: purchaseOrder.po_number,
        vendor_id: purchaseOrder.vendor_id,
        currency: purchaseOrder.currency,
        status: purchaseOrder.status,
      },
      matching_rules: matchingRules,
    },
    {
      rules_passed: allRulesPassed,
      failed_rules: failedRules,
      can_proceed: allRulesPassed,
    },
    allRulesPassed
      ? 'All matching rules passed: vendor, PO reference, currency, and PO status are valid'
      : `Matching failed: ${failedRules.join(', ')}. Invoice cannot be reconciled against this PO.`
  );

  if (!allRulesPassed) {
    console.log('  ✗ PO matching failed - reconciliation cannot proceed\n');
    await traceCapture.endTrace(trace_id);
    return;
  }
  console.log('  ✓ PO matching rules passed\n');

  // Action: Link to ERP system
  console.log('Action 1: Linking to ERP system...');
  traceCapture.logAction(trace_id, 'erp_system_lookup', {
    reconciliation_id,
    erp_reference: invoice.erp_reference,
    po_number: purchaseOrder.po_number,
    system: 'SAP',
    lookup_type: 'invoice_verification',
  });
  console.log('  ✓ ERP reference validated\n');

  // Decision 2: Line Item Discrepancy Detection
  console.log('Decision 2: Detecting line item discrepancies...');

  interface Discrepancy {
    item_id: string;
    description: string;
    type: 'quantity' | 'price' | 'amount';
    po_value: number;
    invoice_value: number;
    difference: number;
    difference_percent: number;
    severity: 'minor' | 'moderate' | 'major';
  }

  const discrepancies: Discrepancy[] = [];

  for (const invoiceItem of invoice.line_items) {
    const poItem = purchaseOrder.line_items.find(
      (item) => item.item_id === invoiceItem.item_id
    );

    if (!poItem) {
      continue; // Item not in PO (would be handled separately)
    }

    // Check quantity discrepancy
    if (invoiceItem.quantity !== poItem.quantity) {
      const qtyDiff = invoiceItem.quantity - poItem.quantity;
      const qtyDiffPercent =
        Math.abs((qtyDiff / poItem.quantity) * 100);

      discrepancies.push({
        item_id: invoiceItem.item_id,
        description: invoiceItem.description,
        type: 'quantity',
        po_value: poItem.quantity,
        invoice_value: invoiceItem.quantity,
        difference: qtyDiff,
        difference_percent: qtyDiffPercent,
        severity:
          qtyDiffPercent > policy.quantity_tolerance_percent
            ? 'major'
            : 'minor',
      });
    }

    // Check price discrepancy
    if (invoiceItem.unit_price !== poItem.unit_price) {
      const priceDiff = invoiceItem.unit_price - poItem.unit_price;
      const priceDiffPercent =
        Math.abs((priceDiff / poItem.unit_price) * 100);

      discrepancies.push({
        item_id: invoiceItem.item_id,
        description: invoiceItem.description,
        type: 'price',
        po_value: poItem.unit_price,
        invoice_value: invoiceItem.unit_price,
        difference: priceDiff,
        difference_percent: priceDiffPercent,
        severity:
          priceDiffPercent > policy.amount_tolerance_percent
            ? 'major'
            : 'minor',
      });
    }

    // Check total amount discrepancy
    if (invoiceItem.total !== poItem.total) {
      const amountDiff = invoiceItem.total - poItem.total;
      const amountDiffPercent =
        Math.abs((amountDiff / poItem.total) * 100);

      // Only add if not already captured by qty/price
      const alreadyReported = discrepancies.some(
        (d) => d.item_id === invoiceItem.item_id
      );
      if (!alreadyReported) {
        discrepancies.push({
          item_id: invoiceItem.item_id,
          description: invoiceItem.description,
          type: 'amount',
          po_value: poItem.total,
          invoice_value: invoiceItem.total,
          difference: amountDiff,
          difference_percent: amountDiffPercent,
          severity:
            amountDiffPercent > policy.amount_tolerance_percent
              ? 'major'
              : 'minor',
        });
      }
    }
  }

  const totalDiscrepancyAmount = invoice.total_amount - purchaseOrder.total_amount;
  const totalDiscrepancyPercent = Math.abs(
    (totalDiscrepancyAmount / purchaseOrder.total_amount) * 100
  );

  traceCapture.logDecision(
    trace_id,
    'discrepancy_detection',
    {
      reconciliation_id,
      po_number: purchaseOrder.po_number,
      invoice_number: invoice.invoice_number,
      po_line_items: purchaseOrder.line_items,
      invoice_line_items: invoice.line_items,
      policy: {
        amount_tolerance_percent: policy.amount_tolerance_percent,
        quantity_tolerance_percent: policy.quantity_tolerance_percent,
      },
    },
    {
      discrepancies_found: discrepancies.length,
      discrepancy_details: discrepancies,
      total_po_amount: purchaseOrder.total_amount,
      total_invoice_amount: invoice.total_amount,
      total_discrepancy_amount: totalDiscrepancyAmount,
      total_discrepancy_percent: totalDiscrepancyPercent.toFixed(2),
      major_discrepancies: discrepancies.filter((d) => d.severity === 'major')
        .length,
      minor_discrepancies: discrepancies.filter((d) => d.severity === 'minor')
        .length,
    },
    discrepancies.length === 0
      ? 'Perfect match: all line items match PO exactly'
      : `Found ${discrepancies.length} discrepancies totaling $${Math.abs(totalDiscrepancyAmount).toFixed(2)} (${totalDiscrepancyPercent.toFixed(2)}% variance). ` +
        `${discrepancies.filter((d) => d.severity === 'major').length} major, ` +
        `${discrepancies.filter((d) => d.severity === 'minor').length} minor. ` +
        `Details: ${discrepancies.map((d) => `${d.description}: ${d.type} difference of ${d.difference > 0 ? '+' : ''}${d.difference.toFixed(2)}`).join('; ')}`
  );

  if (discrepancies.length === 0) {
    console.log('  ✓ Perfect match - no discrepancies found\n');
  } else {
    console.log(`  ⚠ Found ${discrepancies.length} discrepancies:\n`);
    for (const disc of discrepancies) {
      console.log(
        `    - ${disc.description}: ${disc.type} ${disc.difference > 0 ? '+' : ''}${disc.difference.toFixed(2)} (${disc.difference_percent.toFixed(1)}%) [${disc.severity.toUpperCase()}]`
      );
    }
    console.log(`    Total discrepancy: $${totalDiscrepancyAmount.toFixed(2)}\n`);
  }

  // Decision 3: Exception Approval Logic
  console.log('Decision 3: Evaluating exception approval requirements...');

  const absoluteDiscrepancy = Math.abs(totalDiscrepancyAmount);
  const withinTolerance =
    totalDiscrepancyPercent <= policy.amount_tolerance_percent;
  const canAutoApprove = absoluteDiscrepancy <= policy.auto_approve_threshold;
  const requiresManagerApproval =
    absoluteDiscrepancy > policy.requires_approval_above;

  // Contextual factors that influence approval decision
  const approvalFactors = {
    vendor_reliability: vendor.reliability_score,
    vendor_relationship_years: vendor.relationship_years,
    discrepancy_within_tolerance: withinTolerance,
    discrepancy_amount_small: canAutoApprove,
    all_discrepancies_minor:
      discrepancies.every((d) => d.severity === 'minor'),
    reasonable_explanations: [] as string[],
  };

  // Analyze discrepancies for reasonable explanations
  for (const disc of discrepancies) {
    if (disc.type === 'price' && disc.difference_percent < 5) {
      approvalFactors.reasonable_explanations.push(
        `${disc.description}: minor price adjustment likely due to market fluctuation or shipping`
      );
    }
    if (disc.type === 'quantity' && Math.abs(disc.difference) === 1) {
      approvalFactors.reasonable_explanations.push(
        `${disc.description}: single-unit overage may be vendor-provided spare or damage replacement`
      );
    }
  }

  let approvalDecision: 'auto_approve' | 'requires_approval' | 'reject';
  let approvalReasoning: string;

  if (absoluteDiscrepancy === 0) {
    approvalDecision = 'auto_approve';
    approvalReasoning = 'Perfect match with PO - auto-approved';
  } else if (withinTolerance && canAutoApprove) {
    approvalDecision = 'auto_approve';
    approvalReasoning = `Discrepancy of $${absoluteDiscrepancy.toFixed(2)} (${totalDiscrepancyPercent.toFixed(2)}%) is within tolerance (${policy.amount_tolerance_percent}%) and below auto-approve threshold ($${policy.auto_approve_threshold}). `;
    if (approvalFactors.reasonable_explanations.length > 0) {
      approvalReasoning += `Reasonable explanations: ${approvalFactors.reasonable_explanations.join('; ')}. `;
    }
    approvalReasoning += `Vendor ${vendor.name} has ${vendor.reliability_score * 100}% reliability score over ${vendor.relationship_years} years.`;
  } else if (requiresManagerApproval) {
    approvalDecision = 'requires_approval';
    approvalReasoning = `Discrepancy of $${absoluteDiscrepancy.toFixed(2)} exceeds approval threshold ($${policy.requires_approval_above}). Requires manager review despite ${vendor.reliability_score * 100}% vendor reliability. `;
    if (approvalFactors.reasonable_explanations.length > 0) {
      approvalReasoning += `Potential explanations for review: ${approvalFactors.reasonable_explanations.join('; ')}.`;
    }
  } else if (!withinTolerance) {
    approvalDecision = 'reject';
    approvalReasoning = `Discrepancy of ${totalDiscrepancyPercent.toFixed(2)}% exceeds tolerance threshold (${policy.amount_tolerance_percent}%). Invoice requires vendor clarification before approval.`;
  } else {
    approvalDecision = 'requires_approval';
    approvalReasoning = `Discrepancy of $${absoluteDiscrepancy.toFixed(2)} requires manual review due to policy requirements.`;
  }

  traceCapture.logDecision(
    trace_id,
    'exception_approval',
    {
      reconciliation_id,
      po_number: purchaseOrder.po_number,
      invoice_number: invoice.invoice_number,
      discrepancy_amount: totalDiscrepancyAmount,
      discrepancy_percent: totalDiscrepancyPercent.toFixed(2),
      policy: {
        amount_tolerance_percent: policy.amount_tolerance_percent,
        auto_approve_threshold: policy.auto_approve_threshold,
        requires_approval_above: policy.requires_approval_above,
      },
      vendor_context: {
        vendor_id: vendor.vendor_id,
        name: vendor.name,
        reliability_score: vendor.reliability_score,
        relationship_years: vendor.relationship_years,
        annual_spend: vendor.total_annual_spend,
      },
      approval_factors: approvalFactors,
    },
    {
      decision: approvalDecision,
      within_tolerance: withinTolerance,
      can_auto_approve: canAutoApprove,
      requires_manager_approval: requiresManagerApproval,
      approval_amount: approvalDecision === 'auto_approve' ? invoice.total_amount : 0,
    },
    approvalReasoning
  );

  console.log(`  ${approvalDecision === 'auto_approve' ? '✓' : approvalDecision === 'reject' ? '✗' : '⚠'} Decision: ${approvalDecision.replace('_', ' ').toUpperCase()}\n`);
  console.log(`    Reasoning: ${approvalReasoning}\n`);

  // If requires approval, simulate human-in-the-loop
  if (approvalDecision === 'requires_approval') {
    console.log('Action 2: Requesting manager approval for exception...');
    traceCapture.logAction(trace_id, 'manager_approval_request', {
      reconciliation_id,
      invoice_number: invoice.invoice_number,
      po_number: purchaseOrder.po_number,
      discrepancy_amount: totalDiscrepancyAmount.toFixed(2),
      discrepancy_details: discrepancies.map((d) => ({
        item: d.description,
        type: d.type,
        difference: d.difference,
        severity: d.severity,
      })),
      vendor_name: vendor.name,
      requested_from: 'finance_manager',
      erp_reference: invoice.erp_reference,
    });
    console.log('  ✓ Approval request sent to finance manager\n');

    // Simulate manager review
    console.log('Simulating manager review...');
    const managerApproved = true; // In real system, this would wait for human input
    const managerReasoning =
      'Approved: Monitor price increase appears to be market-driven (checked recent quotes). Single extra docking station is acceptable as vendor often provides spares for high-value orders. ACME Corp is a reliable 5-year partner with 92% reliability score and $450K annual spend. Total variance of $330 (1.9%) is reasonable. Updated ERP system with approved variance.';

    traceCapture.logAction(trace_id, 'manager_approval_response', {
      reconciliation_id,
      invoice_number: invoice.invoice_number,
      approved: managerApproved,
      approved_by: 'manager_robert_martinez',
      approval_date: new Date().toISOString(),
      reasoning: managerReasoning,
      approved_amount: invoice.total_amount,
      variance_accepted: totalDiscrepancyAmount,
      erp_updated: true,
    });

    console.log(`  ✓ Manager decision: ${managerApproved ? 'APPROVED' : 'REJECTED'}`);
    console.log(`    Manager reasoning: "${managerReasoning}"\n`);

    if (managerApproved) {
      console.log('Action 3: Recording approved exception in ERP...');
      traceCapture.logAction(trace_id, 'erp_exception_recording', {
        reconciliation_id,
        erp_reference: invoice.erp_reference,
        exception_type: 'approved_variance',
        variance_amount: totalDiscrepancyAmount,
        approved_by: 'manager_robert_martinez',
        approval_reason: 'vendor_relationship_and_market_conditions',
        system: 'SAP',
      });
      console.log('  ✓ Exception recorded in ERP system\n');
    }
  }

  // If auto-approved or manager-approved, proceed with payment
  if (
    approvalDecision === 'auto_approve' ||
    (approvalDecision === 'requires_approval' && true)
  ) {
    // Decision 4: Payment Processing
    console.log('Decision 4: Determining payment processing...');

    const paymentSchedule =
      vendor.payment_terms === 'Net 30'
        ? new Date(Date.now() + 30 * 86400000)
        : new Date(Date.now() + 15 * 86400000);

    const earlyPaymentDiscount =
      vendor.payment_terms === 'Net 30' &&
      absoluteDiscrepancy === 0 &&
      vendor.reliability_score > 0.9
        ? 2.0
        : 0;

    const finalPaymentAmount =
      earlyPaymentDiscount > 0
        ? invoice.total_amount * (1 - earlyPaymentDiscount / 100)
        : invoice.total_amount;

    traceCapture.logDecision(
      trace_id,
      'payment_processing',
      {
        reconciliation_id,
        invoice_number: invoice.invoice_number,
        invoice_amount: invoice.total_amount,
        vendor_id: vendor.vendor_id,
        payment_terms: vendor.payment_terms,
        vendor_reliability: vendor.reliability_score,
        perfect_match: absoluteDiscrepancy === 0,
      },
      {
        payment_authorized: true,
        payment_amount: finalPaymentAmount.toFixed(2),
        early_payment_discount_applied: earlyPaymentDiscount > 0,
        discount_percent: earlyPaymentDiscount,
        payment_date: paymentSchedule.toISOString().split('T')[0],
        payment_method: 'ach_transfer',
      },
      earlyPaymentDiscount > 0
        ? `Payment authorized for $${finalPaymentAmount.toFixed(2)} (${earlyPaymentDiscount}% early payment discount applied). Perfect invoice match and excellent vendor reliability (${vendor.reliability_score * 100}%) qualifies for discount. Payment scheduled for ${vendor.payment_terms}.`
        : `Payment authorized for $${finalPaymentAmount.toFixed(2)}. Payment scheduled according to ${vendor.payment_terms} terms.`
    );

    console.log(`  ✓ Payment authorized: $${finalPaymentAmount.toFixed(2)}`);
    if (earlyPaymentDiscount > 0) {
      console.log(
        `    Early payment discount: ${earlyPaymentDiscount}% (saves $${(invoice.total_amount - finalPaymentAmount).toFixed(2)})`
      );
    }
    console.log(`    Scheduled date: ${paymentSchedule.toISOString().split('T')[0]}\n`);

    // Action: Initiate payment
    console.log('Action 4: Initiating payment in ERP...');
    traceCapture.logAction(trace_id, 'payment_initiation', {
      reconciliation_id,
      invoice_number: invoice.invoice_number,
      po_number: purchaseOrder.po_number,
      vendor_id: vendor.vendor_id,
      payment_amount: finalPaymentAmount.toFixed(2),
      payment_method: 'ach_transfer',
      payment_date: paymentSchedule.toISOString().split('T')[0],
      erp_reference: invoice.erp_reference,
      discount_applied: earlyPaymentDiscount,
    });
    console.log('  ✓ Payment initiated in ERP system\n');
  }

  // End trace
  console.log('Finalizing reconciliation trace...');
  await traceCapture.endTrace(trace_id);
  console.log('  ✓ Reconciliation complete\n');

  console.log('=== Demo Complete ===');
  console.log(`\nReconciliation ID: ${reconciliation_id}`);
  console.log(`Trace ID: ${trace_id}`);
  console.log(`Invoice: ${invoice.invoice_number}`);
  console.log(`PO: ${purchaseOrder.po_number}`);
  console.log(`Vendor: ${vendor.name}`);
  console.log(`Discrepancies: ${discrepancies.length}`);
  console.log(`Decision: ${approvalDecision.toUpperCase()}`);
  console.log(
    '\nThis trace captures the complete decision chain for invoice reconciliation,'
  );
  console.log(
    'including matching rules, discrepancy detection, exception approval reasoning,'
  );
  console.log('and external system integration (ERP references).');

  // Cleanup resources to allow script to exit
  await cleanup();
}

// Run the demo
runFinanceReconciliationDemo().catch((error) => {
  console.error('Demo failed:', error);
  process.exit(1);
});
