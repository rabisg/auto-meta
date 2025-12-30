/**
 * Tool builder - simplifies tool creation with Zod validation
 */

import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import type { Tool } from "@anthropic-ai/sdk/resources";

export interface ToolHandler {
  name: string;
  description: string;
  inputSchema: z.ZodType;
  handler: (input: z.infer<z.ZodType>) => Promise<unknown>;
}

/**
 * Create a type-safe tool with automatic validation
 */
export function createTool(config: ToolHandler): {
  definition: Tool;
  execute: (input: unknown) => Promise<string>;
} {
  // Convert Zod schema to JSON schema for Anthropic
  // @ts-expect-error - zodToJsonSchema has deep type instantiation issues with complex schemas
  const jsonSchema = zodToJsonSchema(config.inputSchema, {
    $refStrategy: "none",
  });

  return {
    definition: {
      name: config.name,
      description: config.description,
      input_schema: jsonSchema as Tool.InputSchema,
    },
    execute: async (input: unknown) => {
      try {
        // Validate input with Zod
        const validatedInput = config.inputSchema.parse(input);

        // Execute handler
        const result = await config.handler(validatedInput);

        // Return JSON string
        return JSON.stringify(result, null, 2);
      } catch (error) {
        // Return validation or execution errors
        if (error instanceof z.ZodError) {
          return JSON.stringify({
            error: "Invalid input",
            details: error.errors,
          });
        }
        return JSON.stringify({
          error: error instanceof Error ? error.message : String(error),
        });
      }
    },
  };
}
