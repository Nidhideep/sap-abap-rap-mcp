/**
 * Execute tools — program runner, SQL console, ST22 dumps, CSRF token.
 */

import { z } from "zod";
import { adtUrl, getBaseHeaders } from "../config/auth.js";
import { getCsrfToken, fetchCsrfToken } from "../lib/adt-client.js";
import { enforceWritePolicy } from "../config/policy.js";

// ─── Schemas ─────────────────────────────────────────────────────────────────

export const ExecuteProgramSchema = z.object({
  name: z.string().describe("ABAP program name to execute and capture WRITE output"),
});

export const ExecuteSqlSchema = z.object({
  query: z.string().describe("ABAP SQL (Open SQL) query to execute — SELECT statements only"),
});

export const FetchSt22DumpsSchema = z.object({
  date: z.string().regex(/^\d{8}$/, "Date must be YYYYMMDD format").describe("Date in YYYYMMDD format"),
  user: z.string().optional().describe("Filter by username (optional)"),
  max_results: z.number().int().positive().optional().default(20).describe("Max dumps to return"),
});

// ─── Handlers ────────────────────────────────────────────────────────────────

export async function executeProgram(input: z.infer<typeof ExecuteProgramSchema>) {
  enforceWritePolicy({ toolName: "execute_program", objectName: input.name });

  const nameUpper = input.name.toUpperCase();
  const token = await getCsrfToken();

  const response = await fetch(adtUrl(`/sap/bc/adt/programs/programs/${nameUpper}/run`), {
    method: "POST",
    headers: {
      ...getBaseHeaders(),
      "X-CSRF-Token": token,
      Accept: "application/xml",
    },
  });

  if (!response.ok) {
    throw new Error(
      `Program execution failed for ${nameUpper}: ${response.status} ${await response.text()}`
    );
  }

  const output = await response.text();
  return { program: nameUpper, output };
}

export async function executeSql(input: z.infer<typeof ExecuteSqlSchema>) {
  const token = await getCsrfToken();

  const response = await fetch(
    adtUrl("/sap/bc/adt/datapreview/sqlconsole?rowNumber=200&dataPreviewId=1"),
    {
      method: "POST",
      headers: {
        ...getBaseHeaders(),
        "X-CSRF-Token": token,
        "Content-Type": "text/plain; charset=utf-8",
        Accept: "application/xml",
      },
      body: input.query,
    }
  );

  if (!response.ok) {
    throw new Error(`SQL execution failed: ${response.status} ${await response.text()}`);
  }

  const result = await response.text();
  return { query: input.query, result };
}

export async function fetchSt22Dumps(input: z.infer<typeof FetchSt22DumpsSchema>) {
  let path = `/sap/bc/adt/runtime/dumps?date=${input.date}`;
  if (input.user) path += `&user=${encodeURIComponent(input.user)}`;
  if (input.max_results) path += `&top=${input.max_results}`;

  const response = await fetch(adtUrl(path), {
    method: "GET",
    headers: { ...getBaseHeaders(), Accept: "application/xml" },
  });

  if (!response.ok) {
    throw new Error(`ST22 fetch failed: ${response.status} ${await response.text()}`);
  }

  const dumps = await response.text();
  return {
    date: input.date,
    user_filter: input.user ?? null,
    dumps,
  };
}

export async function getCsrfTokenTool() {
  const token = await fetchCsrfToken();
  return { csrf_token: token, note: "Token is cached internally. Refresh happens automatically on 403." };
}
