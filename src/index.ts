import * as dotenv from "dotenv";
import MotherDuckConnection from "./db/connection";
import { PromptBuilder } from "./promptBuilder";

// Load environment variables at the entry point
dotenv.config();

async function main() {
  console.log("Auto-Meta: System Prompt Generator\n");
  console.log("=".repeat(80));
  console.log();

  let connection: MotherDuckConnection | null = null;

  try {
    // Initialize connection (database adapter)
    connection = new MotherDuckConnection();
    console.log("✓ MotherDuck connection initialized");

    // Perform health check
    console.log("✓ Running health check...");
    console.log("  (Connecting to MotherDuck... this may take a moment)");
    const result = await connection.healthCheck();

    if (result.success) {
      console.log(`✓ Health Check: PASSED (DuckDB ${result.version})`);
      console.log();
      console.log("=".repeat(80));
      console.log();

      // Build system prompt using the database-agnostic prompt builder
      console.log("Building system prompt...\n");
      const promptBuilder = new PromptBuilder(connection);
      const systemPrompt = await promptBuilder.buildSystemPrompt();

      // Print the system prompt
      console.log(systemPrompt);

      console.log("=".repeat(80));
      console.log("\n✓ System prompt generated successfully");
    } else {
      console.error("✗ Health Check: FAILED");
      console.error(`Error: ${result.error}`);
      process.exit(1);
    }
  } catch (error) {
    console.error(
      "\n✗ Fatal Error:",
      error instanceof Error ? error.message : error
    );
    process.exit(1);
  } finally {
    // Clean up connection
    if (connection) {
      try {
        await connection.close();
        console.log("\n✓ Connection closed");
      } catch (error) {
        console.error("Warning: Error closing connection:", error);
      }
    }
  }
}

// Run the main function
main().catch((error) => {
  console.error("Unhandled error:", error);
  process.exit(1);
});
