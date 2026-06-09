/**
 * Source Code & DDIC — read-only tools.
 * Safe to call any time; no side effects.
 */

import { z } from "zod";
import {
  ADT_PATHS,
  readSource,
  readXml,
} from "../lib/adt-client.js";
import { adtUrl, getBaseHeaders } from "../config/auth.js";

// ─── Schemas ─────────────────────────────────────────────────────────────────

export const GetProgramSchema = z.object({
  name: z.string().describe("ABAP program/report name (e.g. ZMY_REPORT)"),
});

export const GetClassSchema = z.object({
  name: z.string().describe("ABAP global class name (e.g. ZCL_MY_CLASS)"),
});

export const GetFunctionModuleSchema = z.object({
  function_group: z.string().describe("Function group name (e.g. ZFGR_MY_GROUP)"),
  function_name: z.string().describe("Function module name (e.g. Z_MY_FUNCTION)"),
});

export const GetFunctionGroupSchema = z.object({
  name: z.string().describe("Function group name"),
});

export const GetIncludeSchema = z.object({
  name: z.string().describe("ABAP include program name (e.g. ZMY_TOP)"),
});

export const GetInterfaceSchema = z.object({
  name: z.string().describe("ABAP interface name (e.g. ZIF_MY_INTERFACE)"),
});

export const GetCdsViewSchema = z.object({
  name: z.string().describe("CDS view name (e.g. ZI_MY_ENTITY)"),
});

export const GetCdsExtensionSchema = z.object({
  name: z.string().describe("CDS view extension (DDLX) name"),
});

export const GetStructureSchema = z.object({
  name: z.string().describe("DDIC structure name"),
});

export const GetStructureFieldsSchema = z.object({
  name: z.string().describe("DDIC structure name — returns field list with types and lengths"),
});

export const GetTableSchema = z.object({
  name: z.string().describe("ABAP database table name (e.g. MARA)"),
});

export const GetTableFieldsSchema = z.object({
  name: z.string().describe("ABAP database table name — returns field list with types and lengths"),
});

export const GetDataElementSchema = z.object({
  name: z.string().describe("DDIC data element name (e.g. MATNR)"),
});

export const GetDomainSchema = z.object({
  name: z.string().describe("DDIC domain name (e.g. MATNR)"),
});

export const PreviewCdsViewSchema = z.object({
  cds_view_name: z.string().describe("CDS view name to preview data from"),
  row_count: z.number().int().positive().optional().default(20).describe("Max rows to return (default 20)"),
});

export const PreviewTableDataSchema = z.object({
  table_name: z.string().describe("DDIC table or view name"),
  row_count: z.number().int().positive().optional().default(20).describe("Max rows to return (default 20)"),
});

// ─── Handlers ────────────────────────────────────────────────────────────────

export async function getAbapProgram(input: z.infer<typeof GetProgramSchema>) {
  const source = await readSource(ADT_PATHS.program(input.name));
  return { name: input.name.toUpperCase(), type: "ABAP Program", source };
}

export async function getAbapClass(input: z.infer<typeof GetClassSchema>) {
  const source = await readSource(ADT_PATHS.class(input.name));
  return { name: input.name.toUpperCase(), type: "ABAP Class", source };
}

export async function getFunctionModule(input: z.infer<typeof GetFunctionModuleSchema>) {
  const source = await readSource(ADT_PATHS.functionModule(input.function_group, input.function_name));
  return {
    function_group: input.function_group.toUpperCase(),
    function_name: input.function_name.toUpperCase(),
    type: "Function Module",
    source,
  };
}

export async function getFunctionGroup(input: z.infer<typeof GetFunctionGroupSchema>) {
  const xml = await readXml(ADT_PATHS.functionGroup(input.name));
  return { name: input.name.toUpperCase(), type: "Function Group", definition: xml };
}

export async function getAbapInclude(input: z.infer<typeof GetIncludeSchema>) {
  const source = await readSource(ADT_PATHS.include(input.name));
  return { name: input.name.toUpperCase(), type: "ABAP Include", source };
}

export async function getAbapInterface(input: z.infer<typeof GetInterfaceSchema>) {
  const source = await readSource(ADT_PATHS.interface(input.name));
  return { name: input.name.toUpperCase(), type: "ABAP Interface", source };
}

export async function getCdsView(input: z.infer<typeof GetCdsViewSchema>) {
  const source = await readSource(ADT_PATHS.cdsView(input.name));
  return { name: input.name.toUpperCase(), type: "CDS View (DDL)", source };
}

export async function getCdsExtension(input: z.infer<typeof GetCdsExtensionSchema>) {
  const source = await readSource(ADT_PATHS.cdsExtension(input.name));
  return { name: input.name.toUpperCase(), type: "CDS Extension (DDLX)", source };
}

export async function getDdicStructure(input: z.infer<typeof GetStructureSchema>) {
  const xml = await readXml(ADT_PATHS.structure(input.name));
  return { name: input.name.toUpperCase(), type: "DDIC Structure", definition: xml };
}

export async function getDdicStructureFields(input: z.infer<typeof GetStructureFieldsSchema>) {
  const xml = await readXml(`${ADT_PATHS.structure(input.name)}/fields`);
  return { name: input.name.toUpperCase(), type: "DDIC Structure Fields", fields: xml };
}

export async function getDdicTable(input: z.infer<typeof GetTableSchema>) {
  const xml = await readXml(ADT_PATHS.table(input.name));
  return { name: input.name.toUpperCase(), type: "DDIC Table", definition: xml };
}

export async function getDdicTableFields(input: z.infer<typeof GetTableFieldsSchema>) {
  const xml = await readXml(`${ADT_PATHS.table(input.name)}/fields`);
  return { name: input.name.toUpperCase(), type: "DDIC Table Fields", fields: xml };
}

export async function getDataElement(input: z.infer<typeof GetDataElementSchema>) {
  const xml = await readXml(ADT_PATHS.dataElement(input.name));
  return { name: input.name.toUpperCase(), type: "Data Element", definition: xml };
}

export async function getDomain(input: z.infer<typeof GetDomainSchema>) {
  const xml = await readXml(ADT_PATHS.domain(input.name));
  return { name: input.name.toUpperCase(), type: "Domain", definition: xml };
}

export async function previewCdsView(input: z.infer<typeof PreviewCdsViewSchema>) {
  const query = `SELECT * FROM ${input.cds_view_name.toUpperCase()} UP TO ${input.row_count} ROWS`;
  const response = await fetch(
    adtUrl(`/sap/bc/adt/datapreview/sqlconsole?rowNumber=${input.row_count}&dataPreviewId=1`),
    {
      method: "POST",
      headers: { ...getBaseHeaders(), "Content-Type": "text/plain", Accept: "application/xml" },
      body: query,
    }
  );
  if (!response.ok) {
    throw new Error(`Preview failed for ${input.cds_view_name}: ${response.status} ${await response.text()}`);
  }
  const result = await response.text();
  return { view_name: input.cds_view_name.toUpperCase(), row_count: input.row_count, data: result };
}

export async function previewTableData(input: z.infer<typeof PreviewTableDataSchema>) {
  const query = `SELECT * FROM ${input.table_name.toUpperCase()} UP TO ${input.row_count} ROWS`;
  const response = await fetch(
    adtUrl(`/sap/bc/adt/datapreview/sqlconsole?rowNumber=${input.row_count}&dataPreviewId=1`),
    {
      method: "POST",
      headers: { ...getBaseHeaders(), "Content-Type": "text/plain", Accept: "application/xml" },
      body: query,
    }
  );
  if (!response.ok) {
    throw new Error(`Preview failed for ${input.table_name}: ${response.status} ${await response.text()}`);
  }
  const result = await response.text();
  return { table_name: input.table_name.toUpperCase(), row_count: input.row_count, data: result };
}
