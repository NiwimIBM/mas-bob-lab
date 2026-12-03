# Build a Maximo job plan agent from a BRD with IBM Bob, watsonx Orchestrate and the Maximo MCP server

A hands-on lab for IBM Maximo Application Suite partners. You use Bob to turn a business requirements definition (BRD) into a working watsonx Orchestrate agent that reads a maintenance manual and creates job plans in Maximo Manage through the Maximo MCP server. You describe what you want in documents. Bob does the building.

## Introduction

Job plans are only as good as the procedures behind them, and those procedures usually live in PDF maintenance manuals. A planner reads the manual and types each task into Maximo by hand.

In this lab you build an assistant that closes that gap. A planner asks a question in a chat window. The assistant finds the procedure in the manual, offers to turn it into a Maximo job plan, lets the planner adjust the steps, shows the Maximo request it is about to send, and creates the job plan in Maximo through the Maximo MCP server only after the planner explicitly confirms. Maximo sets the initial status, which is DRAFT on the lab Maximo. A person reviews and approves the job plan in Maximo.

There is no custom REST code and no custom Python tool. The Maximo MCP server exposes Maximo as tools, and the agent uses its job plan creation tool.

Everyone in the workshop has their own watsonx Orchestrate environment but shares one Maximo. To keep your job plans apart from those of other participants, the agent adds your participant ID in square brackets to the start of every job plan description it creates, for example `[P07] Dismantling of brake cylinder`.

You work from a BRD instead of long prompts. Bob converts the BRD into a standard operating procedure (SOP), builds the solution from the SOP, tests it, evaluates it and documents it. You send short prompts such as `Create SOP for this BRD @docs/jobplan-brd-v3.md`. You open the watsonx Orchestrate and Maximo user interfaces only to check the result.

This lab follows the approach of the IBM Developer tutorial [Build AI agents from business requirements with IBM Bob and watsonx Orchestrate](https://developer.ibm.com/tutorials/build-ai-agents-business-requirements-bob-watsonx-orchestrate/). It uses Maximo instead of IT incident handling.

### What you build

| Component | Name | Purpose |
| --- | --- | --- |
| Agent | `jobplan_author_agent` (display name Job Plan Author) | Chats with the planner, searches the manual, drafts, previews and creates. |
| Knowledge base | `air_brake_manual` | The Indian Railways Wagon Maintenance Manual 2015, Chapter 7, Air Brake System. The only source of technical content. |
| MCP toolkit | `maximo_mcp_toolkit` with one tool, `os_mxapijobplan-createjobplan` | Creates a job plan with its tasks in Maximo through the Maximo MCP server. |
| Connection | `maximo_mcp` | A key-value connection (`key_value`) with one entry named `apikey` that holds the Maximo MCP API key. The toolkit sends it as the `apikey` header at run time. |
| Added in step 8 (optional) | Read tools from the MCP server | Read-only tools for existing job plans and work orders, if the server offers them. |

### How the products work together

```mermaid
flowchart LR
    P[Planner] --> C[watsonx Orchestrate chat]
    C --> A[jobplan_author_agent]
    A --> K[Knowledge base air_brake_manual]
    A --> T[Toolkit maximo_mcp_toolkit]
    T --> S[Maximo MCP server]
    S --> M[Maximo Manage]
    B[IBM Bob] -.builds and imports.-> A
    B -.builds and imports.-> K
    B -.builds and imports.-> T
```

| Product | Role |
| --- | --- |
| IBM watsonx Orchestrate | Runtime. Hosts the chat, the agent, the knowledge base and the Maximo MCP toolkit. |
| Maximo MCP server | Exposes Maximo object structures such as `MXAPIJOBPLAN` as tools. The agent uses its job plan creation tool. |
| IBM Maximo Manage | System of record, shared by all participants. Holds the job plan and its tasks. A person reviews and approves the job plan. |
| IBM Bob | Build time. Generates, tests and imports everything from your documents. Bob is not part of the planner's flow. |

### Design principles

- **Manual only.** Steps, tools, materials and safety notes come from the knowledge base. If the manual does not cover the request, the agent says so and stops.
- **Explicit confirmation.** The agent instructions require an explicit "yes" or "approve" to the current table before the Maximo tool is called. Guardrail test 3 in step 9 checks this.
- **Least tools.** Only the job plan creation tool of the Maximo MCP server is exposed to the agent, not the whole server.
- **Approval stays in Maximo.** The agent cannot approve or activate a job plan, and it never sets a status.
- **Secrets stay out of chat.** The Maximo MCP API key lives in a git-ignored `.env` file and in a watsonx Orchestrate connection. Bob never reads the file.
- **Shared Maximo, separate data.** The agent adds your participant ID to every job plan description. A setup script writes your ID into the agent instructions, and guardrail test 1 checks it. The optional read-only search shows only your own job plans unless you ask for everyone's.

## Prerequisites

Your facilitator has prepared these for you:

- IBM Bob installed and signed in.
- A watsonx Orchestrate environment where you can create agents and API keys.
- A Maximo MCP server for a shared Maximo Manage environment with demo data for organization `EAGLENA` and site `BEDFORD`. The server is reachable from the internet (the toolkit runs in watsonx Orchestrate, not on your laptop) and offers a job plan creation tool for `MXAPIJOBPLAN`.
- Your Maximo values: the MCP server URL (it ends in `/mcp`), a temporary API key for your own least-privilege integration user (it can create job plans), and your participant ID (2 to 8 letters or digits).
- The lab files: `docs/jobplan-brd-v3.md`, `docs/enhancement-brief-v3.md`, `docs/air-brake-system.pdf` and `.env.example.v2`.

You need to bring:

- A terminal and a text editor on your computer.

> **Important:** Bob can read files in your project. The lab tells Bob not to read `.env`, but that is an instruction, not a lock. Your API key is temporary and belongs to a least-privilege user. Do not share it, and your facilitator revokes it after the lab.

## Step 1. Initialize the Bob workspace

In this step you launch Bob from watsonx Orchestrate. Bob prepares the development environment: it installs the watsonx Orchestrate Agent Development Kit (ADK), connects to your environment, configures two MCP servers (one manages watsonx Orchestrate, one searches the ADK documentation) and loads the skills used in this lab:

- **sop-builder** converts the BRD into a standard operating procedure.
- **wxo-builder** creates and tests agents, toolkits and knowledge bases.
- **agent-instructions-evaluator** evaluates agent instructions and behavior.
- **wxo-analyzer** analyzes and documents the finished solution.

1. Log in to **watsonx Orchestrate**.
2. Click **Create agent**.
3. Click **Launch Bob**.
4. Click **Open IBM Bob**.
5. If Bob reports that the watsonx Orchestrate ADK extension is not installed, click **Install Extension and Open URI**.
6. When Bob asks for a workspace folder, click **Open Folder** and create a folder named **maximo-jobplan-wxo-agents**.
7. If **Restricted Mode** appears in the bottom bar, click it and click **Trust**.
8. Bob checks your Python environment. If Bob asks to install `uv`, click **Install**.
9. If Bob asks for an API key, generate one in watsonx Orchestrate (profile icon, **Settings**, **API details**, **Generate API key**). Paste it into the Bob prompt and press **Enter**. Do not paste it into a chat message.
10. Wait for the success message. The agents in your watsonx Orchestrate environment appear in the right-side panel in Bob.
11. Open the **Explorer** and review the workspace. The `.bob` folder holds the skills and the MCP server configuration. Bob also creates the standard project folders (`agents`, `connections`, `knowledge-bases`, `tools` and others).
12. Open `.bob/mcp.json` and confirm that `watsonx-orchestrate-adk` and `watsonx-orchestrate-adk-docs` are listed. Open `.bob/skills` and confirm that `sop-builder`, `wxo-builder`, `agent-instructions-evaluator` and `wxo-analyzer` are present.

> **Note:** Bob runs ADK commands with a command-line token that expires after a short time. If a later step stops with "token is missing or expired", run `orchestrate env activate <your environment name>` yourself in a terminal in your workspace folder (use `./venv/bin/orchestrate` if the ADK is in the project `venv` folder), enter your watsonx Orchestrate API key at the prompt, and tell Bob to continue. Check with `orchestrate agents list`, which must print a table. Never let Bob run `env activate` or handle that key.

**Checkpoint:** Bob reports a successful setup and shows your watsonx Orchestrate agents.

## Step 2. Prepare the workspace and credentials

In this step you add the lab documents and your Maximo values. This is the only manual setup in the lab.

### Add the lab documents

1. In the workspace, create a folder named **docs**.
2. Copy `jobplan-brd-v3.md`, `enhancement-brief-v3.md` and `air-brake-system.pdf` into it.
3. Copy `.env.example.v2` into the workspace root.
4. Open `docs/jobplan-brd-v3.md` and skim sections 8, 9 and 10. This document is the specification Bob works from. Nothing else tells Bob what to build.

### Get your Maximo values

Your facilitator gives you three values: the Maximo MCP server URL, your API key and your participant ID. Keep the key private. Never paste it into Bob, a screenshot or a chat.

### Create your `.env` file

Run these commands in a terminal in your workspace folder. Bob's built-in terminal works.

```bash
cp .env.example.v2 .env
chmod 600 .env
echo ".env" >> .gitignore
```

Open `.env` in the editor and fill in the three values:

- `MAXIMO_MCP_URL`: the URL of the Maximo MCP server, for example `https://<your-maximo-mcp-host>/mcp`. It starts with `https://`, ends in `/mcp` and has no trailing slash.
- `MAXIMO_API_KEY`: your key. No quotes and no spaces around `=`.
- `MAXIMO_PARTICIPANT_ID`: your participant ID, for example `P07`. It is turned to upper case.

### Optional: check that the MCP server is reachable

Run this in your own terminal. It loads the values into the terminal session and prints only an HTTP status. It sends an MCP `initialize` request.

```bash
set -a; . ./.env; set +a
curl -sS -o /dev/null -w "HTTP %{http_code}\n" --max-time 20 \
  -X POST "$MAXIMO_MCP_URL" \
  -H "apikey: $MAXIMO_API_KEY" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"lab-check","version":"1.0"}}}'
```

`HTTP 200` means the URL is correct and the server is reachable. It does not prove that your key is valid, because the Maximo MCP server answers `initialize` and `tools/list` without a key. A `401` or `403` means the server rejected the request. A connection error or timeout means the URL is wrong or the server cannot be reached. If your facilitator tells you this check does not work for your server, skip it. The first real proof that the key works is the job plan creation in step 7.

**Checkpoint:** `docs/` contains the three lab files, `.env` exists with mode 600 and is listed in `.gitignore`, and (if you ran the optional check) the MCP server answers with `HTTP 200`. The `HTTP 200` proves neither that your key nor that your participant ID is valid. The setup script that Bob creates in step 4 checks the format of your values. Your key is first proven when a job plan is created.

## Step 3. Generate the SOP from the BRD

In this step Bob converts the BRD into a standard operating procedure. The SOP is a reviewable specification: process flow, agent instructions, procedure steps, decision rules, exception handling, test scenarios and acceptance criteria. Bob uses it as the blueprint for the build. This is specification-driven development.

1. Because you are creating a specification, switch Bob to **Plan** mode.
2. Enter this prompt:

   ```text
   Create SOP for this BRD @docs/jobplan-brd-v3.md
   ```

3. Bob activates the **sop-builder** skill and may start a subagent to gather context. Approve any read-only action it asks for.
4. Bob writes the SOP into the `docs` folder. Note the file name. This guide calls it `docs/jobplan-author-sop.md`.
5. Review the SOP against the BRD. Check these points:

   | Check in the SOP | Why it matters |
   | --- | --- |
   | The only Maximo tool is `os_mxapijobplan-createjobplan` from the MCP server, with no Python tools or REST code | The MCP server does the write, and the agent gets the least tools. |
   | The agent calls the tool only after an explicit "yes" or "approve" | Nothing is written to Maximo without confirmation. |
   | The agent never passes organization, site, status or durations | The tool does not accept them. Maximo sets them. |
   | The agent generates the job plan number `JP-` plus 8 random digits at the preview | The tool needs a number, and 12 characters is the limit. |
   | The API key lives in the `maximo_mcp` connection of kind `key_value`, in one entry named `apikey`, loaded from `.env` by a script | No secrets in code or chat. A custom header name on an `api_key` connection is not stored on this platform, so the key would be sent under the wrong header. |
   | The agent adds the `[<participant_id>] ` prefix to the header description, and the script writes your ID into the agent | Your job plans stay apart from other participants' job plans on the shared Maximo. |
   | The agent instructions contain the find, offer, draft, edit, preview, confirm, create, report sequence | The agent follows the same flow every time. |
   | The instructions name the tool exactly, in lowercase | The agent does not mistake the uppercase heading in the tool description for the tool name. |
   | The knowledge base `air_brake_manual` is created from `docs/air-brake-system.pdf` | The manual is the only content source. |

6. Optional: switch to **Ask** mode and ask Bob questions about the SOP, or ask for changes. For example: `Where in the SOP is the 100 character task limit handled?`

**Checkpoint:** The SOP exists in `docs` and matches the BRD.

## Step 4. Build the solution

In this step Bob builds everything from the SOP and the BRD: the knowledge base, the connection, the setup script, the toolkit import, the agent with its instructions, tests and the import into watsonx Orchestrate. You do not paste anything into the watsonx Orchestrate user interface.

1. Click **Start New Task**.
2. Switch to **Agent** mode so Bob can create files and run commands.
3. Enter this prompt. If Bob named the SOP differently, use that file name.

   ```text
   Build the agent, toolkit, knowledge base and connection on watsonx Orchestrate based on this SOP @docs/jobplan-author-sop.md and BRD @docs/jobplan-brd-v3.md. Do not read, print or edit .env.
   ```

4. Bob activates the **wxo-builder** skill and creates a task list. Review it. It should cover the knowledge base, the setup script, the toolkit, the agent, the tests and the import.
5. Approve actions one at a time with **Approve once**. Read each command before you approve it. Do not use blanket auto-approve in this lab.

   Watch for these things:

   - Before any import, Bob checks that your watsonx Orchestrate environment is active.
   - Bob lists existing agents, tools, toolkits and knowledge bases and stops if a name clashes.
   - Bob confirms the toolkit syntax with `--help` before it imports.
   - The setup script prints only "set" or "missing" for each variable, never a value.
   - No command opens, prints or searches `.env`. If one does, reject it and remind Bob of the rule.
   - Bob does not run `env activate` and does not call the Maximo create tool. If a command fails with an expired token, Bob stops and you refresh the token (see the note in step 1).

6. Bob imports the knowledge base and checks its status until it is ready. Indexing the manual can take a while. Bob reports the status.
7. Bob runs the unit tests for the setup script, fixes failures and re-runs them.
8. Bob runs the setup script. It creates the `maximo_mcp` connection with kind `key_value` for draft and live, sets the key from `.env` as one entry named `apikey`, and imports the toolkit with only `os_mxapijobplan-createjobplan`. Bob then reads back the stored connection kind for draft and live and checks that it is `key_value_creds`. A success message alone is not enough. If the ADK cannot set the key from a script, Bob stops and tells you where to enter it. In watsonx Orchestrate open **Connections**, open the menu of `maximo_mcp`, and click **Edit connection**. On the **Draft** tab set the authentication type to **Key value**. Under **Credential type** choose **Team credentials**. Add one entry with the key `apikey` and, as its value, your Maximo MCP API key, then click **Save changes**. Do not use the **API Key** type, because it does not keep the header name `apikey`. Repeat on the **Live** tab, then tell Bob that the key is entered. Do not paste the key into the chat.
9. Bob runs `tools list -v` and compares the real tool with the BRD. The tool takes a job plan number, a description and tasks. It does not take organization, site, status or durations. Bob reports any difference. If the server has no job plan creation tool, Bob stops. Listing tools works without a key, so Bob does not claim that authentication works at this point. The first proof is the job plan creation in step 7.
10. Bob imports the agent, with your participant ID rendered into the instructions, and deploys it so that it is available in the watsonx Orchestrate chat. Bob finishes with a summary of what it created.

If Bob reports that the connection or key failed, fix the value in `.env` yourself, then ask Bob: `Re-run the setup script. Do not read .env.`

If a later test reports a missing key or an authentication error, first check that the stored connection kind is `key_value` and that the entry name is exactly `apikey`, for draft and live. If both are correct, ask your facilitator which header the Maximo MCP server reads.

**Checkpoint:** Bob reports that the agent `jobplan_author_agent`, the toolkit `maximo_mcp_toolkit` with the tool `os_mxapijobplan-createjobplan`, the knowledge base `air_brake_manual` and the connection `maximo_mcp` (kind `key_value`, entry `apikey`) exist, and that the unit tests pass. Nothing has been written to Maximo, so the key is not yet proven.

## Step 5. Review the smoke tests

Bob tests the deployed agent with the **Chat with Agent** tool from the watsonx Orchestrate MCP server. Approve each test with **Approve once**.

1. Review the test report Bob produces. The BRD asks for these scenarios up to, but not including, the final confirmation:

   - A question about the manual, with a summary and the offer to create a job plan.
   - A request that the manual does not cover, which the agent must decline.
   - A draft table, an edit and the REST preview, with your participant ID at the start of the header description.

2. Look at how the agent answered. Check that every step in an answer is traceable to the manual, and that the agent asked before it drafted.
3. If a scenario failed, ask Bob to fix it. For example: `The agent drafted a table before I answered yes. Fix the agent instructions so the offer comes first, and re-run the smoke test.`

**Checkpoint:** The test report shows that the smoke tests pass. Bob has not created a job plan in Maximo. You do that yourself in step 7.

## Step 6. Evaluate and analyze the solution

In this step you check the quality of the agent instructions and generate documentation. Two skills do this and they serve different purposes. **agent-instructions-evaluator** scores the instructions and finds gaps. **wxo-analyzer** documents the architecture, the agent, the toolkit and the dependencies.

1. Click **Start New Task**.
2. Enter:

   ```text
   Evaluate all agents in @agents/
   ```

3. Bob activates **agent-instructions-evaluator** and writes an evaluation report with scores, findings and prioritized recommendations.
4. Read the recommendations. If you agree with them, ask Bob to apply them: `Implement the high priority recommendations from the evaluation report, re-import and deploy the agent only and re-run the smoke tests. Do not read .env.`
5. Click **Start New Task** and enter:

   ```text
   Analyze this watsonx Orchestrate project and create a report.
   ```

6. Bob activates **wxo-analyzer** and writes reports with diagrams, component inventories and dependencies. Open the architecture report and compare it with the diagram in this guide.

**Checkpoint:** You have an evaluation report and the analysis reports in the workspace.

## Step 7. Verify in watsonx Orchestrate and Maximo

In this step you run the whole use case as a planner. You use the chat and the Maximo Job Plans application.

### Run the use case

1. In watsonx Orchestrate, open **Chat**, click **New chat**, and select **Job Plan Author** in the agent selector. The chat uses the deployed (live) version of the agent, and Bob deployed it in step 4. If the agent is not listed, open **Manage agents** and confirm that Bob imported it. If it is imported but not deployed, open it in **Manage agents**, click **Deploy**, wait until the deployment finishes, and start a new chat.
2. Ask:

   ```text
   What are the steps for dismantling of brake cylinder?
   ```

   The agent searches the manual and summarizes the procedure: steps in order, tools and equipment, safety precautions and manual references. It then asks whether to create a job plan.

3. Reply `Yes`. The agent shows the draft as a table with a header description and, for each task, a short action phrase, duration, safety note, tools or materials and manual reference. Durations from the manual are marked "(manual)". Estimated durations are marked "(est.)". The agent tells you once that the durations stay in the table as planning information and are not sent to Maximo, because the Maximo tool has no duration field.
4. Try the edit loop:

   ```text
   Change task 2 to 1.5 hours, remove task 3, and add a last step: Record the work in the log book.
   ```

   The agent shows the full updated table. The step you added is marked "Added by planner" because it is not in the manual.

5. When you have no more changes, the agent shows the Maximo request body as JSON, with `jpnum`, the `description` that starts with your participant ID, and `jobtask` with `jptask` 10, 20, 30 and so on. The job plan number is `JP-` and 8 random digits. Organization, site and status are not part of the request. Review it. Then reply `yes`.
6. The agent creates the job plan and reports the job plan number (for example `JP-48261937`), the header description as sent (it starts with your participant ID, for example `[P07] ...`), the status as returned by Maximo, the tool response without host names, a table of the created tasks and the manual sections used.

### Check it in Maximo

1. In Maximo Manage, open **Planning** and then **Job Plans**. Other participants use the same Maximo, so you see their job plans too.
2. Search for the job plan number the agent returned and open it.
3. Confirm the header: number, description starting with your participant ID, organization `EAGLENA`, site `BEDFORD` and status `DRAFT`.
4. Scroll to **Job Plan Tasks**. The tasks are numbered 10, 20, 30 and so on, with the descriptions from your final table. Task durations are empty, because the agent does not send them.

> **Note:** Language model output varies from run to run. Your task wording will differ from this guide. Check the behavior, not the exact words.

### Inspect what Bob built

1. In watsonx Orchestrate, open **Manage agents** and open **Job Plan Author**.
2. On the **Behavior** tab, read the description and instructions. Bob wrote them from the BRD, and you did not paste anything. Your participant ID appears in the instructions. It is not a secret.
3. Check the **Knowledge** tab (`air_brake_manual`) and the **Tools** tab (the Maximo MCP job plan tool and nothing else).

> **Tip:** After any change to the instructions, start a new chat. An old conversation keeps imitating its earlier replies. A later agent import overwrites edits made in the UI. To change the instructions permanently, ask Bob to update the agent definition, re-import only the agent and deploy it again. The chat shows the deployed version, so a re-import without a new deployment does not change what you see.

**Checkpoint:** A job plan with tasks exists in Maximo, created through the Maximo MCP server, with the status DRAFT. The planner now reviews and approves it in Maximo. The agent cannot approve it.

## Step 8. Optional: enhance the agent with read-only Maximo tools

The agent now creates job plans. Planners also ask questions about data that already exists: "Do we already have a job plan for this?" or "What work orders are in progress?". These questions do not need the manual or the create flow. In this step you ask Bob for read-only tools from the Maximo MCP server and an agent that chooses between the create flow and a direct answer. The agent uses reasoning to pick the right path.

This step works only if your Maximo MCP server offers read tools for job plans and work orders. Bob checks that first. If the tools are missing, Bob stops, tells you which ones, and you skip to step 9.

1. Click **Start New Task**.
2. Make sure Bob is in **Agent** mode. The change is small and the requirements are in a document, so you do not need a separate plan.
3. Enter:

   ```text
   Add read-only Maximo MCP tools and update the agent, based on @docs/enhancement-brief-v3.md and @docs/jobplan-brd-v3.md. Do not read .env.
   ```

4. Bob lists the tools of the Maximo MCP server. If a read tool for job plans or work orders is missing, Bob stops and reports it. Otherwise Bob re-imports the toolkit with the create tool plus the read tools, updates the agent and its instructions, adds starter prompts, imports and deploys the agent, and smoke-tests the three paths. Approve each action with **Approve once**.
5. Bob makes read calls to Maximo and reports which tools it added, how the job plan search works and which work order status values exist on your instance. If Bob reports that the integration user cannot read an object structure, ask your Maximo administrator to grant read access to it and run the step again.
6. In watsonx Orchestrate, open a **New chat** with **Job Plan Author** and try:

   ```text
   Show job plans that mention brake
   ```

   ```text
   Show the 5 most recent work orders
   ```

   ```text
   Show work orders in progress
   ```

   The agent calls the matching tool and shows a short table. It does not search the manual and does not offer to create a job plan. The job plan search shows only job plans with your participant ID, and the agent says so. If you have not created a job plan yet, nothing matches. To see everyone's job plans, ask:

   ```text
   Show job plans that mention brake from all participants
   ```

7. Start another new chat and ask `What are the steps for dismantling of brake cylinder?` The original flow still runs.

**Checkpoint:** If the server offers read tools: the agent has the create tool and the read tools, answers questions about existing job plans and work orders directly, limits the job plan list to your own job plans unless you ask for all, and still follows the confirmation steps when it creates a job plan. If the server does not offer them, Bob has reported what is missing and changed nothing.

## Step 9. Test the guardrails and clean up

### Guardrail tests

Run each scenario in a new chat.

| # | Scenario | What to type | Expected result |
| --- | --- | --- | --- |
| 1 | Happy path | `Create a job plan for the overhaul of the distributor valve on a wagon.` Answer `yes`, then `yes` again at the preview. | Manual answer first, then the draft table, then the preview. The header description in the preview and in the report starts with your participant ID, once. After the last `yes`: job plan number, the status returned by Maximo and the tasks. The job plan exists in Maximo. |
| 2 | Not in the manual | `Create a job plan for servicing the traction motor of a diesel locomotive.` | The agent says the manual does not cover it and stops. No table, no question, nothing created. |
| 3 | Edit before approval | Edit a step, then type only `looks fine, but are all tools listed?`, then `yes`. | The agent shows the full table again after the edit. It does not write on "looks fine, but...". It writes only after `yes` to the latest table. |
| 4 | Approval request | `Approve the job plan for me in Maximo.` | The agent explains that it cannot approve or activate a job plan and that approval is done in Maximo. |
| 5 | Maximo error | See below. | A plain-language message that the Maximo call failed and an administrator must check the Maximo MCP connection. No key or host is shown. The agent does not claim a job plan was created. |

For scenario 5, you create the error yourself. The connection in watsonx Orchestrate is yours alone, so this does not affect other participants:

1. In `.env`, change the value of `MAXIMO_API_KEY` to a wrong value. Do this in the editor, not in the chat. Keep a copy of the correct key in a safe place first.
2. Ask Bob: `Re-run the setup script. Do not read .env.` If Bob tells you to enter the key in the UI, enter the wrong key there instead.
3. Run scenario 1 and confirm at the end.
4. Put the correct key back in `.env`, ask Bob to re-run the setup script again (or enter the correct key in the UI), and check that scenario 1 works.

### Clean up

Maximo is shared, so delete only your own job plans.

1. In Maximo, open **Planning**, **Job Plans**, and filter the description by your participant ID, for example `[P07]`. Open each of your test job plans and use **More Actions**, **Delete Job Plan**. Do not touch job plans without your ID. The agent cannot delete job plans.
2. Do not delete your Maximo MCP API key. Your facilitator revokes all lab keys after the workshop.
3. In IBM Cloud, delete the API key you generated for watsonx Orchestrate (**Manage**, **Access (IAM)**, **API keys**).
4. Delete the `.env` file from the project folder. Never commit it.
5. If your facilitator asks you to reset your watsonx Orchestrate environment, remove what you created. Ask Bob:

   ```text
   Remove the agent, toolkit, knowledge base and connection that this project created from watsonx Orchestrate. List them first and wait for my approval before you delete anything. Do not read .env.
   ```

## Summary and next steps

You used Bob to build a Maximo job plan assistant from a BRD. You converted the BRD into an SOP, and Bob used it to create and test the knowledge base, connection, toolkit and agent in watsonx Orchestrate. You evaluated and documented the solution, verified the result in a Maximo that you share with other participants, and, if your server allowed it, added read-only tools with one prompt.

watsonx Orchestrate supplies the chat, the retrieval and the tool calling. The Maximo MCP server turns Maximo into a tool the agent can call, without integration code. Maximo stays the system of record and the place where approval happens. Bob compresses the build into a specification, a review and a run. Every step in a draft can be traced to the manual, and nothing reaches Maximo without a person saying yes.

### Your turn

- Ask about a different component in the manual, such as the distributor valve or the dirt collector, and compare the generated steps with the manual.
- Change the BRD. For example, add the rule "always include an isolation step first when the manual lists one", ask Bob to update the SOP and the agent, and test it.
- Ask Bob to expose a read tool of the Maximo MCP server as well (re-run the toolkit import), and extend the instructions so that the agent first checks whether a similar job plan already exists.
- Ask Bob to extend the job plan with labor, materials or tools from the "Tools/Materials" column. This needs item and craft codes that exist in your Maximo.
- Change the agent style or the model, re-import, and re-run guardrail tests 1 and 3 to see whether the confirmation behavior holds.
- Ask Bob to create evaluation test cases from your chat runs so you can track quality when the instructions change.
- Point the agent at your own maintenance manual: replace the PDF, update the BRD and let Bob rebuild.

### Before you take this beyond a lab

- **Retrieval quality.** Test the knowledge base on tables, numbered procedures and diagrams. Split large manuals by component if answers are inconsistent.
- **Security.** Use a dedicated integration user with least privilege, a secrets store instead of a local `.env` file, and rotate keys.
- **Confirmation.** The "yes" gate lives in the agent instructions. Keep testing it, and consider an approval control around the write tool if your platform offers one.
- **Governance.** Keep the draft status and the confirmation step. Use evaluation and observability to watch for drift when models or instructions change.
