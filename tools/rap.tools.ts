/**
 * RAP (Business Object Layer) tools — Behavior Definitions and Service Definitions.
 */

import { z } from "zod";
import {
  ADT_PATHS,
  ADT_OBJECT_TYPES,
  lockWriteActivateUnlock,
  createAdtObject,
  lockObject,
  unlockObject,
  getCsrfToken,
  readSource,
} from "../lib/adt-client.js";
import { adtUrl, getBaseHeaders } from "../config/auth.js";
import { createSourceObject, objUrl } from "../lib/adt.js";
import { env } from "../config/env.js";
import { enforceWritePolicy, auditLog } from "../config/policy.js";

const pkg = () => env.DEFAULT_PACKAGE;
const transport = () => env.DEFAULT_TRANSPORT;

// ─── Schemas ─────────────────────────────────────────────────────────────────

export const GetBehaviorDefinitionSchema = z.object({
  name: z.string().describe("Behavior Definition (BDEF) name (e.g. ZI_MyEntity)"),
  version: z.string().optional().describe("Version — omit for active version"),
});

export const CreateBehaviorDefinitionSchema = z.object({
  name: z.string().describe("Behavior Definition name (e.g. ZI_MyEntity)"),
  description: z.string().describe("Short description"),
  source: z.string().describe("BDEF source code"),
  package: z.string().optional().describe("Package (default: $TMP)"),
});

export const SaveBehaviorDefinitionSchema = z.object({
  name: z.string().describe("Existing Behavior Definition name"),
  source: z.string().describe("New BDEF source code"),
});

export const DeleteBehaviorDefinitionSchema = z.object({
  name: z.string().describe("Behavior Definition name to delete"),
});

export const GetServiceDefinitionSchema = z.object({
  name: z.string().describe("Service Definition (SRVD) name (e.g. ZUI_MyEntity)"),
  version: z.string().optional().describe("Version — omit for active version"),
});

export const CreateServiceDefinitionSchema = z.object({
  name: z.string().describe("Service Definition name"),
  description: z.string().describe("Short description"),
  source: z.string().describe("SRVD source code"),
  package: z.string().optional().describe("Package (default: $TMP)"),
});

export const SaveServiceDefinitionSchema = z.object({
  name: z.string().describe("Existing Service Definition name"),
  source: z.string().describe("New SRVD source code"),
});

// ─── Handlers ────────────────────────────────────────────────────────────────

export async function getBehaviorDefinition(input: z.infer<typeof GetBehaviorDefinitionSchema>) {
  const source = await readSource(ADT_PATHS.behaviorDefinition(input.name));
  return { name: input.name.toUpperCase(), type: "Behavior Definition (BDEF)", source };
}

export async function createBehaviorDefinition(input: z.infer<typeof CreateBehaviorDefinitionSchema>) {
  enforceWritePolicy({ toolName: "create_behavior_definition", objectName: input.name });
  const pkgName = (input.package ?? pkg()).toUpperCase();

  // BDEF is not in abap-adt-api's CreatableTypes registry; pass the type id
  // directly and let the create flow handle it (verified against the system).
  const r = await createSourceObject({
    objtype: "BDEF/BDO" as never,
    name: input.name,
    description: input.description,
    packageName: pkgName,
    source: input.source,
    objectUrl: objUrl.behaviorDefinition(input.name),
  });

  auditLog({ toolName: "create_behavior_definition", input, result: "success" });
  return { success: true, name: r.name, action: "created", package: pkgName, activation: r.activation };
}

export async function saveBehaviorDefinition(input: z.infer<typeof SaveBehaviorDefinitionSchema>) {
  enforceWritePolicy({ toolName: "save_behavior_definition", objectName: input.name });
  const nameUpper = input.name.toUpperCase();

  await lockWriteActivateUnlock({
    objectPath: ADT_PATHS.behaviorDefinition(nameUpper),
    source: input.source,
    activationTarget: {
      adtObjectType: ADT_OBJECT_TYPES.behaviorDefinition,
      name: nameUpper,
      uri: ADT_PATHS.behaviorDefinition(nameUpper),
    },
  });

  const verified = await readSource(ADT_PATHS.behaviorDefinition(nameUpper));
  auditLog({ toolName: "save_behavior_definition", input: { name: nameUpper }, result: "success" });
  return {
    success: true,
    name: nameUpper,
    action: "saved",
    verification: { linesWritten: input.source.split("\n").length, linesVerified: verified.split("\n").length },
  };
}

export async function deleteBehaviorDefinition(input: z.infer<typeof DeleteBehaviorDefinitionSchema>) {
  enforceWritePolicy({ toolName: "delete_behavior_definition", objectName: input.name });
  const nameUpper = input.name.toUpperCase();
  const token = await getCsrfToken();

  const response = await fetch(adtUrl(ADT_PATHS.behaviorDefinition(nameUpper)), {
    method: "DELETE",
    headers: { ...getBaseHeaders(), "X-CSRF-Token": token },
  });

  if (!response.ok) {
    throw new Error(`Delete BDEF failed for ${nameUpper}: ${response.status} ${await response.text()}`);
  }

  auditLog({ toolName: "delete_behavior_definition", input, result: "success" });
  return { success: true, name: nameUpper, action: "deleted" };
}

export async function getServiceDefinition(input: z.infer<typeof GetServiceDefinitionSchema>) {
  const source = await readSource(ADT_PATHS.serviceDefinition(input.name));
  return { name: input.name.toUpperCase(), type: "Service Definition (SRVD)", source };
}

export async function createServiceDefinition(input: z.infer<typeof CreateServiceDefinitionSchema>) {
  enforceWritePolicy({ toolName: "create_service_definition", objectName: input.name });
  const pkgName = (input.package ?? pkg()).toUpperCase();

  const r = await createSourceObject({
    objtype: "SRVD/SRV",
    name: input.name,
    description: input.description,
    packageName: pkgName,
    source: input.source,
    objectUrl: objUrl.serviceDefinition(input.name),
  });

  auditLog({ toolName: "create_service_definition", input, result: "success" });
  return { success: true, name: r.name, action: "created", package: pkgName, activation: r.activation };
}

export async function saveServiceDefinition(input: z.infer<typeof SaveServiceDefinitionSchema>) {
  enforceWritePolicy({ toolName: "save_service_definition", objectName: input.name });
  const nameUpper = input.name.toUpperCase();

  await lockWriteActivateUnlock({
    objectPath: ADT_PATHS.serviceDefinition(nameUpper),
    source: input.source,
    activationTarget: {
      adtObjectType: ADT_OBJECT_TYPES.serviceDefinition,
      name: nameUpper,
      uri: ADT_PATHS.serviceDefinition(nameUpper),
    },
  });

  const verified = await readSource(ADT_PATHS.serviceDefinition(nameUpper));
  auditLog({ toolName: "save_service_definition", input: { name: nameUpper }, result: "success" });
  return {
    success: true,
    name: nameUpper,
    action: "saved",
    verification: { linesWritten: input.source.split("\n").length, linesVerified: verified.split("\n").length },
  };
}
