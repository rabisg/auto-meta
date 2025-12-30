import MotherDuckConnection from "./db/connection";

async function main() {
  console.log("Auto-Meta: MotherDuck Health Check\n");

  let connection: MotherDuckConnection | null = null;

  try {
    // Initialize connection
    connection = new MotherDuckConnection();
    console.log("MotherDuck connection initialized");

    // Perform health check
    console.log("Running health check...\n");
    const result = await connection.healthCheck();

    if (result.success) {
      console.log("Health Check: PASSED");
      console.log(`DuckDB Version: ${result.version}`);
    } else {
      console.error("Health Check: FAILED");
      console.error(`Error: ${result.error}`);
      process.exit(1);
    }
  } catch (error) {
    console.error(
      "Fatal Error:",
      error instanceof Error ? error.message : error
    );
    process.exit(1);
  } finally {
    // Clean up connection
    if (connection) {
      try {
        await connection.close();
        console.log("\nConnection closed");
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
