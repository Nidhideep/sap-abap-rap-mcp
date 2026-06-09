# Demo Script — "AI builds a live SAP service in one conversation"

**Audience:** enterprise CTO / IT leadership running a hybrid stack (SAP + Microsoft +
Salesforce + ServiceNow).
**Runtime:** ~8 minutes (5 min build, 3 min framing + Q&A).
**Setup:** VS Code with the Claude Code panel; a Simple Browser tab; the target system is
public HTTPS (no VPN). Use **suffix `8`** on stage (`7` and `3` are already live as fallbacks).

`[SAY]` = what you say · `[DO]` = what you do on screen.

---

## 0. Before you start (60 seconds, screen not yet shared)

- VS Code open, Claude Code panel visible, one empty conversation.
- `Cmd+Shift+P → Simple Browser` open on a blank tab, parked beside the editor.
- Confirm the tools are loaded: type `list your abap-adt tools`, see 45, then clear.
- Have this open as a fallback in case of network trouble:
  `https://your-sap-host/sap/opu/odata/sap/ZUI_EQM3_O4/$metadata`

---

## 1. The hook (45 sec)

`[SAY]` "Every one of you has AI running across your stack already. Copilot in Teams.
Einstein in your CRM. AI in ServiceNow. There's one system it hasn't touched — the one
that actually runs your business. SAP."

`[SAY]` "SAP has been the black box. Too complex, too locked down, too specialized. I'm
going to show you AI working *inside* SAP — not a chatbot bolted on top, but an agent
building real, running software on a live S/4HANA system. One conversation. No SAP GUI.
No hand-written code."

---

## 2. Frame what they're about to see (30 sec)

`[SAY]` "What normally takes a senior SAP developer two to three days — a database table,
the data model on top of it, a service layer, and a published API endpoint — watch how
long it takes here."

`[DO]` Share screen. Show the empty Claude Code panel.

---

## 3. The build (the one-line prompt) — ~4 min

`[DO]` Paste this single prompt and hit enter:

> Build a complete equipment-maintenance OData service on the SAP system, package `$TMP`,
> using suffix **8** for all object names:
> 1. Create table **ZTEQM8** — client (MANDT), maintenance id (key), equipment id,
>    maintenance date, technician, status.
> 2. Create interface CDS view **ZI_EQM8** — `select from zteqm8`.
> 3. Create read-only consumption CDS view **ZC_EQM8** — `select from ZI_EQM8`
>    (use `select from`, not `projection on`).
> 4. Create service definition **ZSD_EQM8** exposing `ZC_EQM8 as EquipMaint`.
> 5. Create service binding **ZUI_EQM8_O4** (ODATA_V2_UI) and publish it.
> Then give me the live `$metadata` URL.

`[SAY]` — as each tool call returns, narrate the beats:
- table → "It just created and activated a real database table in SAP's dictionary."
- CDS views → "Now the data model — two semantic layers SAP best practice calls for,
  both activated."
- service def + binding → "The service layer, and the OData binding — the same protocol
  every Fiori app and integration uses."
- publish → "And it's publishing the endpoint. That's a live API now."

`[SAY]` "No ADT. No transport gymnastics. No ABAP typed by a human. Every step was a real
API call against a live S/4HANA system."

---

## 4. The money shot (90 sec)

`[DO]` Copy the `$metadata` URL from Claude's reply into the Simple Browser:
```
https://your-sap-host/sap/opu/odata/sap/ZUI_EQM8_O4/$metadata
```
`[SAY]` "This is SAP responding. Here's the entity the AI just defined — EquipMaint — with
the exact fields it created: maintenance ID, equipment, date, technician, status."

`[DO]` Then load the entity set to show it's a working API, not just metadata:
```
https://your-sap-host/sap/opu/odata/sap/ZUI_EQM8_O4/EquipMaint
```
`[SAY]` "A real, queryable endpoint. Any Fiori app, any integration, any AI agent can
consume this right now."

---

## 5. The turn — from demo to business (90 sec)

`[SAY]` "I didn't show you this to impress you with developer productivity. Here's why it
matters to you."

`[SAY]` "The constraint on every SAP roadmap has always been build cost. Things sat on the
backlog for years because the effort couldn't be justified. That constraint just changed.
When this kind of work collapses from days to minutes, the business cases that never
penciled out suddenly do."

`[SAY]` "And the strategic point: the base AI models are commodity — your competitors have
the same ones. What they don't have is *your* SAP data and *your* processes. The advantage
goes to whoever connects AI to that first, and governs it well."

`[SAY]` (the question that starts the real conversation) **"So — what's been sitting on
your SAP backlog for the wrong reasons? That's where I'd start."**

---

## 6. Q&A prep (have these ready)

- **"Is this production-ready / can it write data?"** — "What you saw is a read-only OData
  V2 service. Transactional create/update through SAP's RAP behavior model and OData V4 is
  the next step, on a RAP-generator system. The build pattern is identical — more object
  types in the chain."
- **"Is it safe? What if it breaks something?"** — "Every write goes through a policy layer
  with a dry-run guard and an audit log of every action. It builds in a local package here;
  in a real landscape it's scoped to a package and transport with the same approvals your
  developers use."
- **"What is this, technically?"** — "An MCP server — Model Context Protocol — that gives
  the AI agent governed access to SAP's ADT developer APIs. ~45 tools across code, data
  dictionary, RAP objects, and service bindings."
- **"Could our partner/we build this?"** — "Yes — and that's the point. These tools are
  becoming commodity. The advantage isn't the tool; it's being first to connect AI to your
  systems and your data, with the governance to trust it."
- **"Which model?"** — "Claude. But the architecture is model-agnostic — the value is the
  connection to SAP, not any single model."

---

## 7. If something breaks (stay calm, pivot)

- **A `create_*` fails (name exists):** "Looks like I left that from a rehearsal — let me
  bump the suffix." Re-run with suffix `9`. (Or just switch to the fallback below.)
- **Network/endpoint hiccup:** go straight to the already-live service:
  `https://your-sap-host/sap/opu/odata/sap/ZUI_EQM3_O4/$metadata`
  `[SAY]` "Here's one I published earlier — same pipeline, same result."
- **Tools not showing:** `Cmd+Shift+P → Developer: Reload Window`, reopen the panel.

---

## 8. One-line close

`[SAY]` "AI is already at the edge of your enterprise. This is what it looks like at the
core. The only question left is whether you get there before your competitors do."

---

### Cleanup after the demo (optional)
Bump-suffix runs leave artifacts in `$TMP` (auto-cleared on system refresh). To remove a
run manually, see the teardown in `DEMO_RUNBOOK.md §5`.
