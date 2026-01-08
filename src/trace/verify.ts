import { getDriver, getDatabaseName } from '../db/connection.ts';
import type { TraceData } from './capture.ts';
import { verifyTraceHash } from './hash.ts';

export type VerificationResult = {
  valid: boolean;
  original_hash: string;
  computed_hash: string;
  trace_id: string;
};

/**
 * Verify trace integrity by comparing stored hash with computed hash
 */
export async function verifyTrace(traceId: string): Promise<VerificationResult | null> {
  const driver = getDriver();
  const database = getDatabaseName();
  const session = driver.session({ database });

  try {
    // Fetch trace with all decisions and actions
    const result = await session.run(
      `
      MATCH (t:TraceNode {id: $trace_id})
      MATCH (a:AgentNode)-[:STARTED_TRACE]->(t)
      OPTIONAL MATCH (t)-[cd:CONTAINS]->(d:DecisionNode)
      OPTIONAL MATCH (t)-[ca:CONTAINS]->(ac:ActionNode)
      RETURN t, a.id as agent_id,
        collect(DISTINCT {
          node: d,
          order: cd.order
        }) as decisions,
        collect(DISTINCT {
          node: ac,
          order: ca.order
        }) as actions
      `,
      { trace_id: traceId }
    );

    if (result.records.length === 0) {
      return null;
    }

    const record = result.records[0];
    const traceNode = record?.get('t').properties;
    const agentId = record?.get('agent_id');
    const decisionsRaw = record?.get('decisions') || [];
    const actionsRaw = record?.get('actions') || [];

    if (!traceNode || !agentId) {
      return null;
    }

    // Filter out null nodes and sort by order
    const decisions = decisionsRaw
      .filter((d: any) => d.node !== null)
      .sort((a: any, b: any) => a.order - b.order)
      .map((d: any) => {
        const props = d.node.properties;
        return {
          id: props.id,
          timestamp: new Date(props.timestamp),
          decision_type: props.decision_type,
          input_data: JSON.parse(props.input_data || '{}'),
          output_data: JSON.parse(props.output_data || '{}'),
          reasoning: props.reasoning,
        };
      });

    const actions = actionsRaw
      .filter((a: any) => a.node !== null)
      .sort((a: any, b: any) => a.order - b.order)
      .map((a: any) => {
        const props = a.node.properties;
        return {
          id: props.id,
          timestamp: new Date(props.timestamp),
          action_type: props.action_type,
          data: JSON.parse(props.data || '{}'),
        };
      });

    // Reconstruct TraceData
    const traceData: TraceData = {
      trace_id: traceNode.id,
      agent_id: agentId,
      timestamp: new Date(traceNode.timestamp),
      decisions,
      actions,
    };

    const originalHash = traceNode.content_hash;
    if (!originalHash) {
      throw new Error('Trace does not have content_hash (not immutable)');
    }

    // Verify hash
    const verification = await verifyTraceHash(traceData, originalHash);

    return {
      valid: verification.valid,
      original_hash: verification.original_hash,
      computed_hash: verification.computed_hash,
      trace_id: traceId,
    };
  } finally {
    await session.close();
  }
}
