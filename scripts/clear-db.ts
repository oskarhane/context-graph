import { getDriver, closeDriver } from "../src/db/connection.ts";

/**
 * Waits for database to become available after creation
 */
async function waitForDatabase(driver: any, dbName: string, maxRetries = 10): Promise<void> {
  for (let i = 0; i < maxRetries; i++) {
    const systemSession = driver.session({ database: "system" });
    try {
      const result = await systemSession.run(
        "SHOW DATABASES WHERE name = $name",
        { name: dbName }
      );
      const status = result.records[0]?.get("currentStatus");
      if (status === "online") {
        return;
      }
      console.log(`Waiting for database '${dbName}' to become online... (attempt ${i + 1}/${maxRetries})`);
      await new Promise(resolve => setTimeout(resolve, 1000));
    } finally {
      await systemSession.close();
    }
  }
  throw new Error(`Database '${dbName}' did not become available within ${maxRetries} seconds`);
}

/**
 * Clears target database (checks existence, creates if missing, then wipes all nodes/relationships)
 * Uses NEO4J_DATABASE env var, defaults to "demo" if not set
 */
async function clearDatabase() {
  const targetDb = process.env.NEO4J_DATABASE || "demo";
  const driver = getDriver();

  try {
    // Connect to system database to check/create target database
    const systemSession = driver.session({ database: "system" });

    let dbCreated = false;
    try {
      console.log(`Checking database '${targetDb}'...`);

      // Check if target database exists
      const result = await systemSession.run("SHOW DATABASES");
      const databases = result.records.map((record) => record.get("name"));

      if (!databases.includes(targetDb)) {
        console.log(`Database '${targetDb}' does not exist, creating...`);
        await systemSession.run(`CREATE DATABASE \`${targetDb}\` IF NOT EXISTS`);
        console.log(`Database '${targetDb}' created`);
        dbCreated = true;
      } else {
        console.log(`Database '${targetDb}' exists`);
      }
    } finally {
      await systemSession.close();
    }

    // Wait for database to become available if it was just created
    if (dbCreated) {
      await waitForDatabase(driver, targetDb);
    }

    // Connect to target database and clear all data
    const targetSession = driver.session({ database: targetDb });

    try {
      console.log(`Clearing database '${targetDb}'...`);
      const deleteResult = await targetSession.run(
        "MATCH (n) DETACH DELETE n RETURN count(n) as deleted"
      );
      const deletedCount = deleteResult.records[0]?.get("deleted")?.toNumber() || 0;
      console.log(`Database '${targetDb}' cleared: ${deletedCount} nodes deleted`);
    } finally {
      await targetSession.close();
    }
  } catch (error) {
    console.error(`Failed to clear database '${targetDb}':`, error);
    throw error;
  } finally {
    await closeDriver();
  }
}

clearDatabase().catch((error) => {
  console.error("Clear database failed:", error);
  process.exit(1);
});
