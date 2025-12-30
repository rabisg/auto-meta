/**
 * Database tools - simplified with Zod validation
 */

import { z } from "zod";
import { IDatabaseAdapter } from "../../adapters/IDatabaseAdapter";
import { createTool } from "./tool-builder";

// Extended adapter interface for databases that support raw query execution
interface QueryResult {
  success: boolean;
  data?: Record<string, unknown>[];
  error?: string;
}

interface IDatabaseAdapterWithQuery extends IDatabaseAdapter {
  executeQuery(sql: string): Promise<QueryResult>;
}

// Type guard to check if adapter supports query execution
function supportsQueryExecution(
  adapter: IDatabaseAdapter
): adapter is IDatabaseAdapterWithQuery {
  return (
    typeof (adapter as IDatabaseAdapterWithQuery).executeQuery === "function"
  );
}

/**
 * Create all database tools with a given adapter
 */
export function createDatabaseTools(adapter: IDatabaseAdapter) {
  // Tool: Get Database Info
  const getDatabaseInfo = createTool({
    name: "getDatabaseInfo",
    description:
      "Get general information about the database (name, type, version)",
    inputSchema: z.object({}),
    handler: async () => adapter.getDatabaseInfo(),
  });

  // Tool: Execute SQL Query
  const executeSQL = createTool({
    name: "executeSQL",
    description:
      "Execute a read-only SQL query (SELECT only) to explore the database, query tables, check schemas, analyze data patterns, relationships, or distributions. Use this to get table lists, schemas, sample data, statistics, and any other database information.",
    inputSchema: z.object({
      query: z
        .string()
        .describe(
          "SQL SELECT query to execute (must be read-only, no INSERT/UPDATE/DELETE/DROP)"
        ),
      limit: z
        .number()
        .max(100)
        .optional()
        .describe("Maximum number of rows to return (default: 20, max: 100)"),
    }),
    handler: async ({ query, limit = 20 }) => {
      // Validate query is read-only
      if (!isReadOnlyQuery(query)) {
        throw new Error(
          "Only SELECT queries are allowed. No INSERT, UPDATE, DELETE, DROP, ALTER, CREATE, TRUNCATE, or other write operations."
        );
      }

      // Check if adapter supports query execution
      if (!supportsQueryExecution(adapter)) {
        throw new Error(
          "Raw query execution not supported by this database adapter."
        );
      }

      const result = await adapter.executeQuery(query);

      // Handle QueryResult format
      if (!result.success) {
        throw new Error(result.error || "Query execution failed");
      }

      const data = result.data || [];
      return {
        query,
        rowCount: data.length,
        results: data.slice(0, limit),
      };
    },
  });

  return {
    getDatabaseInfo,
    executeSQL,
  };
}

/**
 * Validate that a query is read-only (SELECT only)
 */
function isReadOnlyQuery(query: string): boolean {
  const normalized = query.toLowerCase().trim();

  // Must start with SELECT (after optional WITH clause)
  if (!normalized.match(/^(with\s|select\s)/)) {
    return false;
  }

  // Check for dangerous keywords
  const dangerous = [
    "insert",
    "update",
    "delete",
    "drop",
    "alter",
    "create",
    "truncate",
    "grant",
    "revoke",
    "execute",
    "exec",
    "call",
  ];

  return !dangerous.some((keyword) => normalized.includes(keyword));
}
