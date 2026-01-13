import { spawn } from "bun";
import { closeDriver } from "../src/db/connection.ts";

/**
 * Demo verification script
 * Runs all demos 01-09 sequentially, validates output, reports pass/fail
 */

interface DemoResult {
  name: string;
  exitCode: number;
  stdout: string;
  stderr: string;
  passed: boolean;
  failureReason?: string;
}

// Demo list in order
const demos = [
  "01-basic-trace.ts",
  "02-ecommerce-order.ts",
  "03-support-ticket.ts",
  "04-finance-reconciliation.ts",
  "05-multi-agent.ts",
  "06-replay-debug.ts",
  "07-query-precedent.ts",
  "08-bulk-analysis.ts",
  "09-full-demo-agent.ts",
];

// Expected output patterns per demo
const expectedPatterns: Record<string, string[]> = {
  "01-basic-trace.ts": ["Basic Trace Capture Demo", "Trace started with ID", "Demo Complete"],
  "02-ecommerce-order.ts": ["E-commerce Order Processing", "Trace ID:"],
  "03-support-ticket.ts": ["Customer Support Ticket Triage Demo", "Trace ID:"],
  "04-finance-reconciliation.ts": ["Financial Reconciliation Demo", "Trace ID:"],
  "05-multi-agent.ts": ["Multi-Agent Coordination Demo", "Agent Coordination Chain"],
  "06-replay-debug.ts": ["Trace Replay & Debug Demo", "Trace started:"],
  "07-query-precedent.ts": ["Querying Traces for Precedent Demo", "New trace ID:"],
  "08-bulk-analysis.ts": ["Bulk Trace Processing Demo", "trace IDs:"],
  "09-full-demo-agent.ts": ["Loan Approval Agent", "Starting trace:", "Trace completed"],
};

// Completion markers that indicate demo finished
const completionMarkers: Record<string, string> = {
  "01-basic-trace.ts": "Demo Complete",
  "02-ecommerce-order.ts": "Demo Complete",
  "03-support-ticket.ts": "Demo Complete",
  "04-finance-reconciliation.ts": "Demo Complete",
  "05-multi-agent.ts": "Demo Complete",
  "06-replay-debug.ts": "Demo Complete",
  "07-query-precedent.ts": "Demo Complete",
  "08-bulk-analysis.ts": "Demo Complete",
  "09-full-demo-agent.ts": "Demo Complete",
};

/**
 * Runs a single demo and captures output
 */
async function runDemo(demoName: string, dbName: string): Promise<DemoResult> {
  console.log(`\n📝 Running ${demoName}...`);

  // Clear database before demo
  console.log(`  Clearing database '${dbName}'...`);
  const clearProc = spawn(["bun", "run", "scripts/clear-db.ts"], {
    env: { ...process.env, NEO4J_DATABASE: dbName },
    stdout: "pipe",
    stderr: "pipe",
  });

  await clearProc.exited;
  if (clearProc.exitCode !== 0) {
    return {
      name: demoName,
      exitCode: clearProc.exitCode || 1,
      stdout: "",
      stderr: await new Response(clearProc.stderr).text(),
      passed: false,
      failureReason: `Database clear failed (exit code ${clearProc.exitCode})`,
    };
  }

  // Run the demo
  const demoProc = spawn(["bun", "run", `demos/${demoName}`], {
    env: { ...process.env, NEO4J_DATABASE: dbName },
    stdout: "pipe",
    stderr: "pipe",
  });

  const timeout = demoName === "09-full-demo-agent.ts" ? 60000 : 30000; // 60s for API demo, 30s for others

  // Capture stdout/stderr while watching for completion
  let stdout = "";
  let stderr = "";
  const completionMarker = completionMarkers[demoName];

  const reader = demoProc.stdout.getReader();
  const errReader = demoProc.stderr.getReader();
  const decoder = new TextDecoder();

  let completionSeen = false;
  const readStdout = async () => {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        stdout += chunk;

        // Mark completion seen, but keep reading
        if (completionMarker && !completionSeen && stdout.includes(completionMarker)) {
          completionSeen = true;
          // After completion marker, wait 2s for final output then kill
          setTimeout(() => {
            demoProc.kill();
          }, 2000);
        }
      }
    } catch (e) {
      // Stream closed or process killed
    }
  };

  const readStderr = async () => {
    try {
      while (true) {
        const { done, value } = await errReader.read();
        if (done) break;
        stderr += decoder.decode(value, { stream: true });
      }
    } catch (e) {
      // Process killed, expected
    }
  };

  const timeoutPromise = new Promise<void>((_, reject) => {
    setTimeout(() => reject(new Error(`Demo timed out after ${timeout}ms`)), timeout);
  });

  try {
    await Promise.race([
      Promise.all([readStdout(), readStderr(), demoProc.exited]),
      timeoutPromise
    ]);
  } catch (error) {
    demoProc.kill();
    return {
      name: demoName,
      exitCode: 124, // timeout exit code
      stdout,
      stderr: error instanceof Error ? error.message : "Timeout",
      passed: false,
      failureReason: `Demo timed out after ${timeout}ms`,
    };
  }

  const exitCode = demoProc.exitCode || 0;

  // Don't fail on SIGTERM (9) since we kill after completion
  if (exitCode !== 0 && exitCode !== 9) {
    return {
      name: demoName,
      exitCode,
      stdout,
      stderr,
      passed: false,
      failureReason: `Exit code ${exitCode}`,
    };
  }

  // Check expected output patterns
  const patterns = expectedPatterns[demoName] || [];
  const missingPatterns = patterns.filter((pattern) => !stdout.includes(pattern));

  if (missingPatterns.length > 0) {
    return {
      name: demoName,
      exitCode,
      stdout,
      stderr,
      passed: false,
      failureReason: `Missing expected output: ${missingPatterns.join(", ")}`,
    };
  }

  // Verify Trace ID appears in output (all demos should produce a trace ID)
  const traceIdPatterns = [
    "Trace ID:",
    "trace_id",
    "Trace ID for",
    "New trace ID:",
    "trace IDs:",
  ];
  const hasTraceId = traceIdPatterns.some((pattern) => stdout.includes(pattern));
  if (!hasTraceId) {
    return {
      name: demoName,
      exitCode,
      stdout,
      stderr,
      passed: false,
      failureReason: "Missing expected output: Trace ID:",
    };
  }

  // Verify completion marker appears (not just used for process control)
  if (completionMarker && !stdout.includes(completionMarker)) {
    return {
      name: demoName,
      exitCode,
      stdout,
      stderr,
      passed: false,
      failureReason: `Missing completion marker: ${completionMarker}`,
    };
  }

  // Check for error indicators in stdout (negative case: demo exits 0 but prints error)
  // Only check for actual error messages, not words that happen to contain "error"
  const errorIndicators = [
    "❌ Error:",
    "✗ Error:",
    "Error in ",
    "ERROR:",
    "Failed to ",
    "FAILED:",
    "Exception:",
    "Uncaught",
    "throw ",
    "rejection:",
  ];
  const hasError = errorIndicators.some((indicator) => stdout.includes(indicator));
  if (hasError) {
    return {
      name: demoName,
      exitCode,
      stdout,
      stderr,
      passed: false,
      failureReason: "Demo output contains error messages despite exit code 0",
    };
  }

  return {
    name: demoName,
    exitCode,
    stdout,
    stderr,
    passed: true,
  };
}

/**
 * Main verification function
 */
async function verifyDemos() {
  console.log("=== Demo Verification Script ===\n");

  // Determine target database
  const targetDb = process.env.NEO4J_DATABASE || "demo";
  console.log(`Target database: ${targetDb}`);

  // Check for ANTHROPIC_API_KEY for demo 09
  const hasAnthropicKey = !!process.env.ANTHROPIC_API_KEY;
  if (!hasAnthropicKey) {
    console.log("⚠️  ANTHROPIC_API_KEY not set - demo 09 will be skipped\n");
  }

  const results: DemoResult[] = [];
  const demosToRun = hasAnthropicKey ? demos : demos.slice(0, -1); // Skip demo 09 if no API key
  const skippedDemos = hasAnthropicKey ? [] : ["09-full-demo-agent.ts"];

  // Run all demos
  for (const demo of demosToRun) {
    const result = await runDemo(demo, targetDb);
    results.push(result);

    if (result.passed) {
      console.log(`  ✓ ${demo} passed`);
    } else {
      console.log(`  ✗ ${demo} failed: ${result.failureReason}`);
    }
  }

  // Print summary
  console.log("\n=== Verification Summary ===");
  console.log(`Total demos: ${demos.length}`);
  console.log(`Run: ${demosToRun.length}`);
  console.log(`Skipped: ${skippedDemos.length}`);
  console.log(`Passed: ${results.filter((r) => r.passed).length}`);
  console.log(`Failed: ${results.filter((r) => !r.passed).length}\n`);

  // Print detailed results
  for (const result of results) {
    const icon = result.passed ? "✓" : "✗";
    const status = result.passed ? "passed" : `failed: ${result.failureReason}`;
    console.log(`${icon} ${result.name} ${status}`);
  }

  if (skippedDemos.length > 0) {
    console.log("\nSkipped demos:");
    for (const demo of skippedDemos) {
      console.log(`  ⊘ ${demo} (ANTHROPIC_API_KEY not set)`);
    }
  }

  // Exit with error if any demo failed
  const hasFailed = results.some((r) => !r.passed);
  if (hasFailed) {
    console.log("\n❌ Some demos failed");
    process.exit(1);
  }

  console.log("\n✅ All demos passed!");
  process.exit(0);
}

// Run verification
verifyDemos().catch((error) => {
  console.error("Verification script failed:", error);
  process.exit(1);
});
