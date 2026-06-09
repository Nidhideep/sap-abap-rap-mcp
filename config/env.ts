import { config } from "dotenv";
import { z } from "zod";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

// Load .env from the process cwd (dev) AND from the package root (when the
// server is spawned as an MCP subprocess with an unrelated cwd). dotenv does
// not override already-set vars, so cwd wins when present.
config();
const here = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(here, "../../.env") });

const EnvSchema = z.object({
  SAP_BASE_URL: z.string().url("SAP_BASE_URL must be a valid URL, e.g. https://my.sap.host:8443"),
  SAP_CLIENT: z.string().default("100"),

  AUTH_METHOD: z.enum(["basic", "token"]).default("basic"),
  SAP_USERNAME: z.string().optional(),
  SAP_PASSWORD: z.string().optional(),
  SAP_TOKEN: z.string().optional(),

  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  // NB: do NOT use z.coerce.boolean() — Boolean("false") === true. Parse the
  // string explicitly so DRY_RUN=false actually disables dry-run.
  DRY_RUN: z
    .string()
    .optional()
    .default("false")
    .transform((v) => /^(true|1|yes|on)$/i.test(v.trim())),

  DEFAULT_PACKAGE: z.string().default("$TMP"),
  DEFAULT_TRANSPORT: z.string().optional(),
});

function loadEnv() {
  const result = EnvSchema.safeParse(process.env);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Environment configuration invalid:\n${issues}`);
  }
  return result.data;
}

export const env = loadEnv();
export type Env = typeof env;
