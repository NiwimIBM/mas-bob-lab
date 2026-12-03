# Maximo job plan agent lab with IBM Bob

A hands-on lab for IBM Maximo Application Suite partners. You use IBM Bob to turn a business requirements definition (BRD) into a working IBM watsonx Orchestrate agent. The agent reads a maintenance manual and creates job plans in Maximo Manage through the Maximo MCP server.

You describe what you want in documents. Bob does the building.

## Contents

| Path | Description |
| --- | --- |
| [`lab-guide.md`](lab-guide.md) | Full lab guide with prerequisites, architecture and all steps. |
| [`lab-instructions.md`](lab-instructions.md) | Simplified lab instructions for participants. |
| [`docs/jobplan-brd.md`](docs/jobplan-brd.md) | Business requirements document that Bob builds from. |
| [`docs/air-brake-system.pdf`](docs/air-brake-system.pdf) | Maintenance manual used as the knowledge base. |
| [`docs/enhancement-brief.md`](docs/enhancement-brief.md) | Extra requirements for the optional enhancement step. |
| [`.env.example`](.env.example) | Template for your private Maximo settings. |
| [`site/`](site/) | Static GitHub Pages site for the lab. |

## What you build

| Component | Name |
| --- | --- |
| Agent | `jobplan_author_agent` (Job Plan Author) |
| Knowledge base | `air_brake_manual` |
| MCP toolkit | `maximo_mcp_toolkit` (tool `os_mxapijobplan-createjobplan`) |
| Connection | `maximo_mcp` |

## Getting started

1. Read [`lab-instructions.md`](lab-instructions.md) for an overview, or [`lab-guide.md`](lab-guide.md) for the full detail.
2. Copy `.env.example` to `.env` and fill in the values from your facilitator:
   - `MAXIMO_MCP_URL`
   - `MAXIMO_API_KEY`
   - `MAXIMO_PARTICIPANT_ID`
3. Start Bob and follow the steps, for example `Create SOP for this BRD @docs/jobplan-brd.md`.

Edit `.env` yourself in the editor. Never paste its values into Bob or any chat. The file is git-ignored.

## Prerequisites

See the Prerequisites section in [`lab-guide.md`](lab-guide.md). You need access to IBM Bob, a watsonx Orchestrate environment and the shared lab Maximo.

## Related

- [Build AI agents from business requirements with IBM Bob and watsonx Orchestrate](https://developer.ibm.com/tutorials/build-ai-agents-business-requirements-bob-watsonx-orchestrate/)
