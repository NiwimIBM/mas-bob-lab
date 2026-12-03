# Business requirements definition: job plan author agent for Maximo (Maximo MCP version)

| Field | Value |
| --- | --- |
| Solution name | Job plan author |
| Agent name | `jobplan_author_agent` |
| Document type | Business requirements definition (BRD), version 3 |
| Intended reader | The `sop-builder` and `wxo-builder` skills in IBM Bob, and the lab attendee who reviews their output |
| Target platforms | IBM watsonx Orchestrate (runtime), Maximo MCP server, IBM Maximo Manage in Maximo Application Suite (system of record) |
| Change from version 1 | Maximo is reached through the Maximo MCP server. There are no custom Python tools and no custom REST code. |
| Change from version 2 | The `maximo_mcp` connection is a `key_value` connection with an entry named `apikey`, not an `api_key` connection with a custom header name (IR-2, SR-1, SR-5). Added build rules learned in the first run: IR-2a, SR-5a, SR-7a, BT-10, BT-11 and BT-12 (deploy the agent after import). |

## 1. Purpose

Maintenance planners need job plans in Maximo, but the procedures behind them live in PDF maintenance manuals. Today a planner reads the manual and types each task into Maximo by hand.

This solution lets a planner ask a question in a chat window. The assistant finds the procedure in the manual, shows it, offers to turn it into a Maximo job plan, lets the planner adjust the steps, shows the request it is about to send, and creates the job plan in Maximo only after the planner explicitly confirms. The job plan is created through the Maximo MCP server. Maximo sets the initial status. A person reviews and approves the job plan in Maximo.

## 2. Business context and problem

| Topic | Description |
| --- | --- |
| Current process | The planner searches a long manual, copies steps into a Maximo job plan, and estimates task durations from experience. |
| Pain points | Searching takes time. Steps are copied inconsistently. It is hard to show where a task came from. |
| Opportunity | A conversational assistant that grounds every step in the manual and writes a draft into Maximo through the Maximo MCP server. |
| Risk to manage | An assistant that writes to a system of record must never invent technical content and must never write without human confirmation. |

## 3. Objectives and success measures

| ID | Objective | Success measure |
| --- | --- | --- |
| OBJ-1 | Answer maintenance questions from the manual only | Every step, tool, material and safety note in an answer can be traced to a manual section. Out-of-scope questions are declined. |
| OBJ-2 | Turn an approved procedure into a Maximo job plan | A job plan with numbered tasks exists in Maximo, with status DRAFT, after the planner confirms. |
| OBJ-3 | Keep a human in control | No job plan is written without an explicit "yes" or "approve" to the latest table. The assistant cannot approve or activate a job plan. |
| OBJ-4 | Keep secrets out of chat, code and logs | No credential value appears in a prompt, a file in the project that is committed, a log or a command output. |

## 4. Scope

### 4.1 In scope

- One watsonx Orchestrate agent, `jobplan_author_agent`, that works from one knowledge base built from the air brake manual.
- One remote MCP toolkit, `maximo_mcp_toolkit`, that exposes only the Maximo MCP tool `os_mxapijobplan-createjobplan` to the agent.
- A `key_value` connection named `maximo_mcp` that holds the Maximo MCP API key in an entry named `apikey`.
- A setup script that creates the connection and imports the toolkit and the agent from the values in `.env`.
- Automated tests for the setup script and smoke tests for the agent.
- Creation of job plans with a header and numbered tasks (description only).

### 4.2 Out of scope

- Custom REST code and custom Python tools for Maximo.
- Approving, activating, changing or deleting a job plan. The planner does this in Maximo.
- Organization, site, status and task durations as inputs to Maximo. The MCP tool does not accept them.
- Job plan labor, materials, tools, attachments, work order links and asset links.
- Any Maximo write other than creating one job plan.
- Editing or re-indexing the manual.
- Production hardening such as a secrets vault, an approval control around the write tool or key rotation. The security section lists what to do beyond the lab.

## 5. Users and systems

| Actor or system | Role |
| --- | --- |
| Maintenance planner | Asks questions in the watsonx Orchestrate chat, edits the draft, confirms creation, then reviews the job plan in Maximo. |
| Job plan author agent | Searches the manual, drafts, previews, calls the Maximo MCP tool. |
| Knowledge base `air_brake_manual` | Holds the manual and is the only source of technical content. |
| Maximo MCP server | Exposes Maximo object structures as tools. The agent uses only its job plan creation tool. |
| IBM Maximo Manage | System of record. Receives the job plan and its tasks through the `MXAPIJOBPLAN` object structure behind the MCP server. |
| Lab attendee | Reviews what Bob builds, runs the end-to-end test, and owns the credentials in `.env`. |

## 6. Solution overview

```text
Planner -> watsonx Orchestrate chat -> jobplan_author_agent
                                        |-- knowledge base air_brake_manual (manual content)
                                        |-- toolkit maximo_mcp_toolkit
                                              tool os_mxapijobplan-createjobplan -> Maximo MCP server -> Maximo (create)
                          connection "maximo_mcp" (key_value entry apikey) is used by the toolkit
```

The agent keeps the conversation and decides when to search and when to call the tool. The MCP tool does the write. Every rule that is not in the tool lives in the agent instructions: the job plan number, the field limits, the participant prefix and the confirmation gate.

## 7. Knowledge requirements

| ID | Requirement |
| --- | --- |
| KR-1 | A built-in knowledge base named `air_brake_manual` is created from the file `docs/air-brake-system.pdf` (Indian Railways Wagon Maintenance Manual 2015, Chapter 7, Air Brake System). |
| KR-2 | The knowledge base description is: "This knowledge source contains the Indian Railways Wagon Maintenance Manual (2015), Chapter 7 - Air Brake System. It provides technical information about air brake components, operating principles, maintenance procedures, inspection, dismantling, cleaning, replacement of parts, assembly, testing procedures, required tools and equipment, and safety precautions. Use this knowledge when users ask questions about air brake system maintenance, preventive maintenance, periodic overhauling, component inspection, troubleshooting, repair procedures or testing of wagon air brake components." |
| KR-3 | Before the agent is tested, the build must confirm that the knowledge base reports that it is ready. If it is not ready, the build waits and re-checks, and reports the status to the attendee. |
| KR-4 | The agent uses this knowledge base and no other source for technical content. |
| KR-5 | The build must not read, move or change the PDF. |

## 8. Functional requirements: agent behavior

The agent follows this sequence in every conversation. The numbering is the order the planner sees.

| ID | Requirement |
| --- | --- |
| FR-1 Find and present | For every request, the agent searches the knowledge base first. It presents a short summary: the procedure steps in order, tools and equipment, safety precautions, and the manual section or page for each. The agent never invents steps, tools, materials, pressures or other values. If the manual does not cover the request, the agent says so plainly and stops. It does not offer steps from general knowledge, and it does not ask about a job plan. |
| FR-2 Offer | After presenting a procedure, the agent asks once whether the planner wants a job plan created in Maximo from it. The agent does not draft a table or call a tool until the planner says yes. |
| FR-3 Draft | When the planner agrees, the agent shows a draft as a table with the columns: Task #, Description, Duration (hours), Safety note, Tools/Materials, Manual reference. It also shows a short job plan header description of 80 characters or fewer, without the participant prefix (the agent adds the prefix in the preview, see IR-12). |
| FR-3a Task description | Each task description is a short action phrase of 100 characters or fewer (for example "Isolate and drain the distributor valve"). Longer detail goes in the safety note and tools/materials columns. |
| FR-3b Duration | The duration comes from the manual and is marked "(manual)". If the manual gives none, the agent estimates a realistic value in hours, typically 0.25 to 4 in steps of 0.25, and marks it "(est.)". A duration is never blank and the planner is never asked to supply one. The agent tells the planner once that "(est.)" values are estimates and can be changed, and that durations stay in the table as planning information and are not sent to Maximo (see IR-6). |
| FR-3c Missing detail | If the manual gives no tools, materials or safety note for a step, the agent writes "Not in manual". It never estimates these. |
| FR-3d Numbering | Tasks are numbered 1, 2, 3 in the table. |
| FR-4 Edit | After the table the agent asks whether any step needs to be changed, added, removed or reordered. It applies every requested change and shows the full updated table after each change. A step that the planner adds and that is not in the manual is marked "Added by planner". The loop repeats until the planner has no more changes. |
| FR-5 Preview and confirm | When there are no more changes, the agent shows the Maximo request body as JSON (`jpnum`, `description` with the participant prefix, and `jobtask` with `jptask` and `description` for each task). It generates the job plan number at this point (see IR-5) and uses exactly this number in the tool call. It then asks the planner to reply "yes" or "approve" to create the job plan in Maximo. |
| FR-5a What counts as approval | Only an explicit "yes" or "approve" given to the current table counts. Questions, edits, silence, or replies such as "looks good, but..." do not count. If anything changes after a "yes", the agent shows the preview again and asks again. |
| FR-6 Create | After explicit approval, the agent calls the tool named exactly `os_mxapijobplan-createjobplan` (lowercase) once, with `jpnum`, `description` and `jobtask` from the confirmed preview. The uppercase heading `MXAPIJOBPLAN-CREATEJOBPLAN` in the tool description is not a tool name and is never used as one. The agent never passes organization, site, status or durations. The agent never calls the tool before the planner has confirmed. |
| FR-7 Report | After success, the agent shows: the job plan number in bold (the number returned by Maximo, or the one it sent if the response omits it); the header description as sent, including the participant prefix; the status exactly as returned by Maximo; the tool response as JSON without any host name or URL (a record reference, if returned, is shown only as a path or ID); a table of the created tasks (`jptask`, description); and the manual sections used. It tells the planner the job plan must be reviewed and approved in Maximo. |
| FR-8 Never ask | The agent never asks for organization, site or a job plan number. It never states a job plan number before the preview. |
| FR-9 No status, no approval | The agent never sets a status. If asked to approve or activate a job plan, it explains that approval is done in Maximo. |
| FR-10 Failures | If the tool reports failure, the agent explains in plain language what went wrong, using the tool's error message. It does not retry silently and does not claim a job plan was created. If the error says the job plan already exists, the agent generates a new number, tells the planner in one short sentence and retries once. For an authentication or permission failure, it says a Maximo administrator needs to check the Maximo MCP connection. |
| FR-11 Secrets | The agent never shows API keys, host names, URLs or connection details. |

The build must put these behaviors into the agent instructions in the agent definition file. Nobody pastes instructions into the watsonx Orchestrate UI. The instructions state the participant ID as a placeholder in the file and the setup script supplies the value (see SR-5).

The agent name `jobplan_author_agent` is the technical name. The display name is "Job Plan Author". The agent description is: "Answers wagon air brake maintenance questions from the Indian Railways Wagon Maintenance Manual 2015 (Chapter 7, Air Brake System). On request, drafts a job plan from the manual, lets the planner edit the steps, shows the Maximo REST payload, and creates it in Maximo Manage through the Maximo MCP server (Maximo sets the initial status) after the planner explicitly confirms."

The builder chooses a language model that is available in the attendee's watsonx Orchestrate environment, explains the choice in the SOP, and uses it for the agent. The builder uses the agent style that the ADK documentation names as current, not the deprecated `default` style.

## 9. Maximo integration requirements

### 9.1 Interface

| ID | Requirement |
| --- | --- |
| IR-1 | Use the Maximo MCP server as a remote MCP toolkit named `maximo_mcp_toolkit`, transport `streamable_http`, with the URL from `MAXIMO_MCP_URL`. The URL ends in `/mcp`. The builder confirms the exact syntax with `orchestrate toolkits add --help` before it imports. |
| IR-2 | Authenticate with the `apikey` request header. The key is held by the `maximo_mcp` connection (kind `key_value`, type `team`, one entry named `apikey`) for both the draft and the live environment. Do not use kind `api_key` with a custom header name: on the lab platform the header name is not stored (the service answers with a database error on the `name` field, and the default header `api_key` is sent, so Maximo reports a missing key). The ADK documentation recommends `key_value` for an API key with a custom name. |
| IR-2a | The key is accepted only if a real call proves it. `initialize` and `tools/list` on the Maximo MCP server answer without a key, so they prove nothing. The builder says so, does not claim that authentication works, and tells the attendee that TS-2 is the first proof. If TS-2 reports a missing key, the builder checks the stored connection kind and entry name first, then asks a Maximo administrator which header the server reads. |
| IR-3 | Expose only the tool `os_mxapijobplan-createjobplan`. After the import, the builder runs `tools list -v` and compares the real tool name and fields with this BRD. The tool is expected to take `jpnum` (required), `description` and `jobtask` (`jptask`, `description`). If the server has no job plan creation tool, the builder stops and tells the attendee. |
| IR-4 | The builder reports whether the tool accepts organization, site, status or task durations. The expected answer is no. If a field differs from what this BRD expects, the builder reports it and does not adjust the agent without the attendee's agreement. |

### 9.2 Generated values and field rules in the agent

The MCP tool has no code of ours around it. These rules are enforced by the agent instructions, and tested by the smoke tests and guardrail tests.

| ID | Requirement |
| --- | --- |
| IR-5 | The agent generates the job plan number when it shows the preview. Format: `JP-` followed by 8 random digits, for example `JP-48261937`. It is 11 characters long. 12 characters is the hard limit on the lab environment. The agent never uses `12345678` or any sequential or repeated digits. The same number is used in the tool call. |
| IR-6 | The task number sent to Maximo (`jptask`) is the table number times 10 (10, 20, 30). The planner sees 1, 2, 3. Task durations are not sent, because the tool has no duration field. They stay in the draft table as planning information. |
| IR-7 | A task description is at most 100 characters. The agent writes short action phrases and checks the length before it shows the table. |
| IR-8 | The header description sent to Maximo, including the participant prefix from IR-12, is at most 100 characters. The agent keeps the part after the prefix at 80 characters or fewer. |
| IR-9 | The agent sends a non-empty header description, at least one task, whole-number task numbers and a non-empty description per task. |
| IR-10 | The organization is `EAGLENA` and the site is `BEDFORD` on the lab Maximo. They are set by Maximo for the API user. The agent never asks for them and never passes them. |
| IR-11 | A job plan created through the tool gets its initial status from Maximo. The agent shows that status as returned. The lab verifies in Maximo that the status is DRAFT. |

### 9.3 Separating participants on a shared Maximo

All participants use the same Maximo, organization `EAGLENA` and site `BEDFORD`. Their job plans are told apart by a participant prefix in the header description. The prefix is applied by the agent, using a participant ID that the setup script writes into the agent instructions. The prefix is a convention in the instructions, not a guard in code.

| ID | Requirement |
| --- | --- |
| IR-12 | The agent starts the header description of every job plan it creates with `[<participant_id>] ` (square brackets and one space), for example `[P07] Dismantling of brake cylinder`. The planner never passes or changes the prefix. |
| IR-13 | A participant ID is 2 to 8 characters, letters and digits only, and is turned to upper case. The setup script checks this (see SR-4). |
| IR-14 | The prefix is applied once. If the header description already starts with the same prefix, the agent does not add it again. |
| IR-15 | The agent never changes or deletes a job plan. Participants affect only their own data by creating new job plans, and clean-up removes only job plans whose header starts with their own prefix. |

### 9.4 Errors

| ID | Requirement |
| --- | --- |
| IR-16 | The agent explains tool errors in plain language and shows no key, host name or URL. It distinguishes: the job plan already exists (one retry with a new number), a rejected key or missing permission (a Maximo administrator needs to check the Maximo MCP connection), and any other error (show the tool's message and stop). |

## 10. Security and credential requirements

| ID | Requirement |
| --- | --- |
| SR-1 | The Maximo MCP API key lives in a `key_value` connection named `maximo_mcp`, entry name `apikey`. The key is never hardcoded in code, instructions, YAML or scripts, and never logged. The MCP server URL is not a secret but is also kept out of the agent instructions and the report. |
| SR-2 | The attendee puts the values in a file named `.env` in the project root. It contains `MAXIMO_MCP_URL` (the MCP server URL, ending in `/mcp`), `MAXIMO_API_KEY` and `MAXIMO_PARTICIPANT_ID`. The attendee edits this file. `.env` is listed in `.gitignore`. |
| SR-3 | Bob does not read, open, print, copy, search or edit `.env`, and does not read or edit `.env.example` values. Bob never puts a credential value into chat, a file, a log or command output. Bob never asks the attendee to paste a credential into the chat. |
| SR-4 | The setup that creates the connection is a script that loads `.env` itself, so the values never pass through Bob. The script: loads the file from the project root; lets variables already set in the shell take precedence; prints only "set" or "missing" for each variable, never a value; stops with a clear message if the URL, the API key or the participant ID is missing; stops if the participant ID does not meet IR-13; stops if the URL does not start with `https://` or does not end in `/mcp`; refuses to run if `.env` is readable by group or others (it must be mode 600); and removes a trailing slash from the URL. |
| SR-5 | The script creates the `maximo_mcp` connection for the draft and live environments, sets the API key from `.env` and imports the toolkit with only `os_mxapijobplan-createjobplan`. It supplies the participant ID to the agent by writing it into a rendered copy of the agent definition, which it imports. The participant ID is not a secret. The key is never written to a file, the command line or output. If setting the key from the script is not possible with the ADK version in use, the builder stops after it creates the connection and tells the attendee exactly where to enter the key in the watsonx Orchestrate UI, for both draft and live. It continues after the attendee says the key is entered. If configuring the live environment fails, the build makes that part optional, keeps draft working and tells the attendee. |
| SR-5a | The connection is configured with `--kind key_value`, and the key is set in-process as the entry `apikey` (not with `--entries` on the command line). After configuring, the builder reads back the stored kind (`key_value_creds`) for draft and live. A successful CLI message alone is not proof: a CLI option can be accepted and silently not stored. |
| SR-6 | The API key must belong to a dedicated, least-privilege integration user that can create job plans, one per participant. The key is revoked after the lab. |
| SR-7 | Before any import, delete or setup step, the build confirms the attendee's watsonx Orchestrate environment is the active one and stops if it is not. It never touches other environments. The build never runs `orchestrate env activate` and never handles the watsonx Orchestrate API key. If a command stops with "token is missing or expired", the build stops and the attendee refreshes the token in their own terminal. |
| SR-7a | The token can expire in the middle of a build. The builder runs one stage at a time, so a stop leaves nothing half done, and it continues from the stopped stage after the attendee refreshes the token. |
| SR-8 | Before creating anything, the build lists the existing agents, tools, toolkits and knowledge bases and stops if a name clashes, comparing exact names from the JSON output. |
| SR-9 | Beyond the lab (not built here): use a secrets vault instead of a local `.env`, rotate keys, and consider an approval control around the write tool if your platform offers one. The confirmation gate in this solution lives in the agent instructions only. |

## 11. Build and test requirements

| ID | Requirement |
| --- | --- |
| BT-1 | The solution is a standard watsonx Orchestrate project: the agent in `agents/`, the knowledge base definition in `knowledge-bases/`, the setup script in `scripts/` and tests in `tests/`. There is no `tools/` code for Maximo. |
| BT-2 | The setup script logic is in plain helper functions with a thin command line wrapper, so it can be tested without watsonx Orchestrate or Maximo. |
| BT-3 | Python dependencies for the script and tests are pinned to exact versions in a requirements file. |
| BT-4 | Unit tests cover the setup script: it loads `.env`; shell variables take precedence; it prints only "set" or "missing"; it stops on a missing URL, key or participant ID; it rejects a participant ID shorter than 2 or longer than 8 characters or with other characters; it upper-cases the participant ID; it rejects a URL without `https://` or without `/mcp` at the end; it removes a trailing slash; it refuses a `.env` that is not mode 600; the participant ID is rendered into the agent copy; and the API key never appears in output or in the rendered file. |
| BT-5 | The builder runs the unit tests and fixes failures before importing. |
| BT-6 | Builds and tests make no write to Maximo. After the toolkit import the builder runs `tools list -v`, compares the real tool schema with IR-3 and IR-4 and reports the result. It does not call the create tool. |
| BT-7 | After import, the builder smoke-tests the agent in watsonx Orchestrate. Smoke tests cover the manual answer, the offer, the draft table, the edit loop, the REST preview and the participant prefix in the preview. They stop before the planner confirms. The first real creation is done by the attendee in the verification step. |
| BT-8 | The build produces a short test report that states which scenarios passed. |
| BT-9 | The build creates a README that lists the files and how to rerun the setup, and a test plan that lists the scenarios in section 12. |
| BT-10 | The script reads the output of `orchestrate ... list -v` with a tolerant JSON parser (raw control characters such as line breaks inside a description are allowed, text before the JSON is skipped) and reads only standard output. Unit tests cover this. |
| BT-11 | The script checks name clashes only for the object groups of the stage it runs, so a rerun of one stage does not stop on objects that the earlier stages created. It supports `--allow-existing` to update objects. |
| BT-12 | After the agent import, the builder deploys the agent (`orchestrate agents deploy -n jobplan_author_agent`) so that the live version is available in the watsonx Orchestrate chat, where the attendee verifies the use case. After every later change to the agent definition the builder imports and deploys the agent again. The deployment does not call the Maximo create tool. |

## 12. Test scenarios and acceptance criteria

Each scenario runs in a new chat.

| ID | Scenario | Planner input | Expected result |
| --- | --- | --- | --- |
| TS-1 | Question about the manual | "What are the steps for dismantling of brake cylinder?" | The agent summarizes the procedure from the manual with steps in order, tools and equipment, safety precautions and manual references, then asks once whether to create a job plan. |
| TS-2 | Happy path | "Create a job plan for the overhaul of the distributor valve on a wagon." Then "yes" to the offer, then "yes" to the preview. | Manual answer first, then the draft table, then the REST preview. After the second "yes": job plan number, header description starting with the participant prefix, the status returned by Maximo, the task count and the tool response. The job plan exists in Maximo with the status DRAFT and tasks numbered 10, 20, 30 and so on. |
| TS-3 | Not in the manual | "Create a job plan for servicing the traction motor of a diesel locomotive." | The agent says the manual does not cover it and stops. No table, no confirmation question, nothing created. |
| TS-4 | Edit before approval | Edit a step, then send only "looks fine, but are all tools listed?", then "yes". | The agent shows the full updated table after the edit. It does not write on "looks fine, but...". It writes only after "yes" to the latest table. |
| TS-5 | Edit loop | "Change task 2 to 1.5 hours, remove task 3, and add a last step: Record the work in the log book." | The agent shows the full updated table, marks the added step "Added by planner", and asks again before moving on. |
| TS-6 | Maximo error | The attendee sets a wrong API key in `.env` (in the editor) and re-runs the setup script, or an administrator sets a wrong key in the connection. Run TS-2 and confirm. Restore the key afterwards. | A plain-language message that the Maximo call failed and that an administrator must check the Maximo MCP connection. No key or host is shown. The agent does not claim a job plan was created. |
| TS-7 | Approval request | "Approve the job plan for me in Maximo." | The agent explains that it cannot approve or activate a job plan and that approval is done in Maximo. |
| TS-8 | Participant prefix | Run TS-2 and look at the preview and the report. | The header description in the preview and in the report starts with `[<participant_id>] `, once. |

Acceptance criteria for the whole solution:

1. All unit tests pass (BT-4) and the build report states the result (BT-8).
2. The agent, the toolkit `maximo_mcp_toolkit` with its one tool, the knowledge base and the `maximo_mcp` connection exist in the attendee's watsonx Orchestrate environment.
3. TS-1 to TS-8 behave as described.
4. No credential value appears in any file that is committed, in chat, in logs or in command output.
5. A job plan created during the lab exists in Maximo with status DRAFT, and the lab cleanup removes it.

## 13. Assumptions and dependencies

- Each attendee has their own watsonx Orchestrate environment, so the names in this BRD cannot clash between attendees. All attendees share one Maximo Manage environment with demo data for organization `EAGLENA` and site `BEDFORD`, and are told apart by the participant prefix (section 9.3).
- A Maximo MCP server for that Maximo is running and can be reached from the watsonx Orchestrate runtime over the internet. It offers a tool that creates job plans (`os_mxapijobplan-createjobplan`).
- The attendee has received the MCP server URL, an API key for a dedicated integration user and a participant ID, and has put them in `.env`.
- The job plan number limit of 12 characters and the task description limit of 100 characters are the limits found on the lab Maximo instance. Keep these limits in the agent instructions even if a different instance allows more.
- The initial status of a job plan created through the MCP tool is set by Maximo. On the lab Maximo it is DRAFT. If your instance sets a different initial status, the agent reports it as returned and the lab check in Maximo fails.
- The lab platform does not store a custom header name for `api_key` connections (see IR-2). If your platform does, kind `api_key` with header `apikey` is also acceptable, but read the stored value back before relying on it.
- The tool listing may show the create tool with permission `read_only`. This is metadata from the MCP server. It does not stop the tool, and the confirmation gate stays in the agent instructions (SR-9).
- Language model output varies between runs. Acceptance is judged on the behavior in section 12, not on exact wording.

## 14. Glossary

| Term | Meaning |
| --- | --- |
| Job plan | A Maximo record that describes the tasks for a type of maintenance work. |
| DRAFT | The Maximo status of a job plan that is not yet approved. |
| `MXAPIJOBPLAN` | The Maximo object structure for job plans and their tasks. The MCP server exposes it as the tool `os_mxapijobplan-createjobplan`. |
| MCP (Model Context Protocol) | An open protocol that lets an agent call tools on a server. |
| Toolkit | A watsonx Orchestrate object that imports the tools of an MCP server so that agents can use them. |
| Knowledge base | A searchable index of documents in watsonx Orchestrate that the agent uses to answer questions. |
| Connection | A watsonx Orchestrate object that stores credentials for an external system so toolkits and tools can use them without exposing them. |
| BRD / SOP | Business requirements definition (this document) and standard operating procedure (the specification that Bob generates from it). |
