/**
 * Shared types for database metadata extraction and system prompt generation
 */

export interface TableInfo {
  table_name: string;
  table_type: string;
  row_count?: number;
}

export interface ColumnSchema {
  column_name: string;
  data_type: string;
  is_nullable: string;
  column_default: string | null;
  is_primary_key: boolean;
  is_unique: boolean;
}

export interface ForeignKeyRelationship {
  from_table: string;
  from_column: string;
  to_table: string;
  to_column: string;
  constraint_name: string;
}

export interface ColumnStatistics {
  column_name: string;
  unique_count?: number;
  null_count?: number;
  null_percentage?: number;
  min_value?: unknown;
  max_value?: unknown;
  sample_values?: unknown[];
}

export interface TableStatistics {
  table_name: string;
  row_count: number;
  column_stats: ColumnStatistics[];
}

export interface DatabaseInfo {
  name: string;
  type: string;
  version?: string;
}
