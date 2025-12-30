/**
 * Interface that all database adapters must implement
 * This allows for database-agnostic metadata extraction
 */

import {
  TableInfo,
  ColumnSchema,
  ForeignKeyRelationship,
  TableStatistics,
  DatabaseInfo,
} from "../types";

export interface HealthCheckResult {
  success: boolean;
  version?: string;
  error?: string;
}

export interface IDatabaseAdapter {
  /**
   * Health check to verify database connection
   */
  healthCheck(): Promise<HealthCheckResult>;

  /**
   * Get database information
   */
  getDatabaseInfo(): Promise<DatabaseInfo>;

  /**
   * Get all tables in the database
   */
  getTables(): Promise<TableInfo[]>;

  /**
   * Get detailed schema for a specific table
   */
  getTableSchema(tableName: string): Promise<ColumnSchema[]>;

  /**
   * Get all foreign key relationships in the database
   */
  getForeignKeyRelationships(): Promise<ForeignKeyRelationship[]>;

  /**
   * Get sample data from a table
   */
  getSampleData(
    tableName: string,
    limit?: number
  ): Promise<Record<string, unknown>[]>;

  /**
   * Get statistics for a specific table
   */
  getTableStatistics(tableName: string): Promise<TableStatistics>;

  /**
   * Close the database connection
   */
  close(): Promise<void>;
}
