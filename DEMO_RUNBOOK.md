# Live Demo Runbook — AI builds a live OData service on S/4HANA

**What the audience sees:** you give Claude one instruction, and it builds a complete,
running OData service on a real SAP S/4HANA system — database table, CDS views,
service definition, service binding — and publishes a live endpoint, in one conversation.
No SAP GUI, no ADT, no hand-written ABAP.

- **Target system:** `https://your-sap-host` (public HTTPS — **no VPN needed**)
- **MCP server:** `abap-adt` (this repo), library-backed by `abap-adt-api`
- **OData version produced:** V2 (read-only service). Endpoint pattern: `/sap/opu/odata/sap/<BINDING>/`
- **Already-live fallback service:** `ZUI_EQM3_O4` (see §6)

---

## 1. Pre-flight (do once, before the demo)

1. **Approve the MCP server in Claude Code.** Run `claude` in this repo and approve
   `abap-adt` when prompted (it currently shows *Pending approval*). The 30+ tools then
   appear in-conversation.
2. **Confirm config** in [.env](.env): `SAP_BASE_URL=https://your-sap-host`,
   `SAP_CLIENT=100`, `DRY_RUN=false`, `DEFAULT_PACKAGE=$TMP`. (Already set.)
3. **Confirm the build is current:** `npm run build` (should already be built to `dist/`).
4. **Smoke test connectivity** (proves auth + the system is reachable right now):
   ```bash
   curl -s -o /dev/null -w "%{http_code}\n" \
     -u "$SAP_USERNAME:$SAP_PASSWORD" -H "sap-client: 100" \
     "https://your-sap-host/sap/bc/adt/discovery"
   # expect: 200
   ```
5. **Rehearse once end-to-end** the day before. The #1 live failure is a **name collision**
   — if objects from a prior run still exist, `create_*` fails. Use a fresh suffix each run
   (see §3) or run the teardown (§5).
6. **Open a browser tab** logged into the system — this is where you show the live endpoint.

---

## 2. The one-line demo prompt (the show)

In a Claude Code conversation, paste **one** instruction. Pick a **fresh suffix `N`** each
run (e.g. `7`, then `8`, …) so names never collide:

> Build a complete equipment-maintenance OData service on SAP in package `$TMP`, using the
> suffix **7** for all object names. Steps:
> 1. `create_table` **ZTEQM7** — fields: client (MANDT, CLNT 3, key), maintenance id
>    (MAINT_ID, CHAR 10, key), equipment id (CHAR 18), maintenance date (DATS), technician
>    (CHAR 12), status (CHAR 10).
> 2. `create_cds_view` **ZI_EQM7** — an interface view: `define view entity ZI_EQM7 as
>    select from zteqm7` exposing all fields.
> 3. `create_cds_view` **ZC_EQM7** — a read-only consumption view: `define view entity
>    ZC_EQM7 as select from ZI_EQM7` (use **`select from`**, NOT `projection on`).
> 4. `create_service_definition` **ZSD_EQM7** exposing `ZC_EQM7 as EquipMaint`.
> 5. `create_service_binding` **ZUI_EQM7_O4** with binding type `ODATA_V2_UI`, then
>    `publish_service_binding` it.
> Then give me the live `$metadata` URL.

Claude calls the tools in order. **Narrate as it runs:** "No ADT open. No ABAP typed. Each
call is a real API request against a live S/4HANA system — table created and activated, CDS
views activated, service definition, binding, and now the endpoint going live."

### The money shot
When `publish_service_binding` returns, open the browser tab and load:
```
https://your-sap-host/sap/opu/odata/sap/ZUI_EQM7_O4/$metadata
```
Real OData metadata comes back from SAP, showing `EntityType "EquipMaint"` with the exact
fields the AI just created. **That's the "this is production, not a mockup" moment.**

Also worth showing — the service document (entity sets):
```
https://your-sap-host/sap/opu/odata/sap/ZUI_EQM7_O4/
```

---

## 3. Why a fresh suffix each run

Every `create_*` fails if the object already exists. Easiest path: bump the suffix
(`7` → `8` → `9`) each time you run the demo. No cleanup needed between runs.

---

## 4. Two constraints baked into this runbook (don't deviate)

1. **Consumption view must be `select from`, not `projection on`.** A `projection on` view is
   treated as *transactional* and its activation is cancelled (it expects a behavior
   definition). `select from` is a clean read-only view that activates every time.
2. **Binding is OData V2.** The underlying library creates V2 bindings; the published
   endpoint lives under `/sap/opu/odata/sap/...` (not `/sap/opu/odata4/...`). This is a
   fully valid, demoable OData service.

---

## 5. Reset / teardown (if you must reuse the same names)

Run from this repo (deletes in dependency order, handles the stateful lock):

```bash
node - <<'EOF'
import { getClient, objUrl, unpublishBinding } from "./dist/lib/adt.js";
import { session_types } from "abap-adt-api";
const c = await getClient(); c.stateful = session_types.stateful;
const N = "7"; // <-- the suffix you used
try { await unpublishBinding(`ZUI_EQM${N}_O4`, "0001"); } catch {}
for (const u of [
  objUrl.serviceBinding(`ZUI_EQM${N}_O4`),
  objUrl.serviceDefinition(`ZSD_EQM${N}`),
  objUrl.cdsView(`ZC_EQM${N}`),
  objUrl.cdsView(`ZI_EQM${N}`),
  objUrl.table(`ZTEQM${N}`),
]) {
  try { const l = await c.lock(u); await c.deleteObject(u, l.LOCK_HANDLE);
        console.log("deleted", u.split("/").pop()); }
  catch (e) { console.log("skip", u.split("/").pop(), (e?.message||"").slice(0,50)); }
}
process.exit(0);
EOF
```
If a delete reports *"currently editing"* (stale enqueue lock), wait for the session
timeout or clear it in SAP GUI transaction `SM12`.

---

## 6. Fallback: a service that's already live

If the network hiccups or you want zero-risk, there is already a published service on the
system from validation — show it directly, no build needed:

```
https://your-sap-host/sap/opu/odata/sap/ZUI_EQM3_O4/$metadata
```
EntityType `EquipMaintType { MaintId, EquipmentId, Status }`.

---

## 7. Talking points (for a CTO / hybrid-stack audience)

- "Copilot is in your Teams, Einstein in your CRM, AI in ServiceNow. SAP has been the
  black box. This is AI operating *inside* SAP — not a chatbot on top of it."
- "What you just watched is hours of senior-developer work — table, CDS layers, service,
  binding, a published OData endpoint — done in one conversation against a live system."
- "The constraint on every SAP roadmap has been build cost. That constraint just changed."
- Then pivot to the value question: *"What's been sitting on your SAP backlog because the
  build cost couldn't be justified?"*

---

## 8. Known limitations (be ready if asked)

- **Read-only / OData V2.** Transactional behavior (create/update/delete via a RAP behavior
  definition) and OData V4 need a system with SAP's **RAP generator** (S/4HANA 2023+ or BTP
  ABAP). The BDEF *creation mechanism* works in this server; the managed-BO assembly
  (behavior class + draft + V4 binding) needs that generator, which this release lacks.
- Objects are created in `$TMP` (local, non-transportable) — perfect for a demo, not for
  production transport.
