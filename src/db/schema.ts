import { getDriver, getDatabaseName } from './connection.ts';

// Core node types
export type DecisionNode = {
  id: string;
  timestamp: Date;
  decision_type: string;
  input_data: Record<string, unknown>;
  output_data: Record<string, unknown>;
  reasoning: string;
};

export type AgentNode = {
  id: string;
  name: string;
  created_at: Date;
};

export type ActionNode = {
  id: string;
  timestamp: Date;
  action_type: string;
  data: Record<string, unknown>;
};

export type TraceNode = {
  id: string;
  timestamp: Date;
  content_hash?: string;
  immutable?: boolean;
};

// Core relationship types
export enum RelationshipType {
  EXECUTED_BY = 'EXECUTED_BY',
  LEADS_TO = 'LEADS_TO',
  BASED_ON = 'BASED_ON',
  STARTED_TRACE = 'STARTED_TRACE',
  CONTAINS = 'CONTAINS',
}

// Initialize constraints and indexes
export async function initializeSchema(): Promise<void> {
  const driver = getDriver();
  const database = getDatabaseName();
  const session = driver.session({ database });

  try {
    // Create constraints for unique IDs
    await session.run(`
      CREATE CONSTRAINT decision_id IF NOT EXISTS
      FOR (d:DecisionNode) REQUIRE d.id IS UNIQUE
    `);

    await session.run(`
      CREATE CONSTRAINT agent_id IF NOT EXISTS
      FOR (a:AgentNode) REQUIRE a.id IS UNIQUE
    `);

    await session.run(`
      CREATE CONSTRAINT action_id IF NOT EXISTS
      FOR (ac:ActionNode) REQUIRE ac.id IS UNIQUE
    `);

    await session.run(`
      CREATE CONSTRAINT trace_id IF NOT EXISTS
      FOR (t:TraceNode) REQUIRE t.id IS UNIQUE
    `);

    // Create indexes for common queries
    await session.run(`
      CREATE INDEX decision_timestamp IF NOT EXISTS
      FOR (d:DecisionNode) ON (d.timestamp)
    `);

    await session.run(`
      CREATE INDEX decision_type IF NOT EXISTS
      FOR (d:DecisionNode) ON (d.decision_type)
    `);

    console.log('Schema initialized successfully');
  } catch (error) {
    console.error('Schema initialization failed:', error);
    throw error;
  } finally {
    await session.close();
  }
}
