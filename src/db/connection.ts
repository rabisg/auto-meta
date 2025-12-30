import * as duckdb from "duckdb";
import * as dotenv from "dotenv";

// Load environment variables
dotenv.config();

interface HealthCheckResult {
  success: boolean;
  version?: string;
  error?: string;
}

interface QueryResult {
  success: boolean;
  data?: any[];
  rowCount?: number;
  error?: string;
}

class MotherDuckConnection {
  private db: duckdb.Database | null = null;
  private conn: duckdb.Connection | null = null;

  constructor() {
    const token = process.env.MOTHERDUCK_TOKEN;
    const database = process.env.MOTHERDUCK_DATABASE;

    if (!token) {
      throw new Error("MOTHERDUCK_TOKEN is not set in environment variables");
    }

    if (!database) {
      throw new Error(
        "MOTHERDUCK_DATABASE is not set in environment variables"
      );
    }

    // Initialize DuckDB database with MotherDuck connection
    this.db = new duckdb.Database(":memory:");
  }

  private async connect(): Promise<duckdb.Connection> {
    if (this.conn) {
      return this.conn;
    }

    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error("Database not initialized"));
        return;
      }

      (this.db as any).connect(
        (err: Error | null, connection: duckdb.Connection) => {
          if (err) {
            reject(err);
            return;
          }
          this.conn = connection;
          resolve(connection);
        }
      );
    });
  }

  async healthCheck(): Promise<HealthCheckResult> {
    try {
      const connection = await this.connect();
      const token = process.env.MOTHERDUCK_TOKEN;
      const database = process.env.MOTHERDUCK_DATABASE;

      // First, attach to MotherDuck database
      await new Promise<void>((resolve, reject) => {
        connection.run(
          `ATTACH 'md:${database}?motherduck_token=${token}' AS md`,
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });

      // Then check version
      const result = await new Promise<any>((resolve, reject) => {
        connection.all("SELECT version() as version", (err, rows) => {
          if (err) {
            reject(err);
            return;
          }
          resolve(rows);
        });
      });

      if (result && result.length > 0) {
        return {
          success: true,
          version: result[0].version,
        };
      }

      return {
        success: false,
        error: "No version information returned",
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
      const token = process.env.MOTHERDUCK_TOKEN;
      const database = process.env.MOTHERDUCK_DATABASE;

      // Ensure MotherDuck is attached
      await new Promise<void>((resolve, reject) => {
        connection.run(
          `ATTACH IF NOT EXISTS 'md:${database}?motherduck_token=${token}' AS md`,
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });

      // Execute the query
      const result = await new Promise<any[]>((resolve, reject) => {
        connection.all(sql, (err, rows) => {
          if (err) {
            reject(err);
            return;
          }
          resolve(rows);
        });
      });

      return {
        success: true,
        data: result,
        rowCount: result.length,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  async close(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.conn) {
        this.conn.close((err) => {
          if (err) {
            reject(err);
            return;
          }
          this.conn = null;
          resolve();
        });
      } else {
        resolve();
      }
    });
  }
}

export default MotherDuckConnection;
