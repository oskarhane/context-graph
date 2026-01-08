import { traceQueries, type TraceResponse } from '../api/queries.ts';

export type ReplayResult = {
  trace_id: string;
  agent_id: string;
  original_timestamp: string;
  replay_timestamp: string;
  decisions_replayed: number;
  actions_replayed: number;
  decision_sequence: ReplayDecision[];
  divergences: Divergence[];
  dry_run: boolean;
};

export type ReplayDecision = {
  order: number;
  decision_type: string;
  original_input: Record<string, unknown>;
  original_output: Record<string, unknown>;
  original_reasoning: string;
  timestamp: string;
  actions: ReplayAction[];
};

export type ReplayAction = {
  action_type: string;
  original_data: Record<string, unknown>;
  timestamp: string;
};

export type Divergence = {
  decision_order: number;
  field: string;
  message: string;
};

export class TraceReplay {
  /**
   * Replay a trace by reconstructing its decision sequence from Neo4j
   * @param trace_id - ID of trace to replay
   * @returns Replay results with original decisions and any divergences
   */
  async replay(trace_id: string): Promise<ReplayResult | null> {
    // Fetch trace graph from Neo4j
    const trace = await traceQueries.getTraceById(trace_id);

    if (!trace) {
      return null;
    }

    // Reconstruct decision sequence with original inputs
    const decision_sequence = await this.reconstructDecisionSequence(trace);

    // Note: This is dry-run mode - we do not execute real actions
    const divergences: Divergence[] = [];

    return {
      trace_id: trace.trace_id,
      agent_id: trace.agent_id,
      original_timestamp: trace.timestamp,
      replay_timestamp: new Date().toISOString(),
      decisions_replayed: trace.decisions.length,
      actions_replayed: trace.actions.length,
      decision_sequence,
      divergences,
      dry_run: true,
    };
  }

  /**
   * Reconstruct decision sequence from trace data
   */
  private async reconstructDecisionSequence(
    trace: TraceResponse
  ): Promise<ReplayDecision[]> {
    const sequence: ReplayDecision[] = [];

    for (let i = 0; i < trace.decisions.length; i++) {
      const decision = trace.decisions[i];
      if (!decision) continue;

      // Find actions that are associated with this decision
      // In our model, actions don't have explicit links to decisions,
      // but we can associate them based on temporal proximity or other logic
      const actions: ReplayAction[] = trace.actions
        .filter((action) => {
          // Simple heuristic: actions are associated with the decision if
          // they occurred after this decision and before the next one
          const decisionTime = new Date(decision.timestamp).getTime();
          const actionTime = new Date(action.timestamp).getTime();
          const nextDecision = trace.decisions[i + 1];
          const nextDecisionTime = nextDecision
            ? new Date(nextDecision.timestamp).getTime()
            : Infinity;

          return actionTime >= decisionTime && actionTime < nextDecisionTime;
        })
        .map((action) => ({
          action_type: action.action_type,
          original_data: action.data,
          timestamp: action.timestamp,
        }));

      sequence.push({
        order: i + 1,
        decision_type: decision.decision_type,
        original_input: decision.input_data,
        original_output: decision.output_data,
        original_reasoning: decision.reasoning,
        timestamp: decision.timestamp,
        actions,
      });
    }

    return sequence;
  }
}

// Singleton instance
export const traceReplay = new TraceReplay();
