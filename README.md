# Auto-Meta

> _**Auto**matical **Meta**data extraction for intelligent database interactions_

## Purpose

Auto-Meta automatically extracts and infers metadata from database systems to provide rich context to agentic AI systems. By understanding your database schema, relationships, and data characteristics, AI agents can generate better queries and make more informed decisions.

The project offers two modes:

1. **Standard Mode**: Generates a comprehensive system prompt with database metadata (tables, columns, types, constraints, etc.) without requiring an LLM
2. **LLM-Enriched Mode**: Uses Claude to analyze and enhance the metadata with business context, asking clarifying questions to create a semantically rich system prompt

DuckDB/MotherDuck is used as the sample database adapter, demonstrating how any database system can be integrated through the adapter interface.

## Prerequisites

**For both modes:**
- Node.js (v18 or higher)
- pnpm package manager
- MotherDuck account and token

**Additional for LLM-enriched mode:**
- Anthropic API key (for Claude access)

## Setup

1. **Install dependencies**

```bash
pnpm install
```

2. **Configure environment variables**

Create a `.env` file in the project root:

```bash
touch .env
```

3. **Add your configuration**

Edit `.env` and add the following environment variables:

```
# MotherDuck Configuration (REQUIRED for both modes)
MOTHERDUCK_TOKEN=your_motherduck_token_here
MOTHERDUCK_DATABASE=sample_data
MOTHERDUCK_SCHEMA=main

# Anthropic Claude Configuration (ONLY required for LLM-enriched mode)
ANTHROPIC_API_KEY=your_anthropic_api_key_here

```

**MotherDuck Setup:**
- Sign up at [https://motherduck.com/](https://motherduck.com/)
- Navigate to your account settings
- Generate an access token
- Set `MOTHERDUCK_DATABASE` to your database name (e.g., `sample_data`)
- Set `MOTHERDUCK_SCHEMA` to your schema name (e.g., `main`)

**Anthropic API Setup (only for LLM-enriched mode):**
- Sign up at [https://console.anthropic.com/](https://console.anthropic.com/)
- Navigate to API Keys section
- Generate a new API key
- Set `ANTHROPIC_API_KEY` with your key
- Skip this step if you only plan to use standard mode (`pnpm start`)

## Build

Compile the TypeScript code:

```bash
pnpm build
```

## Run

Auto-Meta can run in two modes depending on your needs:

### Mode 1: Standard Metadata Extraction (Without LLM)

Generate a system prompt using pure metadata extraction—no LLM required:

```bash
pnpm start
```

**What it does:**
- Connects to your MotherDuck database
- Runs a health check (`SELECT version()`)
- Extracts database metadata (tables, columns, types, constraints, relationships)
- Generates a structured system prompt with all the metadata
- Outputs the prompt to console

**Requirements:** Only requires `MOTHERDUCK_TOKEN`, `MOTHERDUCK_DATABASE`, and `MOTHERDUCK_SCHEMA`

**Use this when:** You want fast metadata extraction without AI enhancement, or don't have an Anthropic API key.

---

### Mode 2: LLM-Enriched Metadata (With Claude)

Generate an AI-enhanced system prompt with business context and semantic understanding:

```bash
pnpm llm-enrich
```

**What it does:**
- Connects to your MotherDuck database
- Extracts the base metadata (same as Mode 1)
- Uses Claude to analyze and understand the data
- Asks interactive clarifying questions about business context
- Generates an enriched system prompt with semantic annotations and insights

**Requirements:** Requires both MotherDuck configuration AND `ANTHROPIC_API_KEY`

**Use this when:** You want AI-powered metadata enrichment with business context, or need to generate prompts for complex agentic systems.
