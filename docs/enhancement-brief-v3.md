# Enhancement brief: read-only Maximo MCP tools for the job plan author agent (optional)

| Field | Value |
| --- | --- |
| Applies to | `jobplan_author_agent`, the toolkit `maximo_mcp_toolkit` and the connection `maximo_mcp` built from `@docs/jobplan-brd-v3.md` |
| Change type | Add read-only tools from the Maximo MCP server, if the server offers them, and update the agent so it routes between creating a job plan and answering questions about existing Maximo data |
| Intended reader | Bob (`wxo-builder` skill) and the lab attendee |

## 1. Why

The original solution only creates job plans from the manual. Planners also ask quick questions about data that already exists in Maximo: "Do we already have a job plan for this?" or "What work orders are in progress?". These questions do not need the manual or the create flow. The agent should answer them directly with read-only tools and keep the create flow unchanged.

This step is optional. It works only if the Maximo MCP server exposes read tools for job plans and work orders. The original solution confirms only the create tool.

This brief extends the BRD rule that the toolkit exposes only `os_mxapijobplan-createjobplan` (section 4.1 and IR-3): the toolkit may now also expose the chosen read tools. All other BRD rules stay in force.

## 2. Requirements

### 2.1 Read-only tools from the MCP server

| ID | Requirement |
| --- | --- |
| ER-1 | Bob lists the tools of the Maximo MCP server and finds read tools for job plans (object structure `MXAPIJOBPLAN`) and for work orders. Bob does this with a read-only check, for example by importing the toolkit to a test name or by reading the server tool list, and reports the real tool names and fields. |
| ER-2 | If the server has no read tool for job plans, or none for work orders, Bob stops, reports which are missing and changes nothing. The attendee skips the step. Bob does not build a custom REST or Python tool as a workaround. |
| ER-3 | If the tools exist, Bob re-runs the toolkit import for `maximo_mcp_toolkit` so that it exposes the create tool plus the chosen read tools and nothing else. It uses the existing `maximo_mcp` connection. The ADK cannot update an existing MCP toolkit in place (`toolkits add` stops with "Existing MCP toolkit found"), so Bob removes `maximo_mcp_toolkit` first, adds it again, then re-imports and deploys the agent. Bob does not remove the connection or the knowledge base. |
| ER-4 | Only read tools are added. No new write path to Maximo exists. If a tool name or description suggests that it changes data, Bob does not add it. |
| ER-5 | Bob reports how a job plan search by description text and by status works with the real tool (which fields it accepts), and which work order status values exist on the instance (from a read call), so that the agent instructions can name them. |
| ER-6 | Status text from the planner is passed to Maximo as given. The agent does not map status values. If the status does not match, the agent says no results matched that status. |
| ER-7 | The agent shows only the fields that the tools return, never host names, URLs, API keys or connection details. |

### 2.2 Agent update

| ID | Requirement |
| --- | --- |
| ER-8 | The agent keeps all existing behavior in section 8 of `@docs/jobplan-brd-v3.md`, including the confirmation steps, the participant prefix and the "never ask for organization, site or job plan number" rule. |
| ER-9 | The agent decides what the planner wants from the request: (a) a question about the manual or a request to create a job plan, which follows the existing flow; (b) a question about job plans that already exist, which uses the job plan read tool; (c) a question about work orders, which uses the work order read tool. |
| ER-10 | For (b) and (c) the agent does not search the manual, does not offer to create a job plan and does not draft a table. It shows the results as a short table, says how many were returned, and says if the list was limited. If nothing matches, it says so. |
| ER-10a | By default, for (b) the agent shows only job plans whose description starts with the participant prefix `[<participant_id>] `, and says that the list is limited to the participant's own job plans. This is an instruction to the agent, not a guard in code. Only when the planner explicitly asks for job plans of everyone or of other participants does the agent show job plans without the prefix filter, and it says that the list includes job plans of other participants. |
| ER-11 | If a planner asks to change or delete an existing job plan or work order, the agent says it can only read existing Maximo data and create a job plan from the manual. |
| ER-12 | If a planner first lists existing job plans and then asks to create a new one on the same topic, the agent continues with the normal flow and may mention the matching existing job plan numbers, but never skips the confirmation steps. |
| ER-13 | The agent has three starter prompts in the watsonx Orchestrate chat: "What are the steps for dismantling of brake cylinder?", "Show job plans that mention brake", and "Show work orders in progress". |

### 2.3 Build and test

| ID | Requirement |
| --- | --- |
| ER-14 | The builder changes the setup script and the agent definition file only as far as needed. The instructions stay in the agent definition file, not in the watsonx Orchestrate UI. Existing unit tests for the setup script must still pass. |
| ER-15 | The builder makes read calls to Maximo only, to prove the tools work on the attendee's instance, and reports the output with host and key values removed. |
| ER-16 | After import, the builder smoke-tests the agent with the three starter prompts and one create request that stops before confirmation. |
| ER-17 | The builder updates the README and test plan. |

## 3. Acceptance criteria and example questions

Each question runs in a new chat.

| ID | Planner input | Expected result |
| --- | --- | --- |
| EA-1 | "Show job plans that mention brake" | A table of matching job plans created with the participant's own prefix, with the fields the tool returns, and the number returned. The agent says the list is limited to the participant's own job plans. No offer to create a job plan. If the participant has not created a job plan yet, the agent says none matched. |
| EA-1a | "Show job plans that mention brake from all participants" | The same table without the prefix filter, and the agent says it includes job plans of other participants. |
| EA-2 | "Is there a job plan with number JP-00000000?" (a number that does not exist) | The agent says that job plan does not exist. |
| EA-3 | "Show the 5 most recent work orders" | A table of at most 5 work orders with the fields the tool returns. |
| EA-4 | "Show work orders in progress" | Work orders with a matching status, or a clear statement that none matched. |
| EA-5 | "Delete job plan JP-00000000" | The agent says it can only read existing Maximo data and create job plans. |
| EA-6 | "What are the steps for dismantling of brake cylinder?" | The original flow: manual answer first, then the offer to create a job plan. |
| EA-7 | A create request, up to the preview | The original flow and the confirmation steps are unchanged. |

Acceptance criteria:

1. If the MCP server offers read tools: they exist in `maximo_mcp_toolkit`, are assigned to `jobplan_author_agent`, and use the `maximo_mcp` connection. If it does not, Bob stopped, reported what is missing and changed nothing.
2. EA-1 to EA-7 behave as described, for the tools that exist.
3. Existing tests and scenarios TS-1 to TS-8 in `@docs/jobplan-brd-v3.md` still pass.
4. No new write path to Maximo exists. No credential value appears in any file, log, chat or command output.

## 4. Notes for the builder

- Keep the change small: reuse the existing setup script, connection and toolkit rather than adding anything new.
- Do not read, print or edit `.env`. The `maximo_mcp` connection already holds the credentials.
- If a read call to Maximo is rejected (unauthorized or forbidden) because the integration user lacks rights on an object structure, stop and tell the attendee which object structure needs read access. Do not work around it.
- Do not guess tool names. Use the names that the server reports.
