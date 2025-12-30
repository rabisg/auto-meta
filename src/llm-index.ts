import "dotenv/config";
import MotherDuckConnection from "./db/connection";
import { LLMEnricher } from "./llm/enricher";
import { ClaudeProvider } from "./llm/claude-provider";

// Config
const config = {
  apiKey: process.env.ANTHROPIC_API_KEY!,
  model: "claude-sonnet-4-5-20250929",
  maxThinkingTokens: 8192,
  maxTokens: 32000,
};

async function main() {
  console.log("Auto-Meta: LLM-Powered Enrichment\n");
  console.log("=".repeat(80));
  console.log();

  let connection: MotherDuckConnection | null = null;

  try {
    // Initialize connection
    connection = new MotherDuckConnection();
    console.log("MotherDuck connection initialized");

    // Health check
    console.log("Running health check...");
    const result = await connection.healthCheck();

    if (!result.success) {
      console.error("Health Check: FAILED");
      console.error(`Error: ${result.error}`);
      process.exit(1);
    }

    console.log(`Health Check: PASSED (DuckDB ${result.version})`);
    console.log();
    console.log("=".repeat(80));
    console.log();

    // Initialize provider and enricher
    console.log(`Initializing Claude ${config.model}...`);
    const provider = new ClaudeProvider(config);
    console.log(
      `Extended thinking: ENABLED (${config.maxThinkingTokens.toLocaleString()} tokens)`
    );
    console.log();

    // Run enrichment
    const enricher = new LLMEnricher(connection, provider);
    const enrichedPrompt = await enricher.enrich();

    // Output result
    console.log("=".repeat(80));
    console.log("ENRICHED SYSTEM PROMPT:");
    console.log("=".repeat(80));
    console.log();
    console.log(enrichedPrompt);
    console.log();
    console.log("=".repeat(80));
    console.log("\nEnrichment completed successfully");
  } catch (error) {
    console.error(
      "\nFatal Error:",
      error instanceof Error ? error.message : error
    );
    if (error instanceof Error && error.stack) {
      console.error("\nStack trace:");
      console.error(error.stack);
    }
    process.exit(1);
  } finally {
    if (connection) {
      await connection.close();
      console.log("\nConnection closed");
    }
  }
}

// Run the main function
main().catch((error) => {
  console.error("Unhandled error:", error);
  process.exit(1);
});
