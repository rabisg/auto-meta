# Auto-Meta

An experimentation in automatic metadata inference from databases to pass to agentic systems for better query performance. DuckDB/MotherDuck is used as a sample adapter.

## Purpose

This project explores how to automatically extract and infer metadata from database systems to provide context to agentic AI systems, enabling them to generate better queries and make more informed decisions.

## Prerequisites

- Node.js (v18 or higher)
- pnpm package manager
- MotherDuck account and token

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
# MotherDuck Configuration
MOTHERDUCK_TOKEN=your_motherduck_token_here
MOTHERDUCK_DATABASE=sample_data
MOTHERDUCK_SCHEMA=main

# Anthropic Claude Configuration (required for LLM enrichment)
ANTHROPIC_API_KEY=your_anthropic_api_key_here

# Claude Model Settings (optional)
CLAUDE_MODEL=claude-sonnet-4.5-20250514
MAX_THINKING_TOKENS=10000
```

**MotherDuck Setup:**
- Sign up at [https://motherduck.com/](https://motherduck.com/)
- Navigate to your account settings
- Generate an access token
- Set `MOTHERDUCK_DATABASE` to your database name (e.g., `sample_data`)
- Set `MOTHERDUCK_SCHEMA` to your schema name (e.g., `main`)

**Anthropic API Setup:**
- Sign up at [https://console.anthropic.com/](https://console.anthropic.com/)
- Navigate to API Keys section
- Generate a new API key
- Set `ANTHROPIC_API_KEY` with your key (required for `pnpm llm-enrich`)

## Build

Compile the TypeScript code:

```bash
pnpm build
```

## Run

### Basic System Prompt Generation

Execute the basic system prompt generator:

```bash
pnpm start
```

This will:

- Connect to MotherDuck
- Run a health check using `SELECT version()`
- Generate a comprehensive system prompt with database metadata
- Display the DuckDB version information

### LLM-Enriched System Prompt

Execute the LLM enrichment process:

```bash
pnpm llm-enrich
```

This will:

- Connect to MotherDuck
- Generate the base system prompt
- Use Claude to analyze and enrich the prompt with business context
- Interactively ask clarifying questions if needed
- Output an enriched system prompt

**Note:** Requires `ANTHROPIC_API_KEY` to be set in your `.env` file

## Project Structure

```
auto-meta/
├── src/
│   ├── index.ts          # Basic prompt generation entry point
│   ├── llm-index.ts      # LLM enrichment entry point
│   ├── promptBuilder.ts  # System prompt builder
│   ├── types.ts          # Shared type definitions
│   ├── db/
│   │   └── connection.ts # MotherDuck connection adapter
│   ├── adapters/
│   │   └── IDatabaseAdapter.ts # Database adapter interface
│   └── llm/
│       ├── claude-provider.ts  # Claude API provider
│       ├── enricher.ts         # LLM enrichment orchestrator
│       ├── types.ts            # LLM-specific types
│       └── tools/              # LLM tools for database exploration
├── package.json
├── tsconfig.json
├── .env                   # Environment variables (create from setup)
└── README.md
```

## Technologies

- **DuckDB Node.js client**: Official driver that supports MotherDuck connections
- **Anthropic Claude SDK**: For LLM-powered schema enrichment
- **Zod**: Runtime type validation for tool schemas
- **dotenv**: Environment variable management
- **TypeScript**: Type safety and modern JavaScript features

## Environment Variables Reference

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `MOTHERDUCK_TOKEN` | Yes | - | Your MotherDuck access token |
| `MOTHERDUCK_DATABASE` | Yes | - | MotherDuck database name |
| `MOTHERDUCK_SCHEMA` | Yes | - | Database schema name (e.g., `main`) |
| `ANTHROPIC_API_KEY` | Yes (for LLM) | - | Anthropic API key for Claude |
| `CLAUDE_MODEL` | No | `claude-sonnet-4.5-20250514` | Claude model version |
| `MAX_THINKING_TOKENS` | No | `10000` | Max tokens for thinking budget |
