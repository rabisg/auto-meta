/**
 * Database-agnostic system prompt builder
 * Works with any database adapter that implements IDatabaseAdapter
 */

import { IDatabaseAdapter } from "./adapters/IDatabaseAdapter";
import {
  TableInfo,
  ColumnSchema,
  ForeignKeyRelationship,
  TableStatistics,
} from "./types";

export class PromptBuilder {
  constructor(private adapter: IDatabaseAdapter) {}

  /**
   * Build comprehensive system prompt for text-to-SQL
   */
  async buildSystemPrompt(): Promise<string> {
    const timestamp = new Date().toISOString();

    let prompt = "";

    try {
      // Get database info
      const dbInfo = await this.adapter.getDatabaseInfo();

      prompt += `# Database Schema: ${dbInfo.name}\n\n`;
      prompt += `Database Type: ${dbInfo.type}\n`;
      if (dbInfo.version) {
        prompt += `Version: ${dbInfo.version}\n`;
      }
      prompt += `Generated: ${timestamp}\n\n`;
      prompt += `---\n\n`;

      // Get all tables
      const tables = await this.adapter.getTables();

      if (tables.length === 0) {
        prompt += `No tables found in database.\n`;
        return prompt;
      }

      // Get all foreign key relationships
      const relationships = await this.adapter.getForeignKeyRelationships();

      // Table overview
      prompt += `## Tables Overview\n\n`;
      for (const table of tables) {
        try {
          const stats = await this.adapter.getTableStatistics(table.table_name);
          prompt += `- **${
            table.table_name
          }** (${stats.row_count.toLocaleString()} rows)\n`;
        } catch (error) {
          prompt += `- **${table.table_name}**\n`;
        }
      }
      prompt += `\n---\n\n`;

      // Detailed schema for each table
      prompt += `## Detailed Schema\n\n`;

      for (const table of tables) {
        try {
          prompt += await this.buildTableSection(table, relationships);
        } catch (error) {
          prompt += `### Table: ${table.table_name}\n\n`;
          prompt += `*Error retrieving details for table ${table.table_name}: ${error}*\n\n---\n\n`;
        }
      }

      // Foreign key relationships summary
      if (relationships.length > 0) {
        prompt += `## Foreign Key Relationships\n\n`;
        for (const rel of relationships) {
          prompt += `- **${rel.from_table}.${rel.from_column}** -> **${rel.to_table}.${rel.to_column}**\n`;
        }
        prompt += `\n`;
      }
    } catch (error) {
      prompt += `\n\nError building system prompt: ${
        error instanceof Error ? error.message : error
      }\n`;
    }

    return prompt;
  }

  /**
   * Build a detailed section for a single table
   */
  private async buildTableSection(
    table: TableInfo,
    allRelationships: ForeignKeyRelationship[]
  ): Promise<string> {
    let section = `### Table: ${table.table_name}\n\n`;

    // Get schema
    const schema = await this.adapter.getTableSchema(table.table_name);

    // Get statistics
    let stats: TableStatistics | null = null;
    try {
      stats = await this.adapter.getTableStatistics(table.table_name);
      section += `**Row Count:** ${stats.row_count.toLocaleString()}\n\n`;
    } catch (error) {
      // Continue without stats
    }

    // Column information
    section += `**Columns:**\n\n`;
    section += `| Column | Type | Nullable | Constraints |\n`;
    section += `|--------|------|----------|-------------|\n`;

    for (const col of schema) {
      const constraints: string[] = [];
      if (col.is_primary_key) constraints.push("PRIMARY KEY");
      if (col.is_unique) constraints.push("UNIQUE");
      if (col.column_default) constraints.push(`DEFAULT ${col.column_default}`);

      section += `| ${col.column_name} | ${col.data_type} | ${
        col.is_nullable
      } | ${constraints.join(", ") || "-"} |\n`;
    }
    section += `\n`;

    // Column statistics
    if (stats && stats.column_stats.length > 0) {
      section += `**Column Statistics:**\n\n`;

      for (const colStat of stats.column_stats) {
        section += `- **${colStat.column_name}:**`;

        if (colStat.unique_count !== undefined) {
          section += ` ${colStat.unique_count.toLocaleString()} unique values`;
        }

        if (
          colStat.null_percentage !== undefined &&
          colStat.null_percentage > 0
        ) {
          section += `, ${colStat.null_percentage.toFixed(1)}% NULL`;
        }

        if (
          colStat.min_value !== undefined &&
          colStat.max_value !== undefined
        ) {
          section += `, range: [${colStat.min_value}, ${colStat.max_value}]`;
        }

        if (colStat.sample_values && colStat.sample_values.length > 0) {
          const samples = colStat.sample_values
            .slice(0, 5)
            .map((v) => `"${v}"`)
            .join(", ");
          section += `, sample values: ${samples}`;
        }

        section += `\n`;
      }
      section += `\n`;
    }

    // Sample data
    try {
      const samples = await this.adapter.getSampleData(table.table_name, 3);
      if (samples.length > 0) {
        section += `**Sample Data (first ${samples.length} rows):**\n\n`;

        // Get column names
        const columns = Object.keys(samples[0]);

        // Create markdown table
        section += `| ${columns.join(" | ")} |\n`;
        section += `| ${columns.map(() => "---").join(" | ")} |\n`;

        for (const row of samples) {
          const values = columns.map((col) => {
            const val = row[col];
            if (val === null) return "NULL";
            if (typeof val === "string")
              return val.length > 50 ? val.substring(0, 47) + "..." : val;
            return String(val);
          });
          section += `| ${values.join(" | ")} |\n`;
        }
        section += `\n`;
      }
    } catch (error) {
      // Continue without sample data
    }

    // Relationships for this table
    const tableRelationships = allRelationships.filter(
      (rel) =>
        rel.from_table === table.table_name || rel.to_table === table.table_name
    );

    if (tableRelationships.length > 0) {
      section += `**Relationships:**\n\n`;
      for (const rel of tableRelationships) {
        if (rel.from_table === table.table_name) {
          section += `- ${rel.from_table}.${rel.from_column} -> ${rel.to_table}.${rel.to_column} (Foreign Key)\n`;
        } else {
          section += `- ${rel.from_table}.${rel.from_column} -> ${rel.to_table}.${rel.to_column} (Referenced by)\n`;
        }
      }
      section += `\n`;
    }

    section += `---\n\n`;
    return section;
  }
}
