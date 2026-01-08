import { closeDriver, testConnection } from "../src/db/connection";
import { initializeSchema } from "../src/db/schema";

async function main() {
  console.log("Testing Neo4j connection...");

  const connected = await testConnection();

  if (!connected) {
    console.error("Connection test failed");
    process.exit(1);
  }

  console.log("\nInitializing schema...");
  await initializeSchema();

  console.log("\nAll tests passed!");
  await closeDriver();
}

main().catch((error) => {
  console.error("Test failed:", error);
  process.exit(1);
});
