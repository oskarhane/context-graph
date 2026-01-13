# PRD: Demo Files Verification and Enhancement

## Introduction

Ensure all 9 demo files in `demos/` execute correctly and enhance the verification script with improved checks and multi-database testing. This involves running the existing `verify-demos` script, fixing any broken demos, improving verification coverage, and ensuring demos work across different database configurations.

## Goals

- All 9 demos pass `verify-demos` script successfully
- Identify and fix root causes of any demo failures
- Enhance verification script with better checks and reporting
- Verify demos work with multiple database targets (default + custom)
- Document verification process and any issues discovered

## User Stories

### [x] US-001: Run initial verification baseline
**Description:** As a developer, I need to establish current state of all demos to identify failures.

**Acceptance Criteria:**
- [x] Run `bun run verify-demos` against default 'demo' database
- [x] Document which demos pass/fail
- [x] Capture full error output for any failures
- [x] Example: if demo 03 fails -> capture stderr and exit code
- [x] Note: demo 09 may be skipped if no ANTHROPIC_API_KEY (acceptable)

### [x] US-002: Fix failing demos
**Description:** As a developer, I need all demos to execute without errors so users can run them reliably.

**Acceptance Criteria:**
- [x] Identify root cause for each failing demo
- [x] Fix code issues (imports, syntax, logic errors)
- [x] Fix data/dependency issues (missing setup, wrong assumptions)
- [x] Each fixed demo produces expected output patterns from `expectedPatterns` map
- [x] Each fixed demo reaches completion marker from `completionMarkers` map
- [x] Document what was broken and how it was fixed
- [x] Typecheck passes for all modified demo files

### [x] US-003: Verify all demos pass
**Description:** As a developer, I need confirmation that all demos now work correctly.

**Acceptance Criteria:**
- [x] Run `bun run verify-demos` - all demos pass
- [x] Output shows: "✓" for each demo 01-08
- [x] Output shows: "⊘ 09-full-demo-agent.ts" if no API key (acceptable)
- [x] Summary shows: "X/X demos passed" (or X/8 if demo 09 skipped)
- [x] Exit code 0
- [x] No timeout failures (30s limit for 01-08, 60s for 09)

### [x] US-004: Test multi-database verification
**Description:** As a developer, I need to verify demos work with custom database names for isolation.

**Acceptance Criteria:**
- [x] Run `NEO4J_DATABASE=testverify bun run verify-demos` (note: Neo4j db names cannot have underscores)
- [x] All demos pass against custom database
- [x] Database cleared before each demo run
- [x] No interference between demo runs
- [x] Database name appears in verification output
- [x] Example: output shows "Target database: testverify"

### [x] US-005: Enhance verification script - timeout handling
**Description:** As a developer, I want better timeout reporting to debug slow demos.

**Acceptance Criteria:**
- [x] When demo times out, output shows which demo and timeout threshold
- [x] Example: "✗ 05-multi-agent.ts failed: Demo timed out after 30000ms"
- [x] Timeout value visible in error message
- [x] Partial stdout captured before timeout for debugging
- [x] Typecheck passes

### [x] US-006: Enhance verification script - output validation
**Description:** As a developer, I want stronger output validation to catch silent failures.

**Acceptance Criteria:**
- [x] Verify each demo produces Trace ID in output
- [x] Verify completion marker appears (not just patterns)
- [x] Report missing patterns specifically
- [x] Example: "✗ 02-ecommerce-order.ts failed: Missing expected output: Trace ID:"
- [x] Negative case: demo exits 0 but prints error -> caught as failure
- [x] Typecheck passes

### [x] US-007: Document verification process
**Description:** As a developer, I need clear documentation of what was verified and how.

**Acceptance Criteria:**
- [x] Create `demos/VERIFICATION.md` documenting:
  - Current status: all demos passing
  - Issues found and fixes applied
  - How to run verification (default and custom DB)
  - Expected output format
  - Troubleshooting common issues
- [x] Update `demos/README.md` if verification process changed
- [x] Document any edge cases or limitations discovered

## Functional Requirements

- FR-1: Run verify-demos script and establish baseline status for all 9 demos
- FR-2: Fix any failing demos by addressing root causes (code bugs, data issues, dependencies)
- FR-3: Ensure all demos (01-08) pass verification consistently
- FR-4: Demo 09 skipped gracefully if ANTHROPIC_API_KEY not set
- FR-5: Test verification against custom database name (not just default 'demo')
- FR-6: Enhance verification script to report timeout values in error messages
- FR-7: Enhance verification script to validate Trace ID presence in all demo outputs
- FR-8: Enhance verification script to verify completion markers, not just patterns
- FR-9: Document verification results, issues found, and fixes applied
- FR-10: All code changes pass typecheck

## Non-Goals

- Not creating new demos (only fixing existing 01-09)
- Not modifying demo behavior/functionality (only fixing bugs)
- Not adding test coverage beyond verify-demos script
- Not requiring ANTHROPIC_API_KEY for verification to pass (demo 09 can be skipped)
- Not parallelizing demo execution (sequential is fine)
- Not adding performance benchmarks

## Technical Considerations

- Existing `scripts/verify-demos.ts` should be enhanced, not rewritten
- Demos use Neo4j database - must be running and configured
- Demo 09 requires Anthropic API - graceful skip if not available
- Verification clears database before each demo to ensure isolation
- Each demo has expected patterns and completion markers defined
- Timeouts: 30s for demos 01-08, 60s for demo 09

## Success Metrics

- `bun run verify-demos` exits with code 0
- All 8 demos (or 9 with API key) pass verification
- Verification runs successfully against both default and custom database
- Enhanced error messages provide actionable debugging info
- Zero undiagnosed failures

## Open Questions

- Should verification run in CI/CD pipeline?
- Should we test with Neo4j connection failures?
- Should completion markers be configurable per demo?
