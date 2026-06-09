// Live rehearsal: drives the user's ABAP ADT MCP server over stdio,
// running the full Equipment Maintenance RAP chain step by step.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const SERVER_DIR = "/Users/deep/abap-adt-mcp-server";

const transport = new StdioClientTransport({
  command: "node",
  args: ["dist/src/index.js"],
  cwd: SERVER_DIR,
});
const client = new Client({ name: "rap-rehearsal", version: "1.0.0" }, { capabilities: {} });

const results = [];
async function step(label, name, args) {
  process.stdout.write(`\n▶ ${label}\n  tool: ${name}\n`);
  try {
    const res = await client.callTool({ name, arguments: args });
    const text = (res.content || []).map((c) => c.text || "").join("\n");
    if (res.isError) {
      console.log(`  ❌ FAIL\n  ${text.slice(0, 800)}`);
      results.push({ label, ok: false, text });
    } else {
      console.log(`  ✅ PASS\n  ${text.slice(0, 600)}`);
      results.push({ label, ok: true, text });
    }
  } catch (e) {
    console.log(`  ❌ EXCEPTION\n  ${String(e).slice(0, 800)}`);
    results.push({ label, ok: false, text: String(e) });
  }
}

await client.connect(transport);
console.log("Connected to abap-adt MCP server.");

// 1. Table
await step("1/7  Create table ZTEQMAINT", "create_table", {
  name: "ZTEQMAINT",
  description: "Equipment Maintenance Records",
  delivery_class: "A",
  fields: [
    { name: "MANDT", key: true, data_type: "CLNT", length: 3, description: "Client" },
    { name: "MAINT_ID", key: true, data_type: "CHAR", length: 10, description: "Maintenance ID" },
    { name: "EQUIPMENT_ID", data_type: "CHAR", length: 18, description: "Equipment ID" },
    { name: "MAINT_DATE", data_type: "DATS", length: 8, description: "Maintenance Date" },
    { name: "TECHNICIAN", data_type: "CHAR", length: 12, description: "Technician" },
    { name: "STATUS", data_type: "CHAR", length: 10, description: "Status" },
    { name: "NOTES", data_type: "CHAR", length: 250, description: "Notes" },
  ],
});

// 2. Interface CDS view
await step("2/7  Create interface view ZI_EQMAINT", "create_cds_view", {
  name: "ZI_EQMAINT",
  description: "Equipment Maintenance - Interface",
  source: `@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'Equipment Maintenance - Interface'
define view entity ZI_EQMAINT
  as select from zteqmaint
{
  key maint_id     as MaintId,
      equipment_id as EquipmentId,
      maint_date   as MaintDate,
      technician   as Technician,
      status       as Status,
      notes        as Notes
}`,
});

// 3. Projection CDS view
await step("3/7  Create projection view ZC_EQMAINT", "create_cds_view", {
  name: "ZC_EQMAINT",
  description: "Equipment Maintenance",
  source: `@AccessControl.authorizationCheck: #NOT_REQUIRED
@EndUserText.label: 'Equipment Maintenance'
@Metadata.allowExtensions: true
define view entity ZC_EQMAINT
  as projection on ZI_EQMAINT
{
  key MaintId,
      EquipmentId,
      MaintDate,
      Technician,
      Status,
      Notes
}`,
});

// 4. Behavior definition (managed) — known RAP risk: needs impl class
await step("4/7  Create behavior definition ZI_EQMAINT", "create_behavior_definition", {
  name: "ZI_EQMAINT",
  description: "Equipment Maintenance Behavior",
  source: `managed implementation in class zbp_i_eqmaint unique;
strict ( 2 );

define behavior for ZI_EQMAINT alias EquipMaint
persistent table zteqmaint
lock master
authorization master ( instance )
{
  create;
  update;
  delete;
  mapping for zteqmaint corresponding;
}`,
});

// 5. Service definition
await step("5/7  Create service definition ZSD_EQMAINT", "create_service_definition", {
  name: "ZSD_EQMAINT",
  description: "Equipment Maintenance Service",
  source: `@EndUserText.label: 'Equipment Maintenance Service'
define service ZSD_EQMAINT {
  expose ZC_EQMAINT as EquipMaint;
}`,
});

// 6. Service binding
await step("6/7  Create service binding ZUI_EQMAINT_O4", "create_service_binding", {
  name: "ZUI_EQMAINT_O4",
  description: "Equipment Maintenance OData V4 UI",
  service_definition: "ZSD_EQMAINT",
  binding_type: "ODATA_V4_UI",
});

// 7. Publish
await step("7/7  Publish service binding ZUI_EQMAINT_O4", "publish_service_binding", {
  binding_name: "ZUI_EQMAINT_O4",
  binding_version: "0001",
});

console.log("\n──────────── REHEARSAL SUMMARY ────────────");
results.forEach((r) => console.log(`${r.ok ? "✅" : "❌"}  ${r.label}`));
const passed = results.filter((r) => r.ok).length;
console.log(`\n${passed}/${results.length} steps passed.`);

await client.close();
process.exit(0);
