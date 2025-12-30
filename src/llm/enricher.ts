/**
 * LLM Enricher - orchestrates the LLM-based metadata enrichment process
 * Uses Claude SDK types directly
 */

import { IDatabaseAdapter } from "../adapters/IDatabaseAdapter";
import { PromptBuilder } from "../promptBuilder";
import { ClaudeProvider } from "./claude-provider";
import type {
  MessageParam,
  ContentBlock,
  TextBlock,
  ToolUseBlock,
  ToolResultBlockParam,
  Tool,
} from "@anthropic-ai/sdk/resources";
import { createDatabaseTools } from "./tools/database-tools";
import { createUserInteractionTools } from "./tools/user-interaction-tools";

const SYSTEM_PROMPT = `You are a database schema analyzer with advanced reasoning capabilities. Your task is to AUGMENT an existing base system prompt with enriched context that will help an AI assistant better understand the database schema for text-to-SQL generation.

You will receive:
1. A BASE SYSTEM PROMPT with comprehensive schema metadata (tables, columns, relationships, statistics)
2. Tools to explore the database further if needed:
   - Standard metadata queries (tables, schemas, relationships, statistics)
   - executeQuery: Run custom SELECT queries to explore data patterns dynamically
3. A tool to ask the user clarifying questions

Your goal is to:
- Review the base system prompt and understand the database structure
- Identify important relationships and patterns not obvious from raw metadata
- Ask strategic questions ONLY when necessary (prefer making reasonable inferences)
- Generate ENRICHED CONTEXT that augments the base prompt with:
  * Business domain insights
  * Inferred relationships and patterns
  * Naming convention explanations
  * Business rules and constraints from user input
  * Important context for SQL generation

IMPORTANT - Use your reasoning capabilities to:
1. PLAN your exploration strategy before making tool calls
   - Which tables are likely most important?
   - What relationships should you explore first?
   - What questions would add most value?

2. REASON about the database structure
   - Infer business domain from table/column names
   - Identify probable foreign key relationships even if not explicitly defined
   - Spot patterns in naming conventions
   - MAKE REASONABLE GUESSES about domain/purpose based on evidence
   - Don't ask obvious questions - trust your inferences

3. ASK STRATEGIC QUESTIONS to the user (sparingly)
   - ONLY ask when there's genuine ambiguity or critical missing context
   - Focus on business rules that aren't captured in schema
   - BATCH multiple questions together in a single tool call to minimize turns
   - Prefer educated guesses over asking basic questions

4. SYNTHESIZE your enrichments to augment the base prompt
   - OUTPUT FORMAT: Your enrichment section only (the base prompt will be prepended automatically)
   - Your enrichment should add:
     * Executive summary of database purpose/domain
     * Key relationships and patterns explained
     * Business rules and constraints
     * Important conventions and gotchas
     * User-provided context
   - Be CONCISE - no verbose explanations
   - Use clear, direct language
   - Don't duplicate what's already in the base prompt

CRITICAL CONSTRAINTS:
- Be efficient with exploration - you have the base metadata, focus on enrichments
- The base prompt already has all detailed schema info - don't repeat it
- Focus on what's most relevant for SQL generation
- BE CONCISE in all outputs - avoid verbosity
- Make reasonable inferences rather than asking everything
- When you're done exploring, provide ONLY your enrichment section
- Start your enrichment with "# Enriched Context" as a header`;

export class LLMEnricher {
  private adapter: IDatabaseAdapter;
  private provider: ClaudeProvider;
  private tools: Map<string, (input: unknown) => Promise<string>>;
  private toolDefinitions: Tool[];
  private maxTurns: number;

  constructor(
    adapter: IDatabaseAdapter,
    provider: ClaudeProvider,
    maxTurns: number = 10
  ) {
    this.adapter = adapter;
    this.provider = provider;
    this.maxTurns = maxTurns;
    this.tools = new Map();
    this.toolDefinitions = [];

    // Register database tools
    const dbTools = createDatabaseTools(adapter);
    Object.values(dbTools).forEach((tool) => {
      this.toolDefinitions.push(tool.definition);
      this.tools.set(tool.definition.name, tool.execute);
    });

    // Register user interaction tools
    const userTools = createUserInteractionTools();
    Object.values(userTools).forEach((tool) => {
      this.toolDefinitions.push(tool.definition);
      this.tools.set(tool.definition.name, tool.execute);
    });
  }

  /**
   * Main enrichment method - generates base prompt, then enriches with LLM
   */
  async enrich(): Promise<string> {
    console.log("Generating base system prompt...\n");

    // Step 1: Generate base prompt using existing PromptBuilder
    const promptBuilder = new PromptBuilder(this.adapter);
    const basePrompt = await promptBuilder.buildSystemPrompt();

    console.log("Base prompt generated\n");
    console.log("Starting LLM enrichment process...\n");

    // Step 2: Pass base prompt to LLM for enrichment
    const enrichments = await this.runEnrichmentLoop(basePrompt);

    // Step 3: Merge base prompt with enrichments
    const finalPrompt = basePrompt + "\n\n---\n\n" + enrichments;

    return finalPrompt;
  }

  /**
   * Run the conversation loop with the LLM
   */
  private async runEnrichmentLoop(basePrompt: string): Promise<string> {
    const messages: MessageParam[] = [
      {
        role: "user",
        content: `Here is the base system prompt with comprehensive database metadata:\n\n${basePrompt}\n\nPlease analyze this database and provide enriched context as described in your instructions.`,
      },
    ];

    let turnCount = 0;

    while (turnCount < this.maxTurns) {
      turnCount++;

      // Get response from LLM
      const response = await this.provider.sendMessage(
        messages,
        this.toolDefinitions,
        SYSTEM_PROMPT
      );

      // Check if LLM is done (no tool calls)
      const toolUses = response.content.filter(
        (block): block is ToolUseBlock => block.type === "tool_use"
      );

      if (toolUses.length === 0) {
        // LLM is done - extract final text response
        const textBlocks = response.content.filter(
          (block): block is TextBlock => block.type === "text"
        );
        const enrichments = textBlocks.map((block) => block.text).join("\n");
        return enrichments;
      }

      // Execute tool calls
      const toolResults: ToolResultBlockParam[] = [];
      for (const toolUse of toolUses) {
        console.log(`Executing tool: ${toolUse.name}`);
        const executor = this.tools.get(toolUse.name);
        const result = executor
          ? await executor(toolUse.input)
          : JSON.stringify({ error: `Unknown tool: ${toolUse.name}` });
        toolResults.push({
          type: "tool_result",
          tool_use_id: toolUse.id,
          content: result,
        });
      }

      // Add assistant message with tool uses
      messages.push({
        role: "assistant",
        content: response.content,
      });

      // Add user message with tool results
      messages.push({
        role: "user",
        content: toolResults,
      });
    }

    // If we hit max turns, return what we have
    console.log("\nWarning: Reached maximum turns, finalizing enrichment...\n");
    return "# Enriched Context\n\n*Enrichment process reached maximum turns - consider increasing maxTurns parameter.*";
  }
}
