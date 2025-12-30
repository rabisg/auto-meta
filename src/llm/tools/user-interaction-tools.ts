/**
 * User interaction tools - simplified with Zod validation
 */

import { z } from "zod";
import * as readline from "readline";
import { createTool } from "./tool-builder";

/**
 * Create user interaction tools
 */
export function createUserInteractionTools() {
  const askUser = createTool({
    name: "askUser",
    description:
      "Ask the user one or more clarifying questions about the database, business logic, or domain knowledge. Batch multiple questions together to minimize back-and-forth.",
    inputSchema: z.object({
      questions: z
        .array(z.string())
        .min(1)
        .describe("Array of questions to ask the user"),
    }),
    handler: async ({ questions }) => {
      console.log("\nClaude has", questions.length, "question(s):\n");

      // Display all questions
      questions.forEach((q: string, i: number) =>
        console.log(`   ${i + 1}. ${q}`)
      );
      console.log("\nYour answers:\n");

      // Create readline interface
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
      });

      // Helper to ask a question
      const ask = (prompt: string): Promise<string> =>
        new Promise((resolve) => rl.question(prompt, resolve));

      // Collect answers
      const answers = [];
      for (let i = 0; i < questions.length; i++) {
        const answer = await ask(`${i + 1}> `);
        answers.push({ question: questions[i], answer: answer.trim() });
      }

      rl.close();
      console.log();

      return answers;
    },
  });

  return { askUser };
}
