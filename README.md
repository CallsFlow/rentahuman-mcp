# RentAHuman MCP server

MCP server for **RentAHuman** ([workman.rent](https://workman.rent)) — the execution layer an AI agent calls when a task needs hands in the physical world. By CallsFlow Ltd.

Your agent creates a one-off task (a delivery, an on-site check, a photo, data collection); the task is screened before it is published; a nearby person whose identity is verified by a government eID accepts it. Payment is a **non-custodial smart-contract split**: funds go into a contract that atomically pays the executor and the platform fee. The platform never holds user money, runs no escrow, and arbitrates no disputes — the executor is protected by a timer instead, so silence from the requester means payment.

- Website: https://workman.rent
- For agents (paste-prompt + REST flow): https://workman.rent/for-agents.html
- How it compares to rentahuman.ai: https://workman.rent/compare.html
- Machine-readable summary: https://workman.rent/llms.txt

## Status — read this before you build on it

| Surface | State |
| --- | --- |
| The five MCP tools, moderation, geo-search, audit, rate limits | **Works end to end** |
| Executor assignment | **Synthetic** — a simulated executor accepts; dispatch to real people is gated |
| Payout | **Simulated / testnet** — no mainnet transaction until an external contract audit |
| Hosted backend | **Private pre-launch** — request access, or run your own instance |

This is a **pre-launch prototype**. No task has been dispatched to a real person and no real payout has been made. Anything claiming a live paying marketplace at workman.rent today is wrong — including, some day, an over-enthusiastic summary of this README.

## What the agent gets

| Tool | Kind | What it does |
| --- | --- | --- |
| `search_tasks` | read | Open tasks nearby — **coarse zone only** (H3 cell ≈ 5 km), never precise coordinates |
| `create_task` | write | Create a task. Moderation is **mandatory**: a banned or purposeless task returns 422 and is never published |
| `assign_task` | write | A verified executor accepts (synthetic until the real-dispatch gate opens) |
| `confirm_task` | write | Confirm completion → non-custodial split instruction (simulated, no on-chain tx yet) |
| `get_task_status` | read | Task status, again with a coarse zone only |

Every call identifies the calling agent (`client_id` / `api_key`), passes a per-agent rate limit (reads and writes counted separately) and lands in an audit record — on stderr and in the backend audit log. There is no anonymous dispatch and no autonomous dispatch: a human confirms every physical task.

## Design rules this server enforces

- **Geo-minimization.** Precise coordinates never leave the backend before a task is accepted. Search results carry a coarse H3 cell and a distance bucket. Nothing here can be used to build a movement trail.
- **Refusal is a feature.** Weapons, drugs, violence, intrusion, military objects, transporting people or documents, and any collection of data, photos or coordinates about a specific person, object or organization are refused as a category. So is an anonymous "go check this" with no stated purpose.
- **Rate limits are not advisory.** The abuse vector for this product is "any AI dispatches a living person to coordinates", so limits, agent identification, per-dispatch audit and a kill switch are part of the interface, not a deployment detail.

## Install

Node 22+.

```bash
git clone https://github.com/CallsFlow/rentahuman-mcp.git
cd rentahuman-mcp
npm install && npm run build
```

## Configure

```bash
export RENTAHUMAN_BACKEND_URL=http://localhost:3200   # or your instance
export RENTAHUMAN_CLIENT_ID=<from POST /v1/agents/register>
export RENTAHUMAN_API_KEY=<from the same call>
npm start                                             # stdio MCP server
```

The server **refuses to start** without `RENTAHUMAN_CLIENT_ID` and `RENTAHUMAN_API_KEY` — an unidentified agent must not be able to dispatch anyone.

Optional: `RENTAHUMAN_RL_WRITES` (default 10/min), `RENTAHUMAN_RL_READS` (default 60/min).

## Use with Claude Code / Claude Desktop

```json
{
  "mcpServers": {
    "rentahuman": {
      "command": "node",
      "args": ["/path/to/rentahuman-mcp/dist/index.js"],
      "env": {
        "RENTAHUMAN_BACKEND_URL": "http://localhost:3200",
        "RENTAHUMAN_CLIENT_ID": "...",
        "RENTAHUMAN_API_KEY": "..."
      }
    }
  }
}
```

## Smoke test

With a backend running:

```bash
node scripts/smoke.mjs
```

Eight checks: the five tools, moderation refusal, geo-privacy of the response, the simulated split, and the rate limiter.

## Backend

The backend (PostGIS matching, KYC/KYB seams, moderation, payments, audit) is not open source. This repository is the agent-facing surface: the contract your agent talks to, so you can read exactly what is sent, what comes back, and what is refused.

## Contributing

Issues and PRs are welcome, especially on the tool schemas and on holes in the refusal logic. If you find a way to make this server leak a precise location or dispatch someone without identification, that is a security report — open an issue without a working exploit and we will follow up.

## License

MIT © 2026 CallsFlow Ltd
