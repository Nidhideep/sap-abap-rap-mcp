/**
 * Service Binding (SRVB) tools — get details, create, publish, unpublish.
 * ADT endpoint base: /sap/bc/adt/businessservices/bindings/
 */

import { z } from "zod";
import { adtUrl, getBaseHeaders } from "../config/auth.js";
import { createBindingObject, publishBinding, unpublishBinding } from "../lib/adt.js";
import { env } from "../config/env.js";
import { enforceWritePolicy, auditLog } from "../config/policy.js";

const SRVB_BASE = "/sap/bc/adt/businessservices/bindings";
const pkg = () => env.DEFAULT_PACKAGE;

// ─── Schemas ─────────────────────────────────────────────────────────────────

export const GetBindingDetailsSchema = z.object({
  binding_name: z.string().describe("Service Binding name (e.g. ZUI_MyEntity_O4)"),
});

export const CreateServiceBindingSchema = z.object({
  name: z.string().describe("Service Binding name (e.g. ZUI_MyEntity_O4)"),
  description: z.string().describe("Short description"),
  service_definition: z.string().describe("Service Definition (SRVD) name this binding exposes"),
  binding_type: z
    .enum(["ODATA_V4_UI", "ODATA_V2_UI", "ODATA_V4_WEB_API", "ODATA_V2_WEB_API"])
    .default("ODATA_V4_UI")
    .describe("OData binding type — ODATA_V4_UI for Fiori Elements"),
  package: z.string().optional().describe("Package (default: $TMP)"),
});

export const PublishServiceBindingSchema = z.object({
  binding_name: z.string().describe("Service Binding name to publish"),
  binding_version: z
    .string()
    .default("0001")
    .describe("Service version to publish (default: 0001)"),
});

export const UnpublishServiceBindingSchema = z.object({
  binding_name: z.string().describe("Service Binding name to unpublish"),
  binding_version: z
    .string()
    .default("0001")
    .describe("Service version to unpublish (default: 0001)"),
});

// ─── Handlers ────────────────────────────────────────────────────────────────

export async function getBindingDetails(input: z.infer<typeof GetBindingDetailsSchema>) {
  const nameUpper = input.binding_name.toUpperCase();
  const response = await fetch(adtUrl(`${SRVB_BASE}/${nameUpper}`), {
    method: "GET",
    headers: {
      ...getBaseHeaders(),
      Accept: "application/vnd.sap.adt.businessservices.servicebinding.v2+xml",
    },
  });

  if (!response.ok) {
    throw new Error(
      `get_binding_details failed for ${nameUpper}: ${response.status} ${await response.text()}`
    );
  }

  const xml = await response.text();
  // Extract key fields from the XML response for a clean output
  const publishedMatch = xml.match(/published[^>]*>([^<]+)</i);
  const endpointMatch = xml.match(/endpointUrl[^>]*>([^<]+)</i);
  const typeMatch = xml.match(/bindingType[^>]*>([^<]+)</i);

  return {
    binding_name: nameUpper,
    binding_type: typeMatch?.[1] ?? "unknown",
    endpoint_url: endpointMatch?.[1] ?? null,
    published: publishedMatch?.[1] === "true",
    raw: xml,
  };
}

export async function createServiceBinding(input: z.infer<typeof CreateServiceBindingSchema>) {
  enforceWritePolicy({ toolName: "create_service_binding", objectName: input.name });
  const pkgName = (input.package ?? pkg()).toUpperCase();
  const srvdUpper = input.service_definition.toUpperCase();
  // abap-adt-api creates OData V2 bindings: category "1" = UI, "0" = Web API.
  const category = input.binding_type.includes("WEB_API") ? "0" : "1";

  const { name } = await createBindingObject({
    name: input.name,
    description: input.description,
    packageName: pkgName,
    serviceDefinition: srvdUpper,
    category,
  });

  auditLog({ toolName: "create_service_binding", input, result: "success" });
  return {
    success: true,
    name,
    action: "created",
    package: pkgName,
    binding_type: input.binding_type,
    odata_version: "V2",
    service_definition: srvdUpper,
    note: "Binding created & activated as OData V2. Run publish_service_binding to expose the endpoint at /sap/opu/odata/sap/<NAME>/.",
  };
}

export async function publishServiceBinding(input: z.infer<typeof PublishServiceBindingSchema>) {
  enforceWritePolicy({ toolName: "publish_service_binding", objectName: input.binding_name });
  const nameUpper = input.binding_name.toUpperCase();

  const result = await publishBinding(nameUpper, input.binding_version);

  // Best-effort read-back of the endpoint URL; never fail the publish on it.
  let endpoint_url: string | null = null;
  try {
    endpoint_url = (await getBindingDetails({ binding_name: nameUpper })).endpoint_url;
  } catch {
    /* details read is informational only */
  }

  auditLog({ toolName: "publish_service_binding", input, result: "success" });
  return {
    success: result.severity !== "ERROR",
    binding_name: nameUpper,
    version: input.binding_version,
    action: "published",
    message: result.shortText,
    endpoint_url,
  };
}

export async function unpublishServiceBinding(input: z.infer<typeof UnpublishServiceBindingSchema>) {
  enforceWritePolicy({ toolName: "unpublish_service_binding", objectName: input.binding_name });
  const nameUpper = input.binding_name.toUpperCase();

  const result = await unpublishBinding(nameUpper, input.binding_version);

  auditLog({ toolName: "unpublish_service_binding", input, result: "success" });
  return {
    success: result.severity !== "ERROR",
    binding_name: nameUpper,
    version: input.binding_version,
    action: "unpublished",
    message: result.shortText,
  };
}
