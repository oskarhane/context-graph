import { getDriver, getDatabaseName } from '../db/connection.ts';
import neo4j from 'neo4j-driver';
import type { Session } from 'neo4j-driver';

export type TraceQueryParams = {
  agent_id?: string;
  decision_type?: string;
  date_from?: string;
  date_to?: string;
  limit?: number;
};

export type TraceResponse = {
  trace_id: string;
  agent_id: string;
  timestamp: string;
  decisions: DecisionResponse[];
  actions: ActionResponse[];
};

export type DecisionResponse = {
  id: string;
  timestamp: string;
  decision_type: string;
  input_data: Record<string, unknown>;
  output_data: Record<string, unknown>;
  reasoning: string;
};

export type ActionResponse = {
  id: string;
  timestamp: string;
  action_type: string;
  data: Record<string, unknown>;
};

export class TraceQueries {
  /**
   * Get all traces with optional filtering
   */
  async getAllTraces(params: TraceQueryParams): Promise<TraceResponse[]> {
    const driver = getDriver();
    const database = getDatabaseName();
    const session = driver.session({ database });

    try {
      const conditions: string[] = [];
      const parameters: Record<string, unknown> = {};

      if (params.agent_id) {
        conditions.push('a.id = $agent_id');
        parameters.agent_id = params.agent_id;
      }

      if (params.date_from) {
        conditions.push('t.timestamp >= datetime($date_from)');
        parameters.date_from = params.date_from;
      }

      if (params.date_to) {
        conditions.push('t.timestamp <= datetime($date_to)');
        parameters.date_to = params.date_to;
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const limit = params.limit ?? 100;
      parameters.limit = neo4j.int(limit);

      // Get all traces with basic info
      const result = await session.run(
        `
        MATCH (a:AgentNode)-[:STARTED_TRACE]->(t:TraceNode)
        ${whereClause}
        RETURN t.id as trace_id, a.id as agent_id, t.timestamp as timestamp
        ORDER BY t.timestamp DESC
        LIMIT $limit
        `,
        parameters
      );

      const traces: TraceResponse[] = [];

      for (const record of result.records) {
        const trace_id = record.get('trace_id');
        const agent_id = record.get('agent_id');
        const timestamp = record.get('timestamp');

        // Get full trace details
        const traceDetails = await this.getTraceById(trace_id);
        if (traceDetails) {
          traces.push(traceDetails);
        }
      }

      // Filter by decision_type if specified
      if (params.decision_type) {
        return traces.filter((trace) =>
          trace.decisions.some((d) => d.decision_type === params.decision_type)
        );
      }

      return traces;
    } finally {
      await session.close();
    }
  }

  /**
   * Get a single trace by ID with full graph
   */
  async getTraceById(trace_id: string): Promise<TraceResponse | null> {
    const driver = getDriver();
    const database = getDatabaseName();
    const session = driver.session({ database });

    try {
      // Get trace and agent info
      const traceResult = await session.run(
        `
        MATCH (a:AgentNode)-[:STARTED_TRACE]->(t:TraceNode {id: $trace_id})
        RETURN t.id as trace_id, a.id as agent_id, t.timestamp as timestamp
        `,
        { trace_id }
      );

      if (traceResult.records.length === 0) {
        return null;
      }

      const traceRecord = traceResult.records[0];
      if (!traceRecord) {
        return null;
      }

      const agent_id = traceRecord.get('agent_id');
      const timestamp = traceRecord.get('timestamp');

      // Get decisions with order preserved
      const decisionsResult = await session.run(
        `
        MATCH (t:TraceNode {id: $trace_id})-[c:CONTAINS]->(d:DecisionNode)
        RETURN d.id as id, d.timestamp as timestamp, d.decision_type as decision_type,
               d.input_data as input_data, d.output_data as output_data,
               d.reasoning as reasoning, c.order as order
        ORDER BY c.order
        `,
        { trace_id }
      );

      const decisions: DecisionResponse[] = decisionsResult.records.map((record) => ({
        id: record.get('id'),
        timestamp: record.get('timestamp'),
        decision_type: record.get('decision_type'),
        input_data: JSON.parse(record.get('input_data') || '{}'),
        output_data: JSON.parse(record.get('output_data') || '{}'),
        reasoning: record.get('reasoning'),
      }));

      // Get actions with order preserved
      const actionsResult = await session.run(
        `
        MATCH (t:TraceNode {id: $trace_id})-[c:CONTAINS]->(ac:ActionNode)
        RETURN ac.id as id, ac.timestamp as timestamp, ac.action_type as action_type,
               ac.data as data, c.order as order
        ORDER BY c.order
        `,
        { trace_id }
      );

      const actions: ActionResponse[] = actionsResult.records.map((record) => ({
        id: record.get('id'),
        timestamp: record.get('timestamp'),
        action_type: record.get('action_type'),
        data: JSON.parse(record.get('data') || '{}'),
      }));

      return {
        trace_id,
        agent_id,
        timestamp,
        decisions,
        actions,
      };
    } finally {
      await session.close();
    }
  }

  /**
   * Get all traces for a specific agent
   */
  async getAgentTraces(agent_id: string, limit: number = 100): Promise<TraceResponse[]> {
    return this.getAllTraces({ agent_id, limit });
  }
}

// Singleton instance
export const traceQueries = new TraceQueries();
