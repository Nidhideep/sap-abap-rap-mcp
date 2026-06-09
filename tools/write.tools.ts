/**
 * Create, Change & Delete tools — write operations that require CSRF, lock/unlock, activation.
 * Always calls enforceWritePolicy before executing, auditLog after.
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

// ─── Shared helpers ───────────────────────────────────────────────────────────

const pkg = () => env.DEFAULT_PACKAGE;
const transport = () => env.DEFAULT_TRANSPORT;

// ─── Schemas ─────────────────────────────────────────────────────────────────

export const CreateProgramSchema = z.object({
  name: z.string().describe("Program name (e.g. ZMY_REPORT)"),
  description: z.string().describe("Short description"),
  source: z.string().describe("ABAP source code"),
  package: z.string().optional().describe("Package (default: $TMP)"),
});

export const ChangeProgramSchema = z.object({
  name: z.string().describe("Existing program name"),
  source: z.string().describe("New ABAP source code"),
});

export const CreateClassSchema = z.object({
  name: z.string().describe("Class name (e.g. ZCL_MY_CLASS)"),
  description: z.string().describe("Short description"),
  source: z.string().describe("ABAP class source code"),
  package: z.string().optional().describe("Package (default: $TMP)"),
});

export const ChangeClassSchema = z.object({
  name: z.string().describe("Existing class name"),
  source: z.string().describe("New ABAP class source code"),
});

export const CreateInterfaceSchema = z.object({
  name: z.string().describe("Interface name (e.g. ZIF_MY_INTERFACE)"),
  description: z.string().describe("Short description"),
  source: z.string().describe("ABAP interface source code"),
  package: z.string().optional().describe("Package (default: $TMP)"),
});

export const ChangeInterfaceSchema = z.object({
  name: z.string().describe("Existing interface name"),
  source: z.string().describe("New ABAP interface source code"),
});

export const CreateCdsViewSchema = z.object({
  name: z.string().describe("CDS view name (e.g. ZI_MyEntity)"),
  description: z.string().describe("Short description"),
  source: z.string().describe("CDS DDL source code"),
  package: z.string().optional().describe("Package (default: $TMP)"),
});

export const ChangeCdsViewSchema = z.object({
  name: z.string().describe("Existing CDS view name"),
  source: z.string().describe("New CDS DDL source code"),
});

export const DeleteCdsViewSchema = z.object({
  name: z.string().describe("CDS view name to delete"),
});

export const CreateCdsExtensionSchema = z.object({
  name: z.string().describe("CDS extension (DDLX) name"),
  description: z.string().describe("Short description"),
  source: z.string().describe("CDS DDLX source code"),
  package: z.string().optional().describe("Package (default: $TMP)"),
});

export const ChangeStructureSchema = z.object({
  name: z.string().describe("DDIC structure name"),
  source: z.string().describe("New structure definition source"),
});

export const CreateDomainSchema = z.object({
  name: z.string().describe("Domain name (e.g. ZDOM_MY_DOMAIN)"),
  description: z.string().describe("Short description"),
  data_type: z.string().describe("ABAP built-in type (e.g. CHAR, NUMC, DEC)"),
  length: z.number().int().positive().describe("Field length"),
  decimals: z.number().int().nonnegative().optional().describe("Decimal places (for DEC/QUAN/CURR)"),
  package: z.string().optional(),
});

export const CreateDataElementSchema = z.object({
  name: z.string().describe("Data element name (e.g. ZDE_MY_FIELD)"),
  description: z.string().describe("Short description (field label)"),
  domain: z.string().optional().describe("Existing domain name (alternative to data_type/length)"),
  data_type: z.string().optional().describe("ABAP built-in type when not using a domain"),
  length: z.number().int().positive().optional().describe("Length when not using a domain"),
  package: z.string().optional(),
});

// ─── Handlers ────────────────────────────────────────────────────────────────

export async function createAbapProgram(input: z.infer<typeof CreateProgramSchema>) {
  enforceWritePolicy({ toolName: "create_abap_program", objectName: input.name });
  const pkgName = (input.package ?? pkg()).toUpperCase();
  const nameUpper = input.name.toUpperCase();

  const xmlBody =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<program:abapProgram xmlns:program="http://www.sap.com/adt/programs/programs"\n` +
    `  xmlns:adtcore="http://www.sap.com/adt/core"\n` +
    `  adtcore:description="${input.description}"\n` +
    `  adtcore:language="EN"\n` +
    `  adtcore:name="${nameUpper}"\n` +
    `  adtcore:packageName="${pkgName}"\n` +
    `  program:programType="executableProgram"/>`;

  await createAdtObject({
    collectionPath: "/sap/bc/adt/programs/programs",
    xmlBody,
    packageName: pkgName,
    transportRequest: transport(),
  });

  await lockWriteActivateUnlock({
    objectPath: ADT_PATHS.program(nameUpper),
    source: input.source,
    activationTarget: {
      adtObjectType: ADT_OBJECT_TYPES.program,
      name: nameUpper,
      uri: ADT_PATHS.program(nameUpper),
      packageName: pkgName,
    },
  });

  auditLog({ toolName: "create_abap_program", input, result: "success" });
  return { success: true, name: nameUpper, action: "created", package: pkgName };
}

export async function changeAbapProgram(input: z.infer<typeof ChangeProgramSchema>) {
  enforceWritePolicy({ toolName: "change_abap_program", objectName: input.name });
  const nameUpper = input.name.toUpperCase();

  await lockWriteActivateUnlock({
    objectPath: ADT_PATHS.program(nameUpper),
    source: input.source,
    activationTarget: {
      adtObjectType: ADT_OBJECT_TYPES.program,
      name: nameUpper,
      uri: ADT_PATHS.program(nameUpper),
    },
  });

  const verified = await readSource(ADT_PATHS.program(nameUpper));
  auditLog({ toolName: "change_abap_program", input: { name: nameUpper }, result: "success" });
  return {
    success: true,
    name: nameUpper,
    action: "updated",
    verification: { linesWritten: input.source.split("\n").length, linesVerified: verified.split("\n").length },
  };
}

export async function createAbapClass(input: z.infer<typeof CreateClassSchema>) {
  enforceWritePolicy({ toolName: "create_abap_class", objectName: input.name });
  const pkgName = (input.package ?? pkg()).toUpperCase();
  const nameUpper = input.name.toUpperCase();

  const xmlBody =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<oo:abapClass xmlns:oo="http://www.sap.com/adt/oo"\n` +
    `  xmlns:adtcore="http://www.sap.com/adt/core"\n` +
    `  adtcore:description="${input.description}"\n` +
    `  adtcore:language="EN"\n` +
    `  adtcore:name="${nameUpper}"\n` +
    `  adtcore:packageName="${pkgName}"/>`;

  await createAdtObject({
    collectionPath: "/sap/bc/adt/oo/classes",
    xmlBody,
    packageName: pkgName,
    transportRequest: transport(),
  });

  await lockWriteActivateUnlock({
    objectPath: ADT_PATHS.class(nameUpper),
    source: input.source,
    activationTarget: {
      adtObjectType: ADT_OBJECT_TYPES.class,
      name: nameUpper,
      uri: ADT_PATHS.class(nameUpper),
      packageName: pkgName,
    },
  });

  auditLog({ toolName: "create_abap_class", input, result: "success" });
  return { success: true, name: nameUpper, action: "created", package: pkgName };
}

export async function changeAbapClass(input: z.infer<typeof ChangeClassSchema>) {
  enforceWritePolicy({ toolName: "change_abap_class", objectName: input.name });
  const nameUpper = input.name.toUpperCase();

  await lockWriteActivateUnlock({
    objectPath: ADT_PATHS.class(nameUpper),
    source: input.source,
    activationTarget: {
      adtObjectType: ADT_OBJECT_TYPES.class,
      name: nameUpper,
      uri: ADT_PATHS.class(nameUpper),
    },
  });

  auditLog({ toolName: "change_abap_class", input: { name: nameUpper }, result: "success" });
  return { success: true, name: nameUpper, action: "updated" };
}

export async function createAbapInterface(input: z.infer<typeof CreateInterfaceSchema>) {
  enforceWritePolicy({ toolName: "create_interface", objectName: input.name });
  const pkgName = (input.package ?? pkg()).toUpperCase();
  const nameUpper = input.name.toUpperCase();

  const xmlBody =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<oo:abapInterface xmlns:oo="http://www.sap.com/adt/oo"\n` +
    `  xmlns:adtcore="http://www.sap.com/adt/core"\n` +
    `  adtcore:description="${input.description}"\n` +
    `  adtcore:language="EN"\n` +
    `  adtcore:name="${nameUpper}"\n` +
    `  adtcore:packageName="${pkgName}"/>`;

  await createAdtObject({
    collectionPath: "/sap/bc/adt/oo/interfaces",
    xmlBody,
    packageName: pkgName,
    transportRequest: transport(),
  });

  await lockWriteActivateUnlock({
    objectPath: ADT_PATHS.interface(nameUpper),
    source: input.source,
    activationTarget: {
      adtObjectType: ADT_OBJECT_TYPES.interface,
      name: nameUpper,
      uri: ADT_PATHS.interface(nameUpper),
      packageName: pkgName,
    },
  });

  auditLog({ toolName: "create_interface", input, result: "success" });
  return { success: true, name: nameUpper, action: "created", package: pkgName };
}

export async function changeAbapInterface(input: z.infer<typeof ChangeInterfaceSchema>) {
  enforceWritePolicy({ toolName: "change_interface", objectName: input.name });
  const nameUpper = input.name.toUpperCase();

  await lockWriteActivateUnlock({
    objectPath: ADT_PATHS.interface(nameUpper),
    source: input.source,
    activationTarget: {
      adtObjectType: ADT_OBJECT_TYPES.interface,
      name: nameUpper,
      uri: ADT_PATHS.interface(nameUpper),
    },
  });

  auditLog({ toolName: "change_interface", input: { name: nameUpper }, result: "success" });
  return { success: true, name: nameUpper, action: "updated" };
}

export async function createCdsView(input: z.infer<typeof CreateCdsViewSchema>) {
  enforceWritePolicy({ toolName: "create_cds_view", objectName: input.name });
  const pkgName = (input.package ?? pkg()).toUpperCase();

  const r = await createSourceObject({
    objtype: "DDLS/DF",
    name: input.name,
    description: input.description,
    packageName: pkgName,
    source: input.source,
    objectUrl: objUrl.cdsView(input.name),
  });

  auditLog({ toolName: "create_cds_view", input, result: "success" });
  return { success: true, name: r.name, action: "created", package: pkgName, activation: r.activation };
}

export async function changeCdsView(input: z.infer<typeof ChangeCdsViewSchema>) {
  enforceWritePolicy({ toolName: "change_cds_view", objectName: input.name });
  const nameUpper = input.name.toUpperCase();

  await lockWriteActivateUnlock({
    objectPath: ADT_PATHS.cdsView(nameUpper),
    source: input.source,
    activationTarget: {
      adtObjectType: ADT_OBJECT_TYPES.cdsView,
      name: nameUpper,
      uri: ADT_PATHS.cdsView(nameUpper),
    },
  });

  auditLog({ toolName: "change_cds_view", input: { name: nameUpper }, result: "success" });
  return { success: true, name: nameUpper, action: "updated" };
}

export async function deleteCdsView(input: z.infer<typeof DeleteCdsViewSchema>) {
  enforceWritePolicy({ toolName: "delete_cds_view", objectName: input.name });
  const nameUpper = input.name.toUpperCase();
  const token = await getCsrfToken();

  const response = await fetch(adtUrl(ADT_PATHS.cdsView(nameUpper)), {
    method: "DELETE",
    headers: { ...getBaseHeaders(), "X-CSRF-Token": token },
  });

  if (!response.ok) {
    throw new Error(`Delete failed for ${nameUpper}: ${response.status} ${await response.text()}`);
  }

  auditLog({ toolName: "delete_cds_view", input, result: "success" });
  return { success: true, name: nameUpper, action: "deleted" };
}

export async function createCdsExtension(input: z.infer<typeof CreateCdsExtensionSchema>) {
  enforceWritePolicy({ toolName: "create_cds_extension", objectName: input.name });
  const pkgName = (input.package ?? pkg()).toUpperCase();
  const nameUpper = input.name.toUpperCase();

  const xmlBody =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<ddlx:ddlxSource xmlns:ddlx="http://www.sap.com/adt/ddic/ddlx"\n` +
    `  xmlns:adtcore="http://www.sap.com/adt/core"\n` +
    `  adtcore:description="${input.description}"\n` +
    `  adtcore:language="EN"\n` +
    `  adtcore:name="${nameUpper}"\n` +
    `  adtcore:packageName="${pkgName}"/>`;

  await createAdtObject({
    collectionPath: "/sap/bc/adt/ddlx/sources",
    xmlBody,
    packageName: pkgName,
    transportRequest: transport(),
  });

  await lockWriteActivateUnlock({
    objectPath: ADT_PATHS.cdsExtension(nameUpper),
    source: input.source,
    activationTarget: {
      adtObjectType: ADT_OBJECT_TYPES.cdsExtension,
      name: nameUpper,
      uri: ADT_PATHS.cdsExtension(nameUpper),
      packageName: pkgName,
    },
  });

  auditLog({ toolName: "create_cds_extension", input, result: "success" });
  return { success: true, name: nameUpper, action: "created", package: pkgName };
}

export async function changeAbapStructure(input: z.infer<typeof ChangeStructureSchema>) {
  enforceWritePolicy({ toolName: "change_structure", objectName: input.name });
  const nameUpper = input.name.toUpperCase();
  const lockHandle = await lockObject(ADT_PATHS.structure(nameUpper));

  try {
    const token = await getCsrfToken();
    const response = await fetch(adtUrl(`${ADT_PATHS.structure(nameUpper)}/source/main`), {
      method: "PUT",
      headers: {
        ...getBaseHeaders(),
        "X-CSRF-Token": token,
        "If-Match": lockHandle,
        "Content-Type": "text/plain; charset=utf-8",
      },
      body: input.source,
    });
    if (!response.ok) {
      throw new Error(`Structure write failed: ${response.status} ${await response.text()}`);
    }
  } finally {
    await unlockObject(ADT_PATHS.structure(nameUpper), lockHandle);
  }

  auditLog({ toolName: "change_structure", input: { name: nameUpper }, result: "success" });
  return { success: true, name: nameUpper, action: "updated" };
}

export async function createDomain(input: z.infer<typeof CreateDomainSchema>) {
  enforceWritePolicy({ toolName: "create_domain", objectName: input.name });
  const pkgName = (input.package ?? pkg()).toUpperCase();
  const nameUpper = input.name.toUpperCase();

  const xmlBody =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<domain:domainDefinition xmlns:domain="http://www.sap.com/adt/ddic/domains"\n` +
    `  xmlns:adtcore="http://www.sap.com/adt/core"\n` +
    `  adtcore:description="${input.description}"\n` +
    `  adtcore:language="EN"\n` +
    `  adtcore:name="${nameUpper}"\n` +
    `  adtcore:packageName="${pkgName}"\n` +
    `  domain:dataType="${input.data_type}"\n` +
    `  domain:length="${input.length}"` +
    (input.decimals !== undefined ? `\n  domain:decimals="${input.decimals}"` : "") +
    `/>`;

  await createAdtObject({
    collectionPath: "/sap/bc/adt/ddic/domains",
    xmlBody,
    packageName: pkgName,
    transportRequest: transport(),
  });

  auditLog({ toolName: "create_domain", input, result: "success" });
  return { success: true, name: nameUpper, action: "created", package: pkgName };
}

export async function createDataElement(input: z.infer<typeof CreateDataElementSchema>) {
  enforceWritePolicy({ toolName: "create_data_element", objectName: input.name });
  const pkgName = (input.package ?? pkg()).toUpperCase();
  const nameUpper = input.name.toUpperCase();

  const domainPart = input.domain
    ? `  dtel:domain="${input.domain.toUpperCase()}"\n`
    : input.data_type
    ? `  dtel:dataType="${input.data_type}"\n` +
      (input.length ? `  dtel:length="${input.length}"\n` : "")
    : "";

  const xmlBody =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<dtel:dataElement xmlns:dtel="http://www.sap.com/adt/ddic/dataelements"\n` +
    `  xmlns:adtcore="http://www.sap.com/adt/core"\n` +
    `  adtcore:description="${input.description}"\n` +
    `  adtcore:language="EN"\n` +
    `  adtcore:name="${nameUpper}"\n` +
    `  adtcore:packageName="${pkgName}"\n` +
    domainPart +
    `/>`;

  await createAdtObject({
    collectionPath: "/sap/bc/adt/ddic/dataelements",
    xmlBody,
    packageName: pkgName,
    transportRequest: transport(),
  });

  auditLog({ toolName: "create_data_element", input, result: "success" });
  return { success: true, name: nameUpper, action: "created", package: pkgName };
}

// ─── Create Table ─────────────────────────────────────────────────────────────

export const CreateTableSchema = z.object({
  name: z.string().describe("Table name (e.g. ZEQUIPMENT_NOTIF)"),
  description: z.string().describe("Short description"),
  delivery_class: z
    .enum(["A", "C", "L", "G", "E", "S", "W"])
    .default("A")
    .describe("Delivery class — A=Application data, C=Customizing, L=System"),
  fields: z
    .array(
      z.object({
        name: z.string().describe("Field name"),
        key: z.boolean().optional().default(false).describe("Is this a key field?"),
        data_element: z.string().optional().describe("Data element name (preferred)"),
        data_type: z.string().optional().describe("Built-in type (e.g. CHAR, NUMC, DEC) when no data element"),
        length: z.number().int().positive().optional().describe("Length when using built-in type"),
        decimals: z.number().int().nonnegative().optional().describe("Decimals for DEC/QUAN/CURR"),
        description: z.string().optional().describe("Field label"),
      })
    )
    .describe("Table fields in order — always include MANDT as first key field for client-dependent tables"),
  package: z.string().optional().describe("Package (default: $TMP)"),
});

/** Map a field spec to a modern DDL `define table` type (abap.<type> or a data element). */
function ddlFieldType(f: {
  data_element?: string | undefined;
  data_type?: string | undefined;
  length?: number | undefined;
  decimals?: number | undefined;
}): string {
  if (f.data_element) return f.data_element.toLowerCase();
  const t = (f.data_type ?? "CHAR").toLowerCase();
  const noLength = ["dats", "tims", "clnt", "int1", "int2", "int4", "int8", "lang", "cuky", "unit"];
  if (noLength.includes(t)) return `abap.${t}`;
  if (["dec", "quan", "curr"].includes(t)) return `abap.${t}(${f.length ?? 0},${f.decimals ?? 0})`;
  return `abap.${t}(${f.length ?? 1})`;
}

export async function createTable(input: z.infer<typeof CreateTableSchema>) {
  enforceWritePolicy({ toolName: "create_table", objectName: input.name });
  const pkgName = (input.package ?? pkg()).toUpperCase();
  const nameLower = input.name.toLowerCase();

  const fieldLines = input.fields
    .map((f) => {
      const key = f.key ? "key " : "";
      const notNull = f.key ? " not null" : "";
      return `  ${key}${f.name.toLowerCase()} : ${ddlFieldType(f)}${notNull};`;
    })
    .join("\n");

  const ddl =
    `@EndUserText.label : '${input.description}'\n` +
    `@AbapCatalog.enhancementCategory : #NOT_EXTENSIBLE\n` +
    `@AbapCatalog.tableCategory : #TRANSPARENT\n` +
    `@AbapCatalog.deliveryClass : #${input.delivery_class}\n` +
    `@AbapCatalog.dataMaintenance : #ALLOWED\n` +
    `define table ${nameLower} {\n` +
    fieldLines +
    `\n}`;

  const r = await createSourceObject({
    objtype: "TABL/DT",
    name: input.name,
    description: input.description,
    packageName: pkgName,
    source: ddl,
    objectUrl: objUrl.table(input.name),
  });

  auditLog({ toolName: "create_table", input, result: "success" });
  return {
    success: true,
    name: r.name,
    action: "created",
    package: pkgName,
    activation: r.activation,
    field_count: input.fields.length,
    key_fields: input.fields.filter((f) => f.key).map((f) => f.name.toUpperCase()),
  };
}
