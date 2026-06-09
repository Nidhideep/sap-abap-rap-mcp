/**
 * Library-backed ADT client (abap-adt-api).
 *
 * The hand-rolled fetch client in adt-client.ts handled reads fine but tripped
 * on the stateful lock handshake and per-release create formats. abap-adt-api
 * solves those across releases, so all WRITE operations go through here.
 */

import { ADTClient, session_types } from "abap-adt-api";
import type { CreatableTypeIds, NewBindingOptions } from "abap-adt-api";
import { env } from "../config/env.js";

let _client: ADTClient | null = null;

export async function getClient(): Promise<ADTClient> {
  if (_client) return _client;
  const c = new ADTClient(
    env.SAP_BASE_URL,
    env.SAP_USERNAME ?? "",
    env.SAP_PASSWORD ?? "",
    env.SAP_CLIENT,
    "EN"
  );
  await c.login();
  _client = c;
  return c;
}

const up = (s: string) => s.toUpperCase();
const transport = (): string | undefined => env.DEFAULT_TRANSPORT || undefined;
const parentPath = (pkg: string) => `/sap/bc/adt/packages/${up(pkg)}`;

/** Object-URL builders (the lock/activate/structure target). */
export const objUrl = {
  cdsView: (n: string) => `/sap/bc/adt/ddic/ddl/sources/${up(n)}`,
  serviceDefinition: (n: string) => `/sap/bc/adt/ddic/srvd/sources/${up(n)}`,
  table: (n: string) => `/sap/bc/adt/ddic/tables/${up(n)}`,
  behaviorDefinition: (n: string) => `/sap/bc/adt/bo/behaviordefinitions/${up(n)}`,
  serviceBinding: (n: string) => `/sap/bc/adt/businessservices/bindings/${up(n)}`,
};

/**
 * Create a source-based object (table, CDS, SRVD, BDEF), write its source, and
 * activate it — using the library's stateful lock session.
 */
export async function createSourceObject(p: {
  objtype: CreatableTypeIds;
  name: string;
  description: string;
  packageName: string;
  source: string;
  objectUrl: string;
}): Promise<{ name: string; activation: string }> {
  const c = await getClient();
  c.stateful = session_types.stateful;
  const name = up(p.name);
  const pkg = up(p.packageName);

  await c.createObject(
    p.objtype,
    name,
    pkg,
    p.description,
    parentPath(pkg),
    undefined,
    transport()
  );

  const struct = await c.objectStructure(p.objectUrl);
  const sourceUrl = ADTClient.mainInclude(struct);
  const lock = await c.lock(p.objectUrl);
  try {
    await c.setObjectSource(sourceUrl, p.source, lock.LOCK_HANDLE, transport());
  } finally {
    await c.unLock(p.objectUrl, lock.LOCK_HANDLE);
  }
  const result = await c.activate(name, p.objectUrl);
  return {
    name,
    activation: result.success ? "active" : `inactive: ${result.messages?.map((m) => m.shortText).join("; ")}`,
  };
}

/** Create an OData service binding referencing a service definition. */
export async function createBindingObject(p: {
  name: string;
  description: string;
  packageName: string;
  serviceDefinition: string;
  category: "0" | "1"; // 0 = OData V2, 1 = OData V4
}): Promise<{ name: string }> {
  const c = await getClient();
  c.stateful = session_types.stateful;
  const name = up(p.name);
  const pkg = up(p.packageName);

  const tr = transport();
  const opts: NewBindingOptions = {
    objtype: "SRVB/SVB",
    name,
    parentName: pkg,
    description: p.description,
    parentPath: parentPath(pkg),
    service: up(p.serviceDefinition),
    bindingtype: "ODATA",
    category: p.category,
    ...(tr ? { transport: tr } : {}),
  };
  await c.createObject(opts);
  // A binding must be activated before it can be published.
  await c.activate(name, objUrl.serviceBinding(name));
  return { name };
}

export async function publishBinding(name: string, version: string) {
  const c = await getClient();
  return c.publishServiceBinding(up(name), version);
}

export async function unpublishBinding(name: string, version: string) {
  const c = await getClient();
  return c.unPublishServiceBinding(up(name), version);
}

export async function runSql(query: string, rows = 200) {
  const c = await getClient();
  return c.runQuery(query, rows);
}
