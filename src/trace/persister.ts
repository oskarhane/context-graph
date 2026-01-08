import { getDriver, getDatabaseName } from '../db/connection.ts';
import type { TraceData } from './capture.ts';
import type { Session } from 'neo4j-driver';
import { generateTraceHash } from './hash.ts';

export type PersisterConfig = {
  batchSize: number;
  flushIntervalMs: number;
};

export class TracePersister {
  private queue: TraceData[] = [];
  private config: PersisterConfig;
  private flushTimer: Timer | null = null;
  private isProcessing = false;

  constructor(config: Partial<PersisterConfig> = {}) {
    this.config = {
      batchSize: config.batchSize ?? 10,
      flushIntervalMs: config.flushIntervalMs ?? 5000,
    };

    // Start periodic flush
    this.startPeriodicFlush();
  }

  /**
   * Ingest a trace into the queue for batch writing
   */
  async ingest(trace: TraceData): Promise<void> {
    this.queue.push(trace);

    // Flush if batch size reached
    if (this.queue.length >= this.config.batchSize) {
      await this.flush();
    }
  }

  /**
   * Flush all queued traces to Neo4j
   */
  async flush(): Promise<void> {
    if (this.isProcessing || this.queue.length === 0) {
      return;
    }

    this.isProcessing = true;
    const batch = this.queue.splice(0, this.config.batchSize);

    try {
      await this.writeBatch(batch);
    } catch (error) {
      console.error('Failed to write batch to Neo4j:', error);
      // Don't re-queue to avoid infinite loops
      // In production, you might want a dead-letter queue or retry with backoff
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Write a batch of traces to Neo4j
   */
  private async writeBatch(traces: TraceData[]): Promise<void> {
    const driver = getDriver();
    const database = getDatabaseName();
    const session = driver.session({ database });

    try {
      for (const trace of traces) {
        await this.writeTrace(session, trace);
      }
    } finally {
      await session.close();
    }
  }

  /**
   * Write a single trace to Neo4j as a graph
   * Creates: (Agent)-[EXECUTED_BY]->(Decision)-[LEADS_TO]->(Action)
   */
  private async writeTrace(session: Session, trace: TraceData): Promise<void> {
    try {
      // Generate content hash for immutability
      const contentHash = await generateTraceHash(trace);

      // Create or merge Agent node
      await session.run(
        `
        MERGE (a:AgentNode {id: $agent_id})
        ON CREATE SET a.created_at = datetime($timestamp)
        RETURN a
        `,
        {
          agent_id: trace.agent_id,
          timestamp: trace.timestamp.toISOString(),
        }
      );

      // Create Trace node to group all decisions and actions
      await session.run(
        `
        CREATE (t:TraceNode {
          id: $trace_id,
          timestamp: datetime($timestamp),
          content_hash: $content_hash,
          immutable: true
        })
        WITH t
        MATCH (a:AgentNode {id: $agent_id})
        CREATE (a)-[:STARTED_TRACE]->(t)
        RETURN t
        `,
        {
          trace_id: trace.trace_id,
          agent_id: trace.agent_id,
          timestamp: trace.timestamp.toISOString(),
          content_hash: contentHash,
        }
      );

      // Create Decision nodes with relationships
      for (let i = 0; i < trace.decisions.length; i++) {
        const decision = trace.decisions[i];
        if (!decision) continue;

        await session.run(
          `
          MATCH (t:TraceNode {id: $trace_id})
          MATCH (a:AgentNode {id: $agent_id})
          CREATE (d:DecisionNode {
            id: $id,
            timestamp: datetime($timestamp),
            decision_type: $decision_type,
            input_data: $input_data,
            output_data: $output_data,
            reasoning: $reasoning
          })
          CREATE (a)-[:EXECUTED_BY]->(d)
          CREATE (t)-[:CONTAINS {order: $order}]->(d)
          RETURN d
          `,
          {
            trace_id: trace.trace_id,
            agent_id: trace.agent_id,
            id: decision.id,
            timestamp: decision.timestamp.toISOString(),
            decision_type: decision.decision_type,
            input_data: JSON.stringify(decision.input_data),
            output_data: JSON.stringify(decision.output_data),
            reasoning: decision.reasoning,
            order: i,
          }
        );

        // Link to previous decision if exists
        if (i > 0) {
          const prevDecision = trace.decisions[i - 1];
          if (!prevDecision) continue;
          await session.run(
            `
            MATCH (d1:DecisionNode {id: $prev_id})
            MATCH (d2:DecisionNode {id: $curr_id})
            CREATE (d1)-[:LEADS_TO]->(d2)
            `,
            {
              prev_id: prevDecision.id,
              curr_id: decision.id,
            }
          );
        }
      }

      // Create Action nodes with relationships
      for (let i = 0; i < trace.actions.length; i++) {
        const action = trace.actions[i];
        if (!action) continue;

        await session.run(
          `
          MATCH (t:TraceNode {id: $trace_id})
          CREATE (ac:ActionNode {
            id: $id,
            timestamp: datetime($timestamp),
            action_type: $action_type,
            data: $data
          })
          CREATE (t)-[:CONTAINS {order: $order}]->(ac)
          RETURN ac
          `,
          {
            trace_id: trace.trace_id,
            id: action.id,
            timestamp: action.timestamp.toISOString(),
            action_type: action.action_type,
            data: JSON.stringify(action.data),
            order: i,
          }
        );

        // Link action to most recent decision
        if (trace.decisions.length > 0) {
          const lastDecision = trace.decisions[trace.decisions.length - 1];
          if (!lastDecision) continue;
          await session.run(
            `
            MATCH (d:DecisionNode {id: $decision_id})
            MATCH (ac:ActionNode {id: $action_id})
            CREATE (d)-[:BASED_ON]->(ac)
            `,
            {
              decision_id: lastDecision.id,
              action_id: action.id,
            }
          );
        }
      }
    } catch (error) {
      console.error(`Failed to write trace ${trace.trace_id}:`, error);
      throw error;
    }
  }

  /**
   * Start periodic flush timer
   */
  private startPeriodicFlush(): void {
    this.flushTimer = setInterval(() => {
      this.flush().catch((error) => {
        console.error('Periodic flush failed:', error);
      });
    }, this.config.flushIntervalMs);
  }

  /**
   * Stop periodic flush and flush remaining traces
   */
  async close(): Promise<void> {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }

    // Flush any remaining traces
    while (this.queue.length > 0) {
      await this.flush();
    }
  }

  /**
   * Get current queue size (for monitoring)
   */
  getQueueSize(): number {
    return this.queue.length;
  }
}

// Singleton instance
export const tracePersister = new TracePersister();
