import neo4j, { Driver } from 'neo4j-driver';

let driver: Driver | null = null;

export function getDriver(): Driver {
  if (!driver) {
    const url = process.env.NEO4J_URL;
    const user = process.env.NEO4J_USER;
    const pass = process.env.NEO4J_PASS;

    if (!url || !user || !pass) {
      throw new Error('NEO4J_URL, NEO4J_USER, NEO4J_PASS must be set in .env');
    }

    driver = neo4j.driver(url, neo4j.auth.basic(user, pass));
  }

  return driver;
}

export function getDatabaseName(): string {
  return process.env.NEO4J_DATABASE || 'neo4j';
}

export async function closeDriver(): Promise<void> {
  if (driver) {
    await driver.close();
    driver = null;
  }
}

/**
 * Cleanup all resources (trace persister + Neo4j driver)
 * Call this at the end of scripts/demos to allow clean exit
 */
export async function cleanup(): Promise<void> {
  // Import here to avoid circular dependency
  const { tracePersister } = await import('../trace/index.ts');
  await tracePersister.close();
  await closeDriver();
}

export async function testConnection(): Promise<boolean> {
  try {
    const driver = getDriver();
    await driver.verifyConnectivity();
    console.log('Neo4j connection successful');
    return true;
  } catch (error) {
    console.error('Neo4j connection failed:', error);
    return false;
  }
}
