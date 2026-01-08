import { randomUUID } from 'crypto';

export type TraceData = {
  trace_id: string;
  agent_id: string;
  timestamp: Date;
  decisions: DecisionData[];
  actions: ActionData[];
};

export type DecisionData = {
  id: string;
  timestamp: Date;
  decision_type: string;
  input_data: Record<string, unknown>;
  output_data: Record<string, unknown>;
  reasoning: string;
};

export type ActionData = {
  id: string;
  timestamp: Date;
  action_type: string;
  data: Record<string, unknown>;
};

type TraceBuffer = {
  trace_id: string;
  agent_id: string;
  start_time: Date;
  decisions: DecisionData[];
  actions: ActionData[];
};

export class TraceCapture {
  private buffer: Map<string, TraceBuffer> = new Map();
  private flushCallbacks: Array<(trace: TraceData) => Promise<void>> = [];

  /**
   * Start a new trace session
   * @param agent_id - Unique identifier for the agent
   * @returns trace_id for this session
   */
  startTrace(agent_id: string): string {
    const trace_id = randomUUID();

    this.buffer.set(trace_id, {
      trace_id,
      agent_id,
      start_time: new Date(),
      decisions: [],
      actions: [],
    });

    return trace_id;
  }

  /**
   * Log a decision in the current trace
   * @param trace_id - Trace session identifier
   * @param decision_type - Type/category of decision
   * @param input_data - Input data for the decision
   * @param output_data - Output/result of the decision
   * @param reasoning - Explanation of why this decision was made
   */
  logDecision(
    trace_id: string,
    decision_type: string,
    input_data: Record<string, unknown>,
    output_data: Record<string, unknown>,
    reasoning: string
  ): void {
    const trace = this.buffer.get(trace_id);
    if (!trace) {
      console.error(`Trace ${trace_id} not found`);
      return;
    }

    trace.decisions.push({
      id: randomUUID(),
      timestamp: new Date(),
      decision_type,
      input_data,
      output_data,
      reasoning,
    });
  }

  /**
   * Log an action in the current trace
   * @param trace_id - Trace session identifier
   * @param action_type - Type/category of action
   * @param data - Action data/payload
   */
  logAction(
    trace_id: string,
    action_type: string,
    data: Record<string, unknown>
  ): void {
    const trace = this.buffer.get(trace_id);
    if (!trace) {
      console.error(`Trace ${trace_id} not found`);
      return;
    }

    trace.actions.push({
      id: randomUUID(),
      timestamp: new Date(),
      action_type,
      data,
    });
  }

  /**
   * End a trace session and flush to persistence layer
   * @param trace_id - Trace session identifier
   */
  async endTrace(trace_id: string): Promise<void> {
    const trace = this.buffer.get(trace_id);
    if (!trace) {
      console.error(`Trace ${trace_id} not found`);
      return;
    }

    // Convert to TraceData format
    const traceData: TraceData = {
      trace_id: trace.trace_id,
      agent_id: trace.agent_id,
      timestamp: trace.start_time,
      decisions: trace.decisions,
      actions: trace.actions,
    };

    // Non-blocking async write to persistence layer
    this.flushTrace(traceData);

    // Remove from buffer
    this.buffer.delete(trace_id);
  }

  /**
   * Register a callback to be called when traces are flushed
   * This allows persistence layers to subscribe to trace completion
   */
  onFlush(callback: (trace: TraceData) => Promise<void>): void {
    this.flushCallbacks.push(callback);
  }

  /**
   * Flush trace to all registered callbacks (non-blocking)
   */
  private flushTrace(trace: TraceData): void {
    // Fire and forget - don't block on persistence
    Promise.all(
      this.flushCallbacks.map((callback) =>
        callback(trace).catch((error) => {
          console.error('Trace flush callback failed:', error);
        })
      )
    ).catch(() => {
      // Ignore errors - already logged
    });
  }

  /**
   * Get current buffer size (for testing/monitoring)
   */
  getBufferSize(): number {
    return this.buffer.size;
  }
}

// Singleton instance for convenience
export const traceCapture = new TraceCapture();
