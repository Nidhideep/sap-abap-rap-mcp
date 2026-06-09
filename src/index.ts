import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./server.js";

async function main(): Promise<void> {
  const server = createServer();
  const transport = new StdioServerTransport();

  await server.connect(transport);

  console.error("[abap-adt-mcp-server] running on stdio — 30 tools registered");
}

main().catch((error) => {
  console.error("[abap-adt-mcp-server] fatal error:", error);
  process.exit(1);
});
