import { env } from "./env.js";

export class PolicyViolation extends Error {
  constructor(rule: string, detail: string) {
    super(`Policy violation [${rule}]: ${detail}`);
    this.name = "PolicyViolation";
  }
}

export function enforceWritePolicy(context: { toolName: string; objectName?: string }): void {
  if (env.DRY_RUN) {
    throw new PolicyViolation(
      "DRY_RUN",
      `Write blocked — DRY_RUN=true. Tool: ${context.toolName}`
    );
  }
}

export function auditLog(entry: {
  toolName: string;
  input: unknown;
  result: "success" | "error";
  detail?: string;
}): void {
  if (env.LOG_LEVEL === "debug" || env.LOG_LEVEL === "info") {
    console.error(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        audit: true,
        ...entry,
      })
    );
  }
}
