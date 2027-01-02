#!/usr/bin/env node
import { runGuhMcpStdioServer } from "./server.js";

runGuhMcpStdioServer().catch((err) => {
  process.stderr.write(
    `[gemini-ultra-harness] Fatal MCP startup error: ${err instanceof Error ? err.stack || err.message : String(err)}\n`,
  );
  process.exit(1);
});
