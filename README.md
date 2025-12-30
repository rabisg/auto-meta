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

Copy the `.env.example` file to `.env`:

```bash
cp .env.example .env
```

3. **Add your MotherDuck configuration**

Edit `.env` and add your MotherDuck token and database name:

```
MOTHERDUCK_TOKEN=your_actual_token_here
MOTHERDUCK_DATABASE=sample_data
```

To get a MotherDuck token:

- Sign up at [https://motherduck.com/](https://motherduck.com/)
- Navigate to your account settings
- Generate an access token

The `MOTHERDUCK_DATABASE` should be set to the name of your MotherDuck database (e.g., `sample_data`, `my_database`, etc.)

## Build

Compile the TypeScript code:

```bash
pnpm build
```

## Run

Execute the health check:

```bash
pnpm start
```

This will:

- Connect to MotherDuck
- Run a health check using `SELECT version()`
- Display the DuckDB version information
- Verify the connection is working properly

## Project Structure

```
auto-meta/
├── src/
│   ├── index.ts          # Main entry point
│   └── db/
│       └── connection.ts  # MotherDuck connection and health check
├── package.json
├── tsconfig.json
├── .env.example           # Template for environment variables
└── README.md
```

## Technologies

- **DuckDB Node.js client**: Official driver that supports MotherDuck connections
- **dotenv**: Environment variable management
- **TypeScript**: Type safety and modern JavaScript features
