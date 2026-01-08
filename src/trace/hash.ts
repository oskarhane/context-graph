import type { TraceData } from './capture.ts';

/**
 * Recursively sort object keys for stable JSON stringification
 */
function sortKeys(obj: any): any {
  if (obj === null || typeof obj !== 'object' || obj instanceof Date) {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(sortKeys);
  }

  const sorted: Record<string, any> = {};
  Object.keys(obj)
    .sort()
    .forEach((key) => {
      sorted[key] = sortKeys(obj[key]);
    });

  return sorted;
}

/**
 * Generate SHA-256 hash of trace data for immutability verification
 */
export async function generateTraceHash(trace: TraceData): Promise<string> {
  // Create canonical representation of trace data
  const canonical = {
    trace_id: trace.trace_id,
    agent_id: trace.agent_id,
    timestamp: trace.timestamp.toISOString(),
    decisions: trace.decisions.map(d => ({
      id: d.id,
      timestamp: d.timestamp.toISOString(),
      decision_type: d.decision_type,
      input_data: d.input_data,
      output_data: d.output_data,
      reasoning: d.reasoning,
    })),
    actions: trace.actions.map(a => ({
      id: a.id,
      timestamp: a.timestamp.toISOString(),
      action_type: a.action_type,
      data: a.data,
    })),
  };

  // Sort all keys recursively for stable hashing
  const sorted = sortKeys(canonical);

  // Convert to stable JSON string
  const jsonString = JSON.stringify(sorted);

  // Generate SHA-256 hash
  const encoder = new TextEncoder();
  const data = encoder.encode(jsonString);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);

  // Convert to hex string
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

  return hashHex;
}

/**
 * Verify trace hash integrity
 */
export async function verifyTraceHash(
  trace: TraceData,
  expectedHash: string
): Promise<{ valid: boolean; computed_hash: string; original_hash: string }> {
  const computedHash = await generateTraceHash(trace);

  return {
    valid: computedHash === expectedHash,
    computed_hash: computedHash,
    original_hash: expectedHash,
  };
}
