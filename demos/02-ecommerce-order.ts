/**
 * E-commerce Order Processing Demo
 *
 * This demo shows how to capture agent decisions in a realistic e-commerce
 * order processing workflow. The workflow includes inventory checks, pricing
 * calculations, fraud detection, and payment processing decisions.
 *
 * This demonstrates:
 * - Multiple sequential decisions forming a complete business process
 * - Linking decisions to business entities (order_id, customer_id)
 * - Capturing the reasoning behind each step
 * - Realistic e-commerce data structures
 */

import { traceCapture } from '../src/trace/index.ts';
import { cleanup } from '../src/db/connection.ts';

// Realistic e-commerce data structures
interface Product {
  product_id: string;
  name: string;
  price: number;
  inventory_count: number;
}

interface CartItem {
  product_id: string;
  quantity: number;
}

interface Customer {
  customer_id: string;
  email: string;
  account_age_days: number;
  previous_orders: number;
  total_spent: number;
  risk_score: number;
}

interface Order {
  order_id: string;
  customer_id: string;
  cart: CartItem[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
}

async function runEcommerceDemo() {
  console.log('=== E-commerce Order Processing Demo ===\n');

  // Sample data
  const customer: Customer = {
    customer_id: 'cust_12345',
    email: 'sarah@example.com',
    account_age_days: 45,
    previous_orders: 2,
    total_spent: 189.99,
    risk_score: 0.15, // 0-1 scale, lower is better
  };

  const cart: CartItem[] = [
    { product_id: 'prod_wireless_headphones', quantity: 1 },
    { product_id: 'prod_laptop_case', quantity: 2 },
  ];

  const inventory: Record<string, Product> = {
    prod_wireless_headphones: {
      product_id: 'prod_wireless_headphones',
      name: 'Wireless Headphones Pro',
      price: 149.99,
      inventory_count: 15,
    },
    prod_laptop_case: {
      product_id: 'prod_laptop_case',
      name: 'Laptop Case Premium',
      price: 39.99,
      inventory_count: 3,
    },
  };

  const order_id = `order_${Date.now()}`;

  // Start trace for this order processing workflow
  const trace_id = traceCapture.startTrace('ecommerce-order-agent');
  console.log(`✓ Trace started for order: ${order_id}\n`);

  // Decision 1: Inventory Check
  console.log('Decision 1: Checking inventory availability...');
  const inventoryInput = {
    order_id,
    customer_id: customer.customer_id,
    cart,
    inventory_snapshot: inventory,
  };

  const inventoryAvailable = cart.every((item) => {
    const product = inventory[item.product_id];
    return product && product.inventory_count >= item.quantity;
  });

  const outOfStockItems = cart
    .filter((item) => {
      const product = inventory[item.product_id];
      return !product || product.inventory_count < item.quantity;
    })
    .map((item) => item.product_id);

  traceCapture.logDecision(
    trace_id,
    'inventory_check',
    inventoryInput,
    {
      available: inventoryAvailable,
      out_of_stock_items: outOfStockItems,
      proceeding: inventoryAvailable,
    },
    inventoryAvailable
      ? 'All items in stock with sufficient quantity'
      : `Order blocked: items out of stock: ${outOfStockItems.join(', ')}`
  );

  if (!inventoryAvailable) {
    console.log('  ✗ Order cannot proceed - items out of stock\n');
    await traceCapture.endTrace(trace_id);
    return;
  }
  console.log('  ✓ All items available in inventory\n');

  // Decision 2: Pricing Calculation
  console.log('Decision 2: Calculating order pricing...');
  const subtotal = cart.reduce((sum, item) => {
    const product = inventory[item.product_id];
    if (!product) return sum;
    return sum + product.price * item.quantity;
  }, 0);

  const discountPercent = customer.previous_orders >= 2 ? 10 : 0;
  const discount = (subtotal * discountPercent) / 100;
  const taxRate = 0.08; // 8% sales tax
  const tax = (subtotal - discount) * taxRate;
  const total = subtotal - discount + tax;

  const pricingInput = {
    order_id,
    customer_id: customer.customer_id,
    cart_items: cart.map((item) => ({
      product_id: item.product_id,
      quantity: item.quantity,
      unit_price: inventory[item.product_id]?.price ?? 0,
    })),
    customer_tier: customer.previous_orders >= 2 ? 'returning' : 'new',
  };

  traceCapture.logDecision(
    trace_id,
    'pricing_calculation',
    pricingInput,
    {
      subtotal: subtotal.toFixed(2),
      discount_applied: discountPercent > 0,
      discount_percent: discountPercent,
      discount_amount: discount.toFixed(2),
      tax_rate: taxRate,
      tax_amount: tax.toFixed(2),
      total: total.toFixed(2),
    },
    discountPercent > 0
      ? `Applied ${discountPercent}% loyalty discount for returning customer with ${customer.previous_orders} previous orders`
      : 'No discount applied - new customer with < 2 orders'
  );
  console.log(`  ✓ Order total calculated: $${total.toFixed(2)} (subtotal: $${subtotal.toFixed(2)}, discount: -$${discount.toFixed(2)}, tax: +$${tax.toFixed(2)})\n`);

  // Decision 3: Fraud Detection
  console.log('Decision 3: Performing fraud risk assessment...');
  const riskFactors = [];
  let riskLevel = 'low';

  if (customer.account_age_days < 30) {
    riskFactors.push('new_account');
  }
  if (total > 500) {
    riskFactors.push('high_value_order');
  }
  if (customer.risk_score > 0.5) {
    riskFactors.push('high_customer_risk_score');
  }

  if (riskFactors.length >= 2 || customer.risk_score > 0.7) {
    riskLevel = 'high';
  } else if (riskFactors.length === 1 || customer.risk_score > 0.3) {
    riskLevel = 'medium';
  }

  const requiresReview = riskLevel === 'high';

  traceCapture.logDecision(
    trace_id,
    'fraud_detection',
    {
      order_id,
      customer_id: customer.customer_id,
      order_total: total.toFixed(2),
      customer_profile: {
        account_age_days: customer.account_age_days,
        previous_orders: customer.previous_orders,
        total_spent: customer.total_spent,
        risk_score: customer.risk_score,
      },
    },
    {
      risk_level: riskLevel,
      risk_factors: riskFactors,
      requires_manual_review: requiresReview,
      auto_approved: !requiresReview,
    },
    requiresReview
      ? `Order flagged for manual review due to risk factors: ${riskFactors.join(', ')}`
      : `Order approved automatically - ${riskLevel} risk with ${riskFactors.length} risk factors`
  );

  if (requiresReview) {
    console.log('  ⚠ Order flagged for manual fraud review\n');
    await traceCapture.endTrace(trace_id);
    return;
  }
  console.log(`  ✓ Fraud check passed - ${riskLevel} risk\n`);

  // Decision 4: Payment Processing Decision
  console.log('Decision 4: Determining payment processing strategy...');
  const paymentMethod =
    total > 100 ? 'authorize_and_capture' : 'immediate_charge';
  const processorSelection =
    customer.previous_orders > 5 ? 'primary_processor' : 'secondary_processor';

  traceCapture.logDecision(
    trace_id,
    'payment_processing_strategy',
    {
      order_id,
      customer_id: customer.customer_id,
      total: total.toFixed(2),
      customer_history: {
        previous_orders: customer.previous_orders,
        total_spent: customer.total_spent,
      },
    },
    {
      payment_method: paymentMethod,
      processor: processorSelection,
      authorization_required: total > 100,
    },
    total > 100
      ? 'Using authorize-and-capture for orders over $100 to allow for order modifications before shipment'
      : 'Using immediate charge for orders under $100 to minimize processing fees'
  );
  console.log(`  ✓ Payment strategy: ${paymentMethod} via ${processorSelection}\n`);

  // Action: Process Payment
  console.log('Action 1: Processing payment...');
  traceCapture.logAction(trace_id, 'payment_gateway_call', {
    order_id,
    processor: processorSelection,
    method: paymentMethod,
    amount: total.toFixed(2),
    currency: 'USD',
  });
  console.log('  ✓ Payment processed successfully\n');

  // Decision 5: Inventory Reservation
  console.log('Decision 5: Reserving inventory...');
  const reservationStrategy =
    cart.some((item) => {
      const product = inventory[item.product_id];
      return product && product.inventory_count < 10;
    })
      ? 'immediate_reserve'
      : 'deferred_reserve';

  traceCapture.logDecision(
    trace_id,
    'inventory_reservation',
    {
      order_id,
      cart,
      inventory_levels: cart.map((item) => ({
        product_id: item.product_id,
        available: inventory[item.product_id]?.inventory_count ?? 0,
        requested: item.quantity,
      })),
    },
    {
      strategy: reservationStrategy,
      items_reserved: cart.map((item) => ({
        product_id: item.product_id,
        quantity: item.quantity,
      })),
    },
    reservationStrategy === 'immediate_reserve'
      ? 'Low stock detected on some items - reserving immediately to prevent overselling'
      : 'Sufficient inventory - using deferred reservation to maintain flexibility'
  );
  console.log(`  ✓ Inventory reserved using ${reservationStrategy} strategy\n`);

  // Decision 6: Order Fulfillment Routing
  console.log('Decision 6: Routing order for fulfillment...');
  const fulfillmentCenter = total > 200 ? 'premium_warehouse' : 'standard_warehouse';
  const shippingPriority = customer.total_spent > 500 ? 'expedited' : 'standard';

  traceCapture.logDecision(
    trace_id,
    'fulfillment_routing',
    {
      order_id,
      customer_id: customer.customer_id,
      order_value: total.toFixed(2),
      customer_lifetime_value: customer.total_spent,
      customer_tier: customer.previous_orders >= 2 ? 'returning' : 'new',
    },
    {
      fulfillment_center: fulfillmentCenter,
      shipping_priority: shippingPriority,
      estimated_ship_date: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    },
    `Routing to ${fulfillmentCenter} with ${shippingPriority} shipping based on customer lifetime value and order size`
  );
  console.log(`  ✓ Order routed to ${fulfillmentCenter} for ${shippingPriority} shipping\n`);

  // Action: Create Fulfillment Request
  console.log('Action 2: Creating fulfillment request...');
  traceCapture.logAction(trace_id, 'fulfillment_system_call', {
    order_id,
    fulfillment_center: fulfillmentCenter,
    priority: shippingPriority,
    items: cart,
  });
  console.log('  ✓ Fulfillment request created\n');

  // End trace
  console.log('Finalizing order trace...');
  await traceCapture.endTrace(trace_id);
  console.log('  ✓ Order processing complete\n');

  console.log('=== Demo Complete ===');
  console.log(`\nOrder ID: ${order_id}`);
  console.log(`Trace ID: ${trace_id}`);
  console.log(`Customer: ${customer.email}`);
  console.log(`Total: $${total.toFixed(2)}`);
  console.log(
    '\nThis trace captures the complete decision chain for order processing.'
  );
  console.log(
    'Each decision links to the order_id and customer_id for easy querying.'
  );

  // Cleanup resources to allow script to exit
  await cleanup();
}

// Run the demo
runEcommerceDemo().catch((error) => {
  console.error('Demo failed:', error);
  process.exit(1);
});
