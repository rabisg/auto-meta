import { DuckDBInstance, DuckDBConnection } from "@duckdb/node-api";
import {
  IDatabaseAdapter,
  HealthCheckResult,
} from "../adapters/IDatabaseAdapter";
import {
  TableInfo,
  ColumnSchema,
  ForeignKeyRelationship,
  ColumnStatistics,
  TableStatistics,
  DatabaseInfo,
} from "../types";

// MotherDuck system tables to ignore when building prompts
const MOTHERDUCK_SYSTEM_TABLES = [
  "database_snapshots",
  "databases",
  "owned_shares",
  "query_history",
  "recent_queries",
  "shared_with_me",
  "storage_info",
  "storage_info_history",
];

interface QueryResult {
  success: boolean;
  data?: Record<string, unknown>[];
  rowCount?: number;
  error?: string;
}

/**
 * Wraps a promise with a timeout
 * @param promise The promise to wrap
 * @param ms Timeout in milliseconds
 * @param errorMessage Custom error message for timeout
 */
async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  errorMessage: string = `Operation timed out after ${ms}ms`
): Promise<T> {
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error(errorMessage)), ms)
  );
  return Promise.race([promise, timeout]);
}

class MotherDuckConnection implements IDatabaseAdapter {
  private instance: DuckDBInstance | null = null;
  private conn: DuckDBConnection | null = null;
  private token: string;
  private database: string;
  private schema: string;

  constructor() {
    const token = process.env.MOTHERDUCK_TOKEN;
    const database = process.env.MOTHERDUCK_DATABASE;
    const schema = process.env.MOTHERDUCK_SCHEMA;

    if (!token || token.trim() === "") {
      throw new Error(
        "MOTHERDUCK_TOKEN is not set in environment variables. " +
          "Please set it in your .env file."
      );
    }

    if (token === "your_motherduck_token_here") {
      throw new Error(
        "MOTHERDUCK_TOKEN is still set to the placeholder value. " +
          "Please replace it with your actual MotherDuck token from https://motherduck.com/"
      );
    }

    if (!database || database.trim() === "") {
      throw new Error(
        "MOTHERDUCK_DATABASE is not set in environment variables. " +
          "Please set it in your .env file."
      );
    }

    if (!schema || schema.trim() === "") {
      throw new Error(
        "MOTHERDUCK_SCHEMA is not set in environment variables. " +
          "Please set it in your .env file (e.g., main, hn, kaggle, nyc, stackoverflow_survey, who)."
      );
    }

    this.token = token;
    this.database = database;
    this.schema = schema;
  }

  private async connect(): Promise<DuckDBConnection> {
    if (this.conn) {
      return this.conn;
    }

    // Set MotherDuck token as environment variable for the extension to read
    process.env.motherduck_token = this.token;

    // Create DuckDB instance with MotherDuck connection string
    // This automatically loads the MotherDuck extension and connects
    this.instance = await DuckDBInstance.create(`md:${this.database}`);

    // Connect to the instance
    this.conn = await this.instance.connect();

    // Switch to the database
    await this.conn.run(`USE ${this.database}`);

    return this.conn;
  }

  async healthCheck(): Promise<HealthCheckResult> {
    try {
      const result = await withTimeout(
        this.executeQuery("SELECT version() as version"),
        30000,
        "Connection timeout: MotherDuck took too long to respond (30s)"
      );

      if (result.success && result.data && result.data.length > 0) {
        return {
          success: true,
          version: result.data[0].version as string,
        };
      }

      return {
        success: false,
        error: result.error || "No version information returned",
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  async executeQuery(sql: string): Promise<QueryResult> {
    try {
      const connection = await this.connect();

      // Execute the query (connection is already to MotherDuck database)
      const result = await connection.run(sql);
      const rows = await result.getRows();

      return {
        success: true,
        data: rows.map((row) =>
          Object.fromEntries(
            result.columnNames().map((name, idx) => [name, row[idx]])
          )
        ),
        rowCount: rows.length,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  async close(): Promise<void> {
    // Connection cleanup - Neo API handles this automatically
    this.conn = null;
    this.instance = null;
  }

  // IDatabaseAdapter implementation methods

  async getDatabaseInfo(): Promise<DatabaseInfo> {
    const result = await this.executeQuery("SELECT version()");
    return {
      name: this.database,
      type: "DuckDB/MotherDuck",
      version: result.data?.[0]?.[0] as string | undefined,
    };
  }

  async getTables(): Promise<TableInfo[]> {
    const result = await this.executeQuery(`
      SELECT
        table_name,
        table_type
      FROM information_schema.tables
      WHERE table_schema = '${this.schema}'
      ORDER BY table_name
    `);

    if (!result.success || !result.data) {
      throw new Error(result.error || "Failed to get tables");
    }

    // Filter out MotherDuck system tables
    const filteredData = result.data.filter(
      (row) => !MOTHERDUCK_SYSTEM_TABLES.includes(row.table_name as string)
    );

    return filteredData.map((row) => ({
      table_name: row.table_name as string,
      table_type: row.table_type as string,
      row_count: row.row_count as number | undefined,
    }));
  }

  async getTableSchema(tableName: string): Promise<ColumnSchema[]> {
    const result = await this.executeQuery(`
      SELECT
        column_name,
        data_type,
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_name = '${tableName}' AND table_schema = '${this.schema}'
      ORDER BY ordinal_position
    `);

    if (!result.success || !result.data) {
      throw new Error(
        result.error || `Failed to get schema for table ${tableName}`
      );
    }

    return result.data.map((row) => ({
      column_name: row.column_name as string,
      data_type: row.data_type as string,
      is_nullable: row.is_nullable as string,
      column_default: row.column_default as string | null,
      is_primary_key: false, // DuckDB doesn't expose this easily
      is_unique: false,
    }));
  }

  async getForeignKeyRelationships(): Promise<ForeignKeyRelationship[]> {
    // DuckDB doesn't support foreign keys in the same way as other databases
    return [];
  }

  async getSampleData(
    tableName: string,
    limit: number = 5
  ): Promise<Record<string, unknown>[]> {
    const result = await this.executeQuery(
      `SELECT * FROM ${this.schema}.${tableName} LIMIT ${limit}`
    );

    if (!result.success || !result.data) {
      throw new Error(
        result.error || `Failed to get sample data from ${tableName}`
      );
    }

    return result.data;
  }

  async getTableStatistics(tableName: string): Promise<TableStatistics> {
    // Get row count
    const countResult = await this.executeQuery(
      `SELECT COUNT(*) as row_count FROM ${this.schema}.${tableName}`
    );

    if (
      !countResult.success ||
      !countResult.data ||
      countResult.data.length === 0
    ) {
      throw new Error(
        countResult.error || `Failed to get statistics for table ${tableName}`
      );
    }

    const rowCount = Number(countResult.data[0].row_count) || 0;

    // Get column statistics
    const columns = await this.getTableSchema(tableName);
    const columnStats: ColumnStatistics[] = [];

    for (const column of columns) {
      const statsResult = await this.executeQuery(`
        SELECT
          '${column.column_name}' as column_name,
          COUNT(DISTINCT "${column.column_name}") as unique_count,
          COUNT(*) - COUNT("${column.column_name}") as null_count,
          CAST((COUNT(*) - COUNT("${column.column_name}")) * 100.0 / NULLIF(COUNT(*), 0) AS DECIMAL(5,2)) as null_percentage
        FROM ${this.schema}.${tableName}
      `);

      if (
        statsResult.success &&
        statsResult.data &&
        statsResult.data.length > 0
      ) {
        const stat = statsResult.data[0];
        columnStats.push({
          column_name: stat.column_name as string,
          unique_count: Number(stat.unique_count),
          null_count: Number(stat.null_count),
          null_percentage: Number(stat.null_percentage),
        });
      }
    }

    return {
      table_name: tableName,
      row_count: rowCount,
      column_stats: columnStats,
    };
  }
}

export default MotherDuckConnection;
