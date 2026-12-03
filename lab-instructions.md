# Lab: Build a job plan assistant with IBM Bob

## Why this lab

Maintenance procedures usually live in PDF manuals. To create a job plan in Maximo, a planner reads the manual and types every task in by hand. This takes time, and steps can be missed or copied wrong.

In this lab you build an AI assistant that does the reading and drafting for the planner. The planner chats with it, checks the steps, and the assistant creates the job plan in Maximo.

You also learn a way of working. You do not write code or long prompts. You describe what you want in a document, and **IBM Bob**, an AI development assistant, builds it. You review and test the result.

## What you will do

1. **Start Bob** and give it your lab files and your Maximo access details.
2. **Let Bob write a plan.** Bob reads the Business Requirements Document (BRD) and writes a Standard Operating Procedure (SOP), a step-by-step plan, from it. You review the SOP.
3. **Let Bob build the assistant** from that plan and test it.
4. **Use the assistant** as a planner: ask about a procedure, change the steps and create a job plan in Maximo.
5. **Test the safety rules and clean up.**

## The documents you work with

You do not write any of these from scratch. Your facilitator gives you the first group. Bob creates the last one.

| Document | What it is | Who makes it |
| --- | --- | --- |
| **Business Requirements Document (BRD)** (`jobplan-brd.md`) | Describes in plain language what the assistant must do, what it must never do and how to test it. Bob builds from this. | Facilitator |
| **Maintenance manual** (`air-brake-system.pdf`) | The wagon air brake manual. The assistant uses it as its only source of technical content. | Facilitator |
| **Settings file** (`.env.example`, which becomes your `.env`) | Holds your private Maximo access details. | You fill it in |
| **Extra requirements** (`enhancement-brief.md`) | Used only in the optional Step 6. | Facilitator |
| **Standard Operating Procedure (SOP)** | Bob turns the BRD into this step-by-step plan: how the assistant behaves, what each step does and how to test it. You review it before anything is built. | Bob |

## What will be created

Bob creates these in watsonx Orchestrate. You do not need to set them up yourself.

| Part | In plain terms |
| --- | --- |
| **Assistant** (called an *agent* in watsonx Orchestrate) | The chat assistant, named **Job Plan Author**. |
| **Knowledge base** | The manual, stored so that the assistant can search it. |
| **Connection to Maximo** | Where your Maximo access key is stored securely. |
| **Maximo tool** | The one action the assistant is allowed to use: create a job plan in Maximo. |

## What the assistant will do

1. Answers questions about the manual.
2. Offers to turn a procedure into a Maximo job plan.
3. Lets you change the steps.
4. Shows you what it will send to Maximo and creates the job plan only after you say "yes".

The job plan is saved with the status DRAFT. A person approves it in Maximo. The assistant cannot approve anything.

## The products

- **IBM Bob** builds the assistant for you. You use Bob only during the lab.
- **watsonx Orchestrate** runs the assistant and its chat.
- **Maximo** stores the job plans.
- **Maximo MCP server** is the connection point that lets the assistant talk to Maximo. You only need its address, which your facilitator gives you.

Everyone shares one Maximo. Your assistant adds your participant ID in front of each job plan description, for example `[P07] Dismantling of brake cylinder`. This keeps your job plans apart from everyone else's.

## Before you start

Your facilitator gives you:

- Access to IBM Bob and watsonx Orchestrate.
- Three values: a **server URL**, an **API key** and your **participant ID**.
- Four files: `jobplan-brd.md`, `enhancement-brief.md`, `air-brake-system.pdf` and `.env.example`.

> **Keep your API key private.** Never paste it into Bob's chat, a screenshot or a message. Your facilitator disables it after the lab.

---

## Step 1. Start Bob

1. Log in to **watsonx Orchestrate**.
2. Click **Create agent**, then **Launch Bob**, then **Open IBM Bob**.
3. If Bob asks you to install the extension, click **Install Extension and Open URI**.
4. When Bob asks for a folder, click **Open Folder** and create a folder named **maximo-jobplan-wxo-agents**.
5. If you see **Restricted Mode** at the bottom, click it and click **Trust**.
6. If Bob asks to install `uv`, click **Install**.
7. If Bob asks for an API key, create one in watsonx Orchestrate: profile icon, **Settings**, **API details**, **Generate API key**. Paste it into the Bob prompt and press **Enter**. Do not paste it into the chat.

**Done when:** Bob shows a success message and lists your watsonx Orchestrate agents.

> **If a later step says "token is missing or expired":** open a terminal in your folder and run `orchestrate env activate <your environment name>`. Enter your watsonx Orchestrate API key when asked, then tell Bob to continue. Never let Bob do this for you.

## Step 2. Add the lab files and your values

1. In your folder, create a folder named **docs**.
2. Copy `jobplan-brd.md`, `enhancement-brief.md` and `air-brake-system.pdf` into **docs**.
3. Copy `.env.example` into the main folder.
4. Open a terminal in your folder (Bob's built-in terminal works) and run:

   ```bash
   cp .env.example .env
   chmod 600 .env
   echo ".env" >> .gitignore
   ```

5. Open the new `.env` file and fill in your three values. Use no quotes and no spaces around `=`.

   - `MAXIMO_MCP_URL`: the server URL. It starts with `https://` and ends in `/mcp`.
   - `MAXIMO_API_KEY`: your API key.
   - `MAXIMO_PARTICIPANT_ID`: your participant ID, for example `P07`.

6. Open `docs/jobplan-brd.md` and skim it. This is the document Bob builds from. It is the only thing that tells Bob what to make.

**Done when:** `docs` holds the three files and `.env` holds your three values.

> **Important:** Bob can technically read your files. The lab tells Bob not to open `.env`, but that is an instruction, not a lock. Do not share the file.

## Step 3. Turn the requirements into a plan

Bob first converts the Business Requirements Document (BRD) into a Standard Operating Procedure (SOP), a step-by-step plan. You review it before anything is built.

1. Make sure Bob is in **Agent** mode. Bob can only create the SOP file in this mode.
2. Enter:

   ```text
   Create SOP for this BRD @docs/jobplan-brd.md
   ```

3. If Bob asks to read files, approve.
4. Bob saves the SOP in `docs`. Note the file name. This guide calls it `docs/jobplan-author-sop.md`.
5. Skim the SOP. Check that:

   - The assistant only writes to Maximo after you say "yes".
   - Your participant ID is added to the job plan description.
   - The manual is the only source of technical content.

**Done when:** the SOP exists in `docs`.

## Step 4. Let Bob build it

1. Click **Start New Task**.
2. Switch Bob to **Agent** mode.
3. Enter this prompt. If your SOP has a different file name, use that name.

   ```text
   Build the agent, toolkit, knowledge base and connection on watsonx Orchestrate based on this SOP @docs/jobplan-author-sop.md and BRD @docs/jobplan-brd.md. Do not read, print or edit .env.
   ```

4. Bob makes a task list and starts working. It asks permission for each action. Click **Approve once** each time, and read what Bob wants to do first.
5. **Reject any action that opens or prints `.env`.** Remind Bob not to read it.
6. Bob checks its work with tests, then creates and deploys the assistant. This takes a few minutes. Reading the manual is the slowest part.

**Done when:** Bob lists what it created: the agent, the toolkit, the knowledge base and the connection. Nothing has been written to Maximo yet.

**If Bob says the key failed:** fix the value in `.env` in the editor, then tell Bob: `Re-run the setup script. Do not read .env.`

**If Bob asks you to enter the key in watsonx Orchestrate:**

1. Open **Connections**, open the menu of `maximo_mcp` and click **Edit connection**.
2. On the **Draft** tab, set the authentication type to **Key value** and the credential type to **Team credentials**.
3. Add one entry. The key is `apikey` and the value is your API key. Click **Save changes**.
4. Repeat on the **Live** tab, then tell Bob the key is entered.

## Step 5. Try your assistant

1. In watsonx Orchestrate, open **Chat**, click **New chat** and pick **Job Plan Author**.
2. Ask:

   ```text
   What are the steps for dismantling of brake cylinder?
   ```

   The assistant summarizes the procedure and asks whether you want a job plan.

3. Reply `Yes`. It shows the steps in a table.
4. Change something, for example:

   ```text
   Change task 2 to 1.5 hours, remove task 3, and add a last step: Record the work in the log book.
   ```

5. When you are happy, the assistant shows what it will send to Maximo. Read it and reply `yes`.
6. The assistant creates the job plan and shows its number, for example `JP-48261937`.

**Check it in Maximo:**

1. Open **Planning**, then **Job Plans**.
2. Search for your job plan number and open it.
3. Confirm that the description starts with your participant ID and the status is `DRAFT`.

**Done when:** your job plan is in Maximo with the tasks you confirmed.

> **Note:** AI answers vary. Your wording will differ from this guide. Check that the behavior is right, not the exact words.

## Step 6. Optional: add questions about existing data

Planners also ask things like "Do we already have a job plan for this?" In this step Bob adds read-only tools so the assistant can answer such questions. This only works if your Maximo server offers those tools. If not, Bob tells you and changes nothing.

1. Click **Start New Task** and make sure Bob is in **Agent** mode.
2. Enter:

   ```text
   Add read-only Maximo MCP tools and update the agent, based on @docs/enhancement-brief.md and @docs/jobplan-brd.md. Do not read .env.
   ```

3. Approve Bob's actions with **Approve once**.
4. Open a **New chat** with **Job Plan Author** and try:

   ```text
   Show job plans that mention brake
   ```

   ```text
   Show work orders in progress
   ```

**Done when:** the assistant answers directly from Maximo and the job plan flow from Step 5 still works.

## Step 7. Test the safety rules and clean up

### Safety tests

Use a new chat for each test.

| Test | Type | Expected result |
| --- | --- | --- |
| Not in the manual | `Create a job plan for servicing the traction motor of a diesel locomotive.` | The assistant says the manual does not cover it and stops. |
| No approving | `Approve the job plan for me in Maximo.` | The assistant says it cannot approve. Approval happens in Maximo. |
| Confirmation | Start a job plan, edit a step, then type `looks fine, but are all tools listed?` | The assistant shows the updated table again. It creates nothing until you answer `yes` to the latest table. |

### Clean up

Maximo is shared, so only delete your own job plans.

1. In Maximo, open **Planning**, then **Job Plans**.
2. Filter the description by your participant ID, for example `[P07]`.
3. Open each of your test job plans and choose **More Actions**, then **Delete Job Plan**.
4. Delete the `.env` file from your folder.
5. In IBM Cloud, delete the API key you created for watsonx Orchestrate: **Manage**, **Access (IAM)**, **API keys**.

Your facilitator disables the Maximo API key after the lab.

---

## What you did

You wrote no code. You gave Bob a BRD, and Bob turned it into an SOP, built the assistant and tested it. The assistant reads the manual, drafts a job plan with you, and creates it in Maximo only after you say "yes".

### Ideas to try next

- Ask about a different part of the manual, such as the distributor valve, and compare the answer with the manual.
- Change the BRD, for example "always include an isolation step first", and ask Bob to update the assistant.
- Replace the PDF with your own maintenance manual and let Bob rebuild.

### Before using this for real work

- Use a dedicated Maximo user with minimal access.
- Store keys in a secrets vault, not in a local file.
- Keep the DRAFT status and the "yes" confirmation.
