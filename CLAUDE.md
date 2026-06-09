# Claude Behavior Contract — ABAP ADT MCP Server

## Governing Standard

Before making any change to this server, read:
`../personal-enterprise-brain/ontology/mcp/sap-mcp-standard.md`

## What This Server Does

MCP server for SAP ABAP Development Tools (ADT) REST API.
Enables Claude Code to read, create, and modify ABAP source code, DDIC objects, CDS views,
and RAP artifacts — across a single SAP system instance via HTTP/ADT.

## Tool Inventory (30 tools)

### Source Code & DDIC (Read — no side effects)
| Tool | Object type |
|------|-------------|
| get_abap_program | ABAP Program/Report |
| get_class | ABAP Global Class |
| get_function_module | Function Module |
| get_function_group | Function Group |
| get_include | ABAP Include |
| get_interface | ABAP Interface |
| get_cds_view | CDS View (DDL) |
| get_cds_extension | CDS Extension (DDLX) |
| get_structure | DDIC Structure |
| get_structure_fields | DDIC Structure fields |
| get_table | DDIC Table |
| get_table_fields | DDIC Table fields |
| get_data_element | Data Element |
| get_domain | Domain |
| preview_cds_view | SQL preview of CDS view |
| preview_table_data | SQL preview of table |

### Create, Change & Delete (Write — CSRF + lock/unlock/activate)
| Tool | Action |
|------|--------|
| create_abap_program | Create + write + activate |
| change_abap_program | Lock + write + activate + unlock |
| create_abap_class | Create + write + activate |
| change_abap_class | Lock + write + activate + unlock |
| create_interface | Create + write + activate |
| change_interface | Lock + write + activate + unlock |
| create_cds_view | Create + write + activate |
| change_cds_view | Lock + write + activate + unlock |
| delete_cds_view | Hard delete |
| create_cds_extension | Create + write + activate |
| change_structure | Lock + write + unlock |
| create_domain | Create domain definition |
| create_data_element | Create data element |

### Execute
| Tool | Description |
|------|-------------|
| execute_program | Run program, return WRITE output |
| execute_sql | Run ABAP Open SQL via SQL console |
| fetch_st22_dumps | Get ST22 short dumps by date |
| get_csrf_token | Fetch CSRF token for debugging |

### RAP (Business Object Layer)
| Tool | Object |
|------|--------|
| get_behavior_definition | Read BDEF |
| create_behavior_definition | Create + activate BDEF |
| save_behavior_definition | Lock + write + activate + unlock BDEF |
| delete_behavior_definition | Hard delete BDEF |
| get_service_definition | Read SRVD |
| create_service_definition | Create + activate SRVD |
| save_service_definition | Lock + write + activate + unlock SRVD |

## ADT Write Flow (invariant — never skip steps)

1. Fetch CSRF token (`GET /sap/bc/adt/discovery`)
2. Lock object (`POST <object-path>?lockMode=MODIFY` → lockHandle)
3. Write source (`PUT <object-path>/source/main`, `If-Match: lockHandle`)
4. Activate (`POST /sap/bc/adt/activation/activate`)
5. Unlock (`DELETE <object-path>/lock?lockHandle=<handle>`)
6. Read back to verify

## What Claude Must NOT Do

- Skip activation after writing source (inactive objects won't run)
- Ignore policy violations from `config/policy.ts`
- Call write tools without checking existing state first
- Expose ADT URLs or HTTP details in user responses
- Commit `.env` or any file containing credentials

## Config Hierarchy

| Layer | File |
|-------|------|
| Enterprise | `~/.claude/CLAUDE.md` |
| Project | This file |
| Local | `.env` (never committed) |

## Adding New Tools

1. Add schema + handler to the relevant `tools/*.tools.ts` file
2. Import and register in `src/server.ts`
3. Update the tool inventory table above
4. Run `npm run build` to verify
