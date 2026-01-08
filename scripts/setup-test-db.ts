import { getDriver } from "../src/db/connection.ts";

/**
 * Creates the test database if it doesn't exist
 */
async function setupTestDatabase() {
  const driver = getDriver();
  // Connect to system database to create test database
  const session = driver.session({ database: "system" });

  try {
    console.log("Setting up test database...");

    // Check if test database exists
    const result = await session.run("SHOW DATABASES");
    const databases = result.records.map((record) => record.get("name"));

    if (databases.includes("test")) {
      console.log("Test database already exists");
    } else {
      // Create test database
      await session.run("CREATE DATABASE test IF NOT EXISTS");
      console.log("Test database created successfully");
    }
  } catch (error) {
    console.error("Failed to setup test database:", error);
    throw error;
  } finally {
    await session.close();
    await driver.close();
  }
}

setupTestDatabase().catch((error) => {
  console.error("Setup failed:", error);
  process.exit(1);
});
