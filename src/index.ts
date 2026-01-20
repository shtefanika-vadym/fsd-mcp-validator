#!/usr/bin/env node
import { FsdMcpServer } from "./server.js";

async function main() {
  const server = new FsdMcpServer();
  await server.run();
}

main().catch((error) => {
  console.error("Fatal error in main():", error);
  process.exit(1);
});
