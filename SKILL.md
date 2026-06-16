---
name: sap-abap-rap-mcp
description: >
  Build and manage ABAP development objects directly from Claude — read and write
  programs, classes, interfaces, CDS views, RAP business objects, OData service
  definitions, and service bindings via the SAP ADT REST API. Use this when
  developing ABAP applications, creating RAP services, reviewing or refactoring
  ABAP code, or building end-to-end OData services without opening SAP GUI.
  Requires SAP NetWeaver 7.50+ with ADT services activated.
license: MIT
compatibility: Node.js >= 18.0.0, SAP NetWeaver 7.50+ with ADT REST API enabled
metadata:
  author: Nidhideep Bhandari
  repository: https://github.com/Nidhideep/sap-abap-rap-mcp
  category: enterprise
  tags: sap, abap, rap, adt, cds, odata, development
---

# SAP ABAP RAP MCP Server

45-tool MCP server for governed SAP ABAP development via the ADT REST API.
Read and write ABAP source code, inspect the data dictionary, build complete
RAP (RESTful Application Programming Model) artifacts, and publish OData services
— all from a single Claude conversation. No SAP GUI required.

> Build a complete OData service — table → CDS views → service definition →
> service binding → published endpoint — in a single conversation.

## When to use this skill

Use this skill when:
- Reading or writing ABAP programs, classes, interfaces, or function modules
- Creating or inspecting CDS views (DDLS)
- Building RAP business objects (BDEF) and service definitions
- Publishing or unpublishing OData service bindings
- Reviewing ABAP code without opening SE38 or SE24
- Running ABAP SQL queries against SAP tables (SE16N equivalent)
- Debugging via ST22 dump analysis

## Tools (45 total)

### Read tools
`get_abap_program`, `get_class`, `get_interface`, `get_include`,
`get_function_group`, `get_function_module`, `get_cds_view`, `get_cds_extension`,
`get_table`, `get_table_fields`, `get_structure`, `get_structure_fields`,
`get_data_element`, `get_domain`, `get_behavior_definition`,
`get_service_definition`, `get_binding_details`, `preview_cds_view`,
`preview_table_data`, `execute_sql`, `execute_program`, `fetch_st22_dumps`,
`get_csrf_token`

### Write tools
`create_abap_program`, `change_abap_program`, `create_abap_class`, `change_abap_class`,
`create_interface`, `change_interface`, `create_cds_view`, `change_cds_view`,
`create_cds_extension`, `create_table`, `create_structure`, `change_structure`,
`create_data_element`, `create_domain`, `create_behavior_definition`,
`save_behavior_definition`, `delete_behavior_definition`, `delete_cds_view`,
`create_service_definition`, `save_service_definition`, `create_service_binding`,
`publish_service_binding`, `unpublish_service_binding`

## Setup

```bash
git clone https://github.com/Nidhideep/sap-abap-rap-mcp
cd sap-abap-rap-mcp
npm install && npm run build
cp .env.example .env   # fill in SAP_BASE_URL, SAP_USERNAME, SAP_PASSWORD
```

Register with Claude Code:
```bash
claude mcp add --scope user abap-adt node "$(pwd)/dist/src/index.js"
```

## Required environment variables

| Variable | Description |
|----------|-------------|
| `SAP_BASE_URL` | SAP system URL (e.g. `https://host:44301`) |
| `SAP_CLIENT` | Client number (e.g. `100`) |
| `SAP_USERNAME` | SAP username with developer authorizations |
| `SAP_PASSWORD` | SAP password |
| `DEFAULT_PACKAGE` | Default package for new objects (`$TMP` for local dev) |

Set `DRY_RUN=true` to block all write operations for safe exploration.

## Example prompts

- "Show me the source code of program ZTEST_DEMO"
- "Create a CDS view I_SalesOrder on table VBAK with key VBELN"
- "Build a RAP business object for sales orders with full CRUD"
- "Publish the OData service binding ZSB_SALESORDER_O4"
- "Show me recent ST22 ABAP dumps"
- "Run SQL: SELECT TOP 10 * FROM VBAK WHERE ERDAT = '20240101'"
