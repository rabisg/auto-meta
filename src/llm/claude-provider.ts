/**
 * Claude Sonnet 4.5 provider with extended thinking support
 * Uses Claude SDK streaming API
 */

import Anthropic from "@anthropic-ai/sdk";
import type {
  MessageParam,
  Message,
  Tool,
  ThinkingDelta,
  TextDelta,
} from "@anthropic-ai/sdk/resources/messages/messages.js";

export class ClaudeProvider {
  public client: Anthropic;
  public model: string;
  public maxTokens: number;
  public maxThinkingTokens: number;

  constructor(config: {
    apiKey: string;
    model: string;
    maxTokens: number;
    maxThinkingTokens: number;
  }) {
    // Validate API key
    if (!config.apiKey || config.apiKey.trim() === "") {
      throw new Error(
        "ANTHROPIC_API_KEY is required. Please set it in your environment variables or .env file."
      );
    }

    this.client = new Anthropic({ apiKey: config.apiKey });
    this.model = config.model;
    this.maxTokens = config.maxTokens;
    this.maxThinkingTokens = config.maxThinkingTokens;
  }

  async sendMessage(
    messages: MessageParam[],
    tools: Tool[],
    systemPrompt?: string
  ): Promise<Message> {
    // Build streaming params with thinking enabled
    const streamParams = {
      model: this.model,
      max_tokens: this.maxTokens,
      messages,
      tools: tools.length > 0 ? tools : undefined,
      system: systemPrompt,
      thinking: {
        type: "enabled" as const,
        budget_tokens: this.maxThinkingTokens,
      },
    };

    // Use SDK's stream() method
    const stream = this.client.messages.stream(streamParams);

    let thinkingStarted = false;
    let responseStarted = false;

    // Process stream events and print as they arrive
    for await (const event of stream) {
      if (event.type === "content_block_start") {
        // Reset flags for each new block
        thinkingStarted = false;
        responseStarted = false;
      } else if (event.type === "content_block_delta") {
        const delta = event.delta;
        if (delta.type === "thinking_delta") {
          if (!thinkingStarted) {
            process.stdout.write("\n[Thinking] ");
            thinkingStarted = true;
          }
          process.stdout.write((delta as ThinkingDelta).thinking);
        } else if (delta.type === "text_delta") {
          if (!responseStarted) {
            process.stdout.write("\n[Response] ");
            responseStarted = true;
          }
          process.stdout.write((delta as TextDelta).text);
        }
      } else if (event.type === "content_block_stop") {
        process.stdout.write("\n");
      }
    }

    // Get final message from stream
    const finalMessage = await stream.finalMessage();
    return finalMessage;
  }
}
