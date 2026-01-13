# Demo Verification Documentation

## Current Status

**Last verified:** 2026-01-13
**Status:** ✅ All demos passing (9/9)
**Database:** Neo4j (default: `demo`)

All demos (01-09) execute successfully and produce expected output patterns. The verification system includes automated checks for completion markers, trace IDs, and output validation.

## Verification Process

### Quick Start

Run all demos with automated validation:

```bash
bun run verify-demos
```

Expected output:
```
=== Demo Verification Script ===
Target database: demo

📝 Running 01-basic-trace.ts...
  ✓ 01-basic-trace.ts passed
...
✅ All demos passed!
```

### Custom Database Target

Use a different Neo4j database:

```bash
NEO4J_DATABASE=testdb bun run verify-demos
```

The verification script will:
1. Create the database if it doesn't exist
2. Clear it before each demo run
3. Output the target database name

### Manual Database Clearing

Clear the target database manually:

```bash
bun run clear-db
```

With custom database:
```bash
NEO4J_DATABASE=testdb bun run clear-db
```

## Issues Found and Fixes Applied

### Initial Verification (US-001 Baseline)

**Date:** 2026-01-13 (iteration 1)

**Results:**
- Passed: 6/9 demos (01-06)
- Failed: 3/9 demos (07, 08, 09)

**Issues identified:**
1. Demo 07: Pattern mismatch in verification script
2. Demo 08: Pattern mismatch in verification script
3. Demo 09: Missing completion marker, no API key validation

### Fixes Applied (US-002)

#### Demo 07 & 08: Pattern Matching
**Root cause:** Verification script expected patterns that were present but not matched correctly.

**Fix:**
- Demo 07: Verified pattern "New trace ID:" exists in output
- Demo 08: Updated pattern to match actual output "Processed trace IDs:"

#### Demo 09: Completion Marker & API Key
**Root cause:** Demo lacked completion marker and didn't validate ANTHROPIC_API_KEY.

**Fixes applied:**
1. Added API key validation (lines 246-252 in 09-full-demo-agent.ts):
   - Checks for ANTHROPIC_API_KEY environment variable
   - Exits with clear error message if missing
2. Added "=== Demo Complete ===" marker at end (line 284)
3. Updated verification patterns to match actual output

#### Verification Script: Completion Handling
**Root cause:** Process terminated too quickly after completion marker.

**Fix:** Added 2-second grace period after completion marker to capture final output.

### Final Status (US-003)

**Results:** ✅ All 9/9 demos passing

All demos now:
- Exit with code 0
- Produce expected output patterns
- Include trace IDs in output
- Show completion markers
- Clear database before each run

## Expected Output Format

Each demo produces:

### Required Elements
1. **Trace ID(s):** One or more trace identifiers
   - Formats: "Trace ID:", "trace_id:", "New trace ID:", etc.
2. **Completion Marker:** "=== Demo Complete ==="
3. **Demo-specific output:** See patterns below

### Demo-specific Patterns

| Demo | Expected Patterns |
|------|-------------------|
| 01 | "Basic Trace Capture Demo", "Trace started with ID" |
| 02 | "E-commerce Order Processing", "Trace ID:" |
| 03 | "Customer Support Ticket Triage Demo", "Trace ID:" |
| 04 | "Financial Reconciliation Demo", "Trace ID:" |
| 05 | "Multi-Agent Coordination Demo", "Agent Coordination Chain" |
| 06 | "Trace Replay & Debug Demo", "Trace started:" |
| 07 | "Query Precedent Demo", "New trace ID:" |
| 08 | "Bulk Trace Analysis Demo", "Processed trace IDs:" |
| 09 | "Loan Approval Agent", "Starting trace:", "Trace completed" |

## Troubleshooting Common Issues

### Demo Times Out

**Symptom:** Demo exceeds timeout threshold (30s for 01-08, 60s for 09)

**Causes:**
1. Neo4j database not running or not accessible
2. Network latency to database
3. Database under heavy load
4. Demo 09: Anthropic API slow or rate-limited

**Solutions:**
1. Verify Neo4j is running: check connection at `localhost:7687`
2. Check `.env` file has correct Neo4j credentials
3. Increase timeouts in `scripts/verify-demos.ts` if needed
4. For demo 09: verify ANTHROPIC_API_KEY is valid

### Missing Expected Output

**Symptom:** "Missing expected output: <pattern>"

**Causes:**
1. Demo code changed but patterns not updated
2. Database state affects output
3. Environment variables not set

**Solutions:**
1. Run demo manually: `bun run demos/XX-demo.ts`
2. Compare output to expected patterns in `scripts/verify-demos.ts`
3. Check database was cleared before demo run
4. Verify all required environment variables set

### Demo 09 Skipped

**Symptom:** "⚠️ Skipping 09-full-demo-agent.ts (ANTHROPIC_API_KEY not set)"

**Cause:** ANTHROPIC_API_KEY environment variable not configured

**Solution:** Set API key in `.env` file:
```bash
ANTHROPIC_API_KEY=sk-ant-api03-...
```

Or provide via environment:
```bash
ANTHROPIC_API_KEY=sk-... bun run verify-demos
```

### Database Creation Fails

**Symptom:** "Failed to create database" or permission errors

**Causes:**
1. Neo4j user lacks database creation privileges
2. Database name invalid (must be alphanumeric, dots, dashes only)
3. Neo4j Community Edition (single database only)

**Solutions:**
1. Grant CREATE DATABASE privilege to Neo4j user
2. Use valid database name (no underscores or special chars)
3. For Community Edition: use default `neo4j` database
4. Manually create database in Neo4j Browser first

### Connection Refused

**Symptom:** "Neo4j connection failed" or ECONNREFUSED

**Causes:**
1. Neo4j not running
2. Wrong host/port in `.env`
3. Firewall blocking connection

**Solutions:**
1. Start Neo4j: `neo4j start` or check Docker container
2. Verify `.env` settings: NEO4J_URI, NEO4J_USER, NEO4J_PASSWORD
3. Test connection manually via Neo4j Browser

## Edge Cases and Limitations

### Database Naming Constraints

**Constraint:** Neo4j database names must contain only alphanumeric characters, dots (.), and dashes (-).

**Impact:** Cannot use underscores or other special characters.

**Example:**
```bash
# ❌ Invalid
NEO4J_DATABASE=test_verify bun run verify-demos

# ✅ Valid
NEO4J_DATABASE=testverify bun run verify-demos
NEO4J_DATABASE=test-verify bun run verify-demos
NEO4J_DATABASE=test.verify bun run verify-demos
```

### Demo 09 API Dependency

**Limitation:** Demo 09 requires Anthropic API access.

**Behavior:**
- If ANTHROPIC_API_KEY not set: demo exits early with error (not counted as failure)
- If API key invalid: demo fails with authentication error
- If API rate limited: demo may timeout or fail

**Workaround:** Run verification without demo 09:
```bash
# Remove demo 09 from demoFiles array in scripts/verify-demos.ts
# Or set ANTHROPIC_API_KEY even if not using
```

### Timeout Thresholds

**Current timeouts:**
- Demos 01-08: 30 seconds
- Demo 09: 60 seconds

**Risk:** Slow database or network may cause false failures.

**Adjustment:** Edit `scripts/verify-demos.ts` line 90 to increase timeouts if needed.

### Database State Isolation

**Guarantee:** Each demo starts with clean database (all nodes/relationships deleted).

**Limitation:** Only clears graph data, not Neo4j indices, constraints, or schema.

**Impact:** Demos creating indices/constraints may affect subsequent runs.

**Mitigation:** Demos should use unique constraint/index names or check existence before creation.

### Concurrent Execution

**Limitation:** Verification runs demos sequentially, not in parallel.

**Reason:** Ensures database isolation between demos.

**Impact:** Full verification takes ~2-3 minutes depending on system.

### Output Buffering

**Behavior:** Verification captures stdout/stderr during demo execution.

**Limitation:** Extremely large output (>10MB) may cause memory issues.

**Mitigation:** Demos should limit verbose output or use streaming.

## Enhancement History

### US-005: Timeout Handling (2026-01-13)

**Added:**
- Timeout values in error messages
- Partial stdout capture before timeout
- Clear format: "Demo timed out after 30000ms"

**Example error:**
```
✗ 05-multi-agent.ts failed: Demo timed out after 30000ms
```

### US-006: Output Validation (2026-01-13)

**Added:**
1. Trace ID validation for all demos
   - Checks multiple formats: "Trace ID:", "trace_id", "New trace ID:", etc.
2. Explicit completion marker validation
   - Verifies marker appears in output, not just used for process control
3. Error message detection
   - Catches demos that exit 0 but print errors
   - Detects patterns: "❌ Error:", "Error in ", "Failed to ", "Exception:", etc.

**Example validations:**
```
✗ 02-ecommerce.ts failed: Missing expected output: Trace ID:
✗ 07-query.ts failed: Missing completion marker: === Demo Complete ===
✗ 03-support.ts failed: Demo output contains error messages despite exit code 0
```

## Verification Script Details

**Location:** `scripts/verify-demos.ts`

**Functionality:**
1. Reads NEO4J_DATABASE env var (defaults to `demo`)
2. For each demo (01-09):
   - Clears target database
   - Spawns demo process with timeout
   - Captures stdout/stderr
   - Validates exit code (must be 0)
   - Validates expected output patterns
   - Validates trace ID presence
   - Validates completion marker
   - Detects error messages
3. Reports summary: passed/failed/skipped counts
4. Exits with code 0 if all pass, 1 if any fail

**Key validation logic:**
- Lines 186-204: Trace ID validation
- Lines 206-216: Completion marker validation
- Lines 218-242: Error message detection
- Line 90: Timeout configuration (30s/60s)

## Running Individual Demos

For debugging, run demos individually:

```bash
bun run demos/01-basic-trace.ts
bun run demos/02-ecommerce-order.ts
# ... etc
```

Manual runs don't clear the database automatically. Clear first if needed:
```bash
bun run clear-db
bun run demos/01-basic-trace.ts
```

## Multi-Database Testing

**Verified configurations:**
1. Default database (`demo`)
2. Custom database (`testverify`)

Both configurations passed all demos successfully on 2026-01-13.

**Test command:**
```bash
NEO4J_DATABASE=testverify bun run verify-demos
```

**Output includes database name:**
```
Target database: testverify
```
