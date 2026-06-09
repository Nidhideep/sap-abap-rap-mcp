import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

// Source code & DDIC read tools
import {
  GetProgramSchema, getAbapProgram,
  GetClassSchema, getAbapClass,
  GetFunctionModuleSchema, getFunctionModule,
  GetFunctionGroupSchema, getFunctionGroup,
  GetIncludeSchema, getAbapInclude,
  GetInterfaceSchema, getAbapInterface,
  GetCdsViewSchema, getCdsView,
  GetCdsExtensionSchema, getCdsExtension,
  GetStructureSchema, getDdicStructure,
  GetStructureFieldsSchema, getDdicStructureFields,
  GetTableSchema, getDdicTable,
  GetTableFieldsSchema, getDdicTableFields,
  GetDataElementSchema, getDataElement,
  GetDomainSchema, getDomain,
  PreviewCdsViewSchema, previewCdsView,
  PreviewTableDataSchema, previewTableData,
} from "../tools/source-code.tools.js";

// Write tools
import {
  CreateProgramSchema, createAbapProgram,
  ChangeProgramSchema, changeAbapProgram,
  CreateClassSchema, createAbapClass,
  ChangeClassSchema, changeAbapClass,
  CreateInterfaceSchema, createAbapInterface,
  ChangeInterfaceSchema, changeAbapInterface,
  CreateCdsViewSchema, createCdsView,
  ChangeCdsViewSchema, changeCdsView,
  DeleteCdsViewSchema, deleteCdsView,
  CreateCdsExtensionSchema, createCdsExtension,
  ChangeStructureSchema, changeAbapStructure,
  CreateDomainSchema, createDomain,
  CreateDataElementSchema, createDataElement,
  CreateTableSchema, createTable,
} from "../tools/write.tools.js";

// Service Binding tools
import {
  GetBindingDetailsSchema, getBindingDetails,
  CreateServiceBindingSchema, createServiceBinding,
  PublishServiceBindingSchema, publishServiceBinding,
  UnpublishServiceBindingSchema, unpublishServiceBinding,
} from "../tools/service-binding.tools.js";

// Execute tools
import {
  ExecuteProgramSchema, executeProgram,
  ExecuteSqlSchema, executeSql,
  FetchSt22DumpsSchema, fetchSt22Dumps,
  getCsrfTokenTool,
} from "../tools/execute.tools.js";

// RAP tools
import {
  GetBehaviorDefinitionSchema, getBehaviorDefinition,
  CreateBehaviorDefinitionSchema, createBehaviorDefinition,
  SaveBehaviorDefinitionSchema, saveBehaviorDefinition,
  DeleteBehaviorDefinitionSchema, deleteBehaviorDefinition,
  GetServiceDefinitionSchema, getServiceDefinition,
  CreateServiceDefinitionSchema, createServiceDefinition,
  SaveServiceDefinitionSchema, saveServiceDefinition,
} from "../tools/rap.tools.js";

export function createServer(): McpServer {
  const server = new McpServer({
    name: "abap-adt-mcp-server",
    version: "0.1.0",
  });

  registerSourceCodeTools(server);
  registerWriteTools(server);
  registerExecuteTools(server);
  registerRapTools(server);
  registerServiceBindingTools(server);

  return server;
}

// ─── Source Code & DDIC ──────────────────────────────────────────────────────

function registerSourceCodeTools(server: McpServer): void {
  server.tool(
    "get_abap_program",
    "Fetch ABAP program/report source code. Safe, no side effects.",
    GetProgramSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await getAbapProgram(input), null, 2) }] })
  );

  server.tool(
    "get_class",
    "Fetch ABAP global class source code. Safe, no side effects.",
    GetClassSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await getAbapClass(input), null, 2) }] })
  );

  server.tool(
    "get_function_module",
    "Fetch ABAP function module source code by function group and module name.",
    GetFunctionModuleSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await getFunctionModule(input), null, 2) }] })
  );

  server.tool(
    "get_function_group",
    "Fetch ABAP function group metadata and source.",
    GetFunctionGroupSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await getFunctionGroup(input), null, 2) }] })
  );

  server.tool(
    "get_include",
    "Fetch ABAP include program source code.",
    GetIncludeSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await getAbapInclude(input), null, 2) }] })
  );

  server.tool(
    "get_interface",
    "Fetch ABAP interface source code.",
    GetInterfaceSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await getAbapInterface(input), null, 2) }] })
  );

  server.tool(
    "get_cds_view",
    "Fetch CDS view DDL source code.",
    GetCdsViewSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await getCdsView(input), null, 2) }] })
  );

  server.tool(
    "get_cds_extension",
    "Get CDS view extension (DDLX) source code.",
    GetCdsExtensionSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await getCdsExtension(input), null, 2) }] })
  );

  server.tool(
    "get_structure",
    "Fetch DDIC structure definition.",
    GetStructureSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await getDdicStructure(input), null, 2) }] })
  );

  server.tool(
    "get_structure_fields",
    "Get DDIC structure component definitions with data types, lengths, and descriptions.",
    GetStructureFieldsSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await getDdicStructureFields(input), null, 2) }] })
  );

  server.tool(
    "get_table",
    "Fetch ABAP database table definition.",
    GetTableSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await getDdicTable(input), null, 2) }] })
  );

  server.tool(
    "get_table_fields",
    "Get table field definitions with data types, lengths, and descriptions.",
    GetTableFieldsSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await getDdicTableFields(input), null, 2) }] })
  );

  server.tool(
    "get_data_element",
    "Fetch DDIC data element definition.",
    GetDataElementSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await getDataElement(input), null, 2) }] })
  );

  server.tool(
    "get_domain",
    "Fetch DDIC domain definition.",
    GetDomainSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await getDomain(input), null, 2) }] })
  );

  server.tool(
    "preview_cds_view",
    "Preview data from a CDS view — executes SELECT via SQL console. Use before building reports.",
    PreviewCdsViewSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await previewCdsView(input), null, 2) }] })
  );

  server.tool(
    "preview_table_data",
    "Preview contents of a DDIC table or view.",
    PreviewTableDataSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await previewTableData(input), null, 2) }] })
  );
}

// ─── Create, Change & Delete ─────────────────────────────────────────────────

function registerWriteTools(server: McpServer): void {
  server.tool(
    "create_abap_program",
    "Create a new ABAP executable program, write source, and activate it. Reads back to verify.",
    CreateProgramSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await createAbapProgram(input), null, 2) }] })
  );

  server.tool(
    "change_abap_program",
    "Modify an existing ABAP program (lock, write source, activate, unlock). Reads back to verify.",
    ChangeProgramSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await changeAbapProgram(input), null, 2) }] })
  );

  server.tool(
    "create_abap_class",
    "Create a new ABAP global class, write source, and activate it.",
    CreateClassSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await createAbapClass(input), null, 2) }] })
  );

  server.tool(
    "change_abap_class",
    "Modify an existing ABAP class (lock, write source, activate, unlock).",
    ChangeClassSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await changeAbapClass(input), null, 2) }] })
  );

  server.tool(
    "create_interface",
    "Create a new ABAP interface, write source, and activate it.",
    CreateInterfaceSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await createAbapInterface(input), null, 2) }] })
  );

  server.tool(
    "change_interface",
    "Modify an existing ABAP interface (lock, write source, activate, unlock).",
    ChangeInterfaceSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await changeAbapInterface(input), null, 2) }] })
  );

  server.tool(
    "create_cds_view",
    "Create a new CDS view (DDL source), write source, and activate it.",
    CreateCdsViewSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await createCdsView(input), null, 2) }] })
  );

  server.tool(
    "change_cds_view",
    "Modify an existing CDS view (lock, write DDL source, activate, unlock).",
    ChangeCdsViewSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await changeCdsView(input), null, 2) }] })
  );

  server.tool(
    "delete_cds_view",
    "Delete a CDS view (DDL source) from the SAP system. Irreversible — confirm before calling.",
    DeleteCdsViewSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await deleteCdsView(input), null, 2) }] })
  );

  server.tool(
    "create_cds_extension",
    "Create a new CDS view extension (DDLX), write source, and activate it.",
    CreateCdsExtensionSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await createCdsExtension(input), null, 2) }] })
  );

  server.tool(
    "change_structure",
    "Modify an existing ABAP DDIC structure (lock, write source, unlock).",
    ChangeStructureSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await changeAbapStructure(input), null, 2) }] })
  );

  server.tool(
    "create_domain",
    "Create a new ABAP DDIC domain with data type, length, and optional decimals.",
    CreateDomainSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await createDomain(input), null, 2) }] })
  );

  server.tool(
    "create_data_element",
    "Create a new ABAP DDIC data element, referencing a domain or supplying type/length directly.",
    CreateDataElementSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await createDataElement(input), null, 2) }] })
  );

  server.tool(
    "create_table",
    "Create a new DDIC transparent table with field definitions. Always include MANDT as first key field for client-dependent tables.",
    CreateTableSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await createTable(input), null, 2) }] })
  );
}

// ─── Execute ─────────────────────────────────────────────────────────────────

function registerExecuteTools(server: McpServer): void {
  server.tool(
    "execute_program",
    "Execute an ABAP program and return its WRITE output.",
    ExecuteProgramSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await executeProgram(input), null, 2) }] })
  );

  server.tool(
    "execute_sql",
    "Execute an ABAP Open SQL query and return results as a table. SELECT statements only.",
    ExecuteSqlSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await executeSql(input), null, 2) }] })
  );

  server.tool(
    "fetch_st22_dumps",
    "Fetch ABAP short dumps (ST22) for a given date, optionally filtered by user.",
    FetchSt22DumpsSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await fetchSt22Dumps(input), null, 2) }] })
  );

  server.tool(
    "get_csrf_token",
    "Fetch and cache a CSRF token from the SAP system. Use when debugging authentication issues.",
    {},
    async () => ({ content: [{ type: "text", text: JSON.stringify(await getCsrfTokenTool(), null, 2) }] })
  );
}

// ─── RAP ─────────────────────────────────────────────────────────────────────

function registerRapTools(server: McpServer): void {
  server.tool(
    "get_behavior_definition",
    "Get RAP Behavior Definition (BDEF) source code.",
    GetBehaviorDefinitionSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await getBehaviorDefinition(input), null, 2) }] })
  );

  server.tool(
    "create_behavior_definition",
    "Create a new RAP Behavior Definition (BDEF), write source, and activate it.",
    CreateBehaviorDefinitionSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await createBehaviorDefinition(input), null, 2) }] })
  );

  server.tool(
    "save_behavior_definition",
    "Save RAP Behavior Definition source (lock, write, activate, unlock). Reads back to verify.",
    SaveBehaviorDefinitionSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await saveBehaviorDefinition(input), null, 2) }] })
  );

  server.tool(
    "delete_behavior_definition",
    "Delete a RAP Behavior Definition (BDEF). Irreversible — confirm before calling.",
    DeleteBehaviorDefinitionSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await deleteBehaviorDefinition(input), null, 2) }] })
  );

  server.tool(
    "get_service_definition",
    "Get RAP Service Definition (SRVD) source code.",
    GetServiceDefinitionSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await getServiceDefinition(input), null, 2) }] })
  );

  server.tool(
    "create_service_definition",
    "Create a new RAP Service Definition (SRVD), write source, and activate it.",
    CreateServiceDefinitionSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await createServiceDefinition(input), null, 2) }] })
  );

  server.tool(
    "save_service_definition",
    "Save RAP Service Definition source (lock, write, activate, unlock). Reads back to verify.",
    SaveServiceDefinitionSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await saveServiceDefinition(input), null, 2) }] })
  );
}

// ─── Service Binding ──────────────────────────────────────────────────────────

function registerServiceBindingTools(server: McpServer): void {
  server.tool(
    "get_binding_details",
    "Get OData service binding details — endpoint URL, publish state, binding type.",
    GetBindingDetailsSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await getBindingDetails(input), null, 2) }] })
  );

  server.tool(
    "create_service_binding",
    "Create a new OData service binding (SRVB) linking a Service Definition to an OData endpoint.",
    CreateServiceBindingSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await createServiceBinding(input), null, 2) }] })
  );

  server.tool(
    "publish_service_binding",
    "Publish an OData service binding — activates the OData endpoint URL. Reads back to confirm.",
    PublishServiceBindingSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await publishServiceBinding(input), null, 2) }] })
  );

  server.tool(
    "unpublish_service_binding",
    "Unpublish an OData service binding — deactivates the OData endpoint.",
    UnpublishServiceBindingSchema.shape,
    async (input) => ({ content: [{ type: "text", text: JSON.stringify(await unpublishServiceBinding(input), null, 2) }] })
  );
}
