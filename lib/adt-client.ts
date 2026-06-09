/**
 * ADT HTTP client — CSRF token management, lock/unlock/activate pattern.
 *
 * SAP ADT write flow:
 *   1. Fetch CSRF token (cached; refresh on 403)
 *   2. Lock object  → lockHandle
 *   3. PUT source   (If-Match: lockHandle)
 *   4. Activate
 *   5. Unlock
 */

import { adtUrl, getBaseHeaders } from "../config/auth.js";
import { env } from "../config/env.js";

// ─── Object type registry ────────────────────────────────────────────────────

export const ADT_OBJECT_TYPES = {
  program: "PROG/P",
  class: "CLAS/OC",
  interface: "INTF/OI",
  functionGroup: "FUGR/F",
  functionModule: "FUGR/FF",
  include: "PROG/PI",
  cdsView: "DDLS/S",
  cdsExtension: "DDLX/E",
  structure: "SSTR/OI",
  table: "TABL/DT",
  dataElement: "DTEL/DE",
  domain: "DOMA/DO",
  behaviorDefinition: "BDEF/S",
  serviceDefinition: "SRVD/S",
} as const;

// ─── ADT path builder ─────────────────────────────────────────────────────────

export const ADT_PATHS = {
  program: (name: string) => `/sap/bc/adt/programs/programs/${name.toUpperCase()}`,
  class: (name: string) => `/sap/bc/adt/oo/classes/${name.toUpperCase()}`,
  interface: (name: string) => `/sap/bc/adt/oo/interfaces/${name.toUpperCase()}`,
  functionGroup: (name: string) => `/sap/bc/adt/functions/groups/${name.toUpperCase()}`,
  functionModule: (fg: string, fm: string) =>
    `/sap/bc/adt/functions/groups/${fg.toUpperCase()}/fmodules/${fm.toUpperCase()}`,
  include: (name: string) => `/sap/bc/adt/programs/includes/${name.toUpperCase()}`,
  cdsView: (name: string) => `/sap/bc/adt/ddic/ddl/sources/${name.toUpperCase()}`,
  cdsExtension: (name: string) => `/sap/bc/adt/ddlx/sources/${name.toUpperCase()}`,
  structure: (name: string) => `/sap/bc/adt/ddic/structures/${name.toUpperCase()}`,
  table: (name: string) => `/sap/bc/adt/ddic/tables/${name.toUpperCase()}`,
  dataElement: (name: string) => `/sap/bc/adt/ddic/dataelements/${name.toUpperCase()}`,
  domain: (name: string) => `/sap/bc/adt/ddic/domains/${name.toUpperCase()}`,
  behaviorDefinition: (name: string) => `/sap/bc/adt/bo/behaviordefinitions/${name.toUpperCase()}`,
  serviceDefinition: (name: string) => `/sap/bc/adt/ddic/srvd/sources/${name.toUpperCase()}`,
};

// ─── CSRF token + session cookie cache ───────────────────────────────────────
//
// SAP binds the CSRF token to the session cookie (SAP_SESSIONID/sap-usercontext).
// Node's fetch has no cookie jar, so we capture Set-Cookie from the token fetch
// and replay it on every mutating request — otherwise the token is rejected 403.
// The lock→write→activate→unlock flow additionally requires a *stateful* session.

let cachedCsrfToken: string | null = null;
let sessionCookies: string | null = null;

const STATEFUL = { "X-sap-adt-sessiontype": "stateful" } as const;

function captureCookies(response: Response): void {
  const anyHeaders = response.headers as unknown as { getSetCookie?: () => string[] };
  const list = typeof anyHeaders.getSetCookie === "function" ? anyHeaders.getSetCookie() : [];
  if (list.length) {
    sessionCookies = list.map((c) => c.split(";")[0]).join("; ");
  }
}

/** Base headers + replayed session cookie + any extras. */
export function sessionHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return {
    ...getBaseHeaders(),
    ...STATEFUL,
    ...(sessionCookies ? { Cookie: sessionCookies } : {}),
    ...extra,
  };
}

export async function fetchCsrfToken(): Promise<string> {
  const response = await fetch(adtUrl("/sap/bc/adt/discovery"), {
    method: "GET",
    headers: {
      ...getBaseHeaders(),
      ...STATEFUL,
      "X-CSRF-Token": "Fetch",
      Accept: "application/atomsvc+xml",
    },
  });

  if (!response.ok) {
    throw new Error(`CSRF fetch failed: ${response.status} ${await response.text()}`);
  }

  const token = response.headers.get("x-csrf-token");
  if (!token || token === "Required") {
    throw new Error("SAP did not return a CSRF token — check credentials and SAP_BASE_URL");
  }

  captureCookies(response);
  cachedCsrfToken = token;
  if (env.LOG_LEVEL === "debug") console.error("[adt-client] CSRF token + session refreshed");
  return token;
}

export async function getCsrfToken(): Promise<string> {
  if (!cachedCsrfToken) return fetchCsrfToken();
  return cachedCsrfToken;
}

export function invalidateCsrfToken(): void {
  cachedCsrfToken = null;
}

// ─── Source read ─────────────────────────────────────────────────────────────

export async function readSource(objectPath: string): Promise<string> {
  const response = await fetch(adtUrl(`${objectPath}/source/main`), {
    method: "GET",
    headers: { ...getBaseHeaders(), Accept: "text/plain" },
  });

  if (!response.ok) {
    throw new Error(
      `ADT read failed for ${objectPath}: ${response.status} ${await response.text()}`
    );
  }
  return response.text();
}

export async function readXml(path: string): Promise<string> {
  const response = await fetch(adtUrl(path), {
    method: "GET",
    headers: {
      ...getBaseHeaders(),
      Accept: "application/xml, application/vnd.sap.adt+xml",
    },
  });

  if (!response.ok) {
    throw new Error(`ADT read failed for ${path}: ${response.status} ${await response.text()}`);
  }
  return response.text();
}

// ─── Lock / unlock ────────────────────────────────────────────────────────────

export async function lockObject(objectPath: string): Promise<string> {
  const token = await getCsrfToken();
  const response = await fetch(adtUrl(`${objectPath}?lockMode=MODIFY`), {
    method: "POST",
    headers: sessionHeaders({
      "X-CSRF-Token": token,
      Accept: "application/vnd.sap.as+xml",
    }),
  });

  if (response.status === 403) {
    invalidateCsrfToken();
    const fresh = await fetchCsrfToken();
    return lockObject_internal(objectPath, fresh);
  }
  if (!response.ok) {
    throw new Error(
      `Lock failed for ${objectPath}: ${response.status} ${await response.text()}`
    );
  }

  const body = await response.text();
  const match = /lockHandle[^>]*>([^<]+)</.exec(body) ?? /"lockHandle"\s*:\s*"([^"]+)"/.exec(body);
  if (!match?.[1]) {
    throw new Error(`Could not extract lockHandle from lock response for ${objectPath}`);
  }
  return match[1];
}

async function lockObject_internal(objectPath: string, token: string): Promise<string> {
  const response = await fetch(adtUrl(`${objectPath}?lockMode=MODIFY`), {
    method: "POST",
    headers: sessionHeaders({
      "X-CSRF-Token": token,
      Accept: "application/vnd.sap.as+xml",
    }),
  });
  if (!response.ok) {
    throw new Error(
      `Lock failed for ${objectPath}: ${response.status} ${await response.text()}`
    );
  }
  const body = await response.text();
  const match = /lockHandle[^>]*>([^<]+)</.exec(body) ?? /"lockHandle"\s*:\s*"([^"]+)"/.exec(body);
  if (!match?.[1]) {
    throw new Error(`Could not extract lockHandle from lock response for ${objectPath}`);
  }
  return match[1];
}

export async function unlockObject(objectPath: string, lockHandle: string): Promise<void> {
  const token = await getCsrfToken();
  await fetch(adtUrl(`${objectPath}/lock?lockHandle=${encodeURIComponent(lockHandle)}`), {
    method: "DELETE",
    headers: sessionHeaders({ "X-CSRF-Token": token }),
  });
  // Unlock failures are non-fatal — the lock will expire server-side
}

// ─── Write source ─────────────────────────────────────────────────────────────

export async function writeSource(
  objectPath: string,
  source: string,
  lockHandle: string
): Promise<void> {
  const token = await getCsrfToken();
  const response = await fetch(adtUrl(`${objectPath}/source/main`), {
    method: "PUT",
    headers: sessionHeaders({
      "X-CSRF-Token": token,
      "If-Match": lockHandle,
      "Content-Type": "text/plain; charset=utf-8",
    }),
    body: source,
  });

  if (!response.ok) {
    throw new Error(
      `Source write failed for ${objectPath}: ${response.status} ${await response.text()}`
    );
  }
}

// ─── Activation ───────────────────────────────────────────────────────────────

export interface ActivationTarget {
  adtObjectType: string;
  name: string;
  uri: string;
  packageName?: string;
}

export async function activateObjects(targets: ActivationTarget[]): Promise<void> {
  const token = await getCsrfToken();

  const refs = targets
    .map(
      (t) =>
        `<adtcore:objectReference adtcore:adtObjectType="${t.adtObjectType}" ` +
        `adtcore:name="${t.name}" ` +
        `adtcore:uri="${t.uri}"` +
        (t.packageName ? ` adtcore:packageName="${t.packageName}"` : "") +
        `/>`
    )
    .join("\n  ");

  const body =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<adtcore:objectReferences xmlns:adtcore="http://www.sap.com/adt/core">\n` +
    `  ${refs}\n` +
    `</adtcore:objectReferences>`;

  const response = await fetch(
    adtUrl("/sap/bc/adt/activation/activate?method=activate&preauditRequested=true"),
    {
      method: "POST",
      headers: sessionHeaders({
        "X-CSRF-Token": token,
        "Content-Type":
          "application/vnd.sap.as+xml; charset=UTF-8; dataname=com.sap.adt.ActivationObjectList",
        Accept: "application/xml",
      }),
      body,
    }
  );

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Activation failed: ${response.status} ${text}`);
  }
}

// ─── Lock → write → activate → unlock (composite) ────────────────────────────

export async function lockWriteActivateUnlock(params: {
  objectPath: string;
  source: string;
  activationTarget: ActivationTarget;
}): Promise<void> {
  const lockHandle = await lockObject(params.objectPath);
  try {
    await writeSource(params.objectPath, params.source, lockHandle);
    await activateObjects([params.activationTarget]);
  } finally {
    await unlockObject(params.objectPath, lockHandle);
  }
}

// ─── Object creation ──────────────────────────────────────────────────────────

// Each ADT collection requires its own creation media type (verified against the
// system's ADT discovery document — a single generic type returns 415).
const CREATE_CONTENT_TYPES: Record<string, string> = {
  "/sap/bc/adt/ddic/tables": "application/vnd.sap.adt.tables.v2+xml",
  "/sap/bc/adt/ddic/ddl/sources": "application/vnd.sap.adt.ddlSource+xml",
  "/sap/bc/adt/ddlx/sources": "application/vnd.sap.adt.ddlxSource+xml",
  "/sap/bc/adt/bo/behaviordefinitions": "application/vnd.sap.adt.blues.v1+xml",
  "/sap/bc/adt/ddic/srvd/sources": "application/vnd.sap.adt.ddic.srvd.v1+xml",
  "/sap/bc/adt/businessservices/bindings":
    "application/vnd.sap.adt.businessservices.servicebinding.v2+xml",
};

function createContentType(collectionPath: string): string {
  const ct =
    CREATE_CONTENT_TYPES[collectionPath] ??
    "application/vnd.sap.adt.repo.object.create.v2+xml";
  return `${ct}; charset=UTF-8`;
}

export async function createAdtObject(params: {
  collectionPath: string;
  xmlBody: string;
  packageName: string;
  transportRequest?: string | undefined;
}): Promise<void> {
  const token = await getCsrfToken();
  const headers: Record<string, string> = sessionHeaders({
    "X-CSRF-Token": token,
    "Content-Type": createContentType(params.collectionPath),
    // The create echoes the object back in its own media type — base headers ask
    // for application/json, which the create endpoints reject with 406.
    Accept: CREATE_CONTENT_TYPES[params.collectionPath] ?? "*/*",
    "sap-package": params.packageName,
  });
  if (params.transportRequest) {
    headers["sap-transport"] = params.transportRequest;
  }

  const response = await fetch(adtUrl(params.collectionPath), {
    method: "POST",
    headers,
    body: params.xmlBody,
  });

  if (!response.ok) {
    throw new Error(
      `Object creation failed at ${params.collectionPath}: ${response.status} ${await response.text()}`
    );
  }
}
