# Phase 4 — AI integration

**Status: PARTIALLY COMPLETED** — architecture, endpoints, plan gating, validation, UI and tests
are complete; live model calls cannot be verified because no `AI_API_KEY` is provisioned.

## Architecture

`apps/api/src/lib/ai.ts`
- `aiConfig(env)` resolves `{ baseUrl, model, key }` for `openai`, `groq`, `openrouter`, `deepseek`,
  `mistral`; `AI_BASE_URL` overrides the base URL for any OpenAI-compatible endpoint; `AI_MODEL`
  overrides the default model. Missing key → `null`, so the feature degrades instead of faking output.
- `generateJson(env, { system, prompt, schema })` calls `/chat/completions` with
  `response_format: { type: "json_object" }`, 30 s timeout, and validates the parsed JSON with the
  zod schema it is given. Errors come back as `{ ok: false, message }` — never a fabricated result.

`apps/api/src/routes/ai.ts` — mounted at `/api/ai`, every route:
1. requires a bearer token (global middleware),
2. calls `requireMember(workspace_id)` so only workspace members can ask,
3. checks `workspace_plan(workspace_id)` and returns `402 plan_required` on the Free plan,
4. returns `503 ai_not_configured` when no key is present,
5. validates the body with zod before any provider call.

### Endpoints
| Route | Purpose | Model output (validated) |
| --- | --- | --- |
| `POST /api/ai/tasks` | Task generator from a project brief | `{ tasks: [{ title, description, priority, due_date, estimated_hours }] }` |
| `POST /api/ai/workload` | Workload balance analysis | `{ summary, imbalances[], suggestions[{ task_id, suggested_assignee_id, reason }] }` — ids are filtered against the real roster/task list before returning |
| `POST /api/ai/summary` | Project health summary | `{ summary, bottlenecks[], recommendations[] }` plus server-computed `overdue_task_ids` |

Prompts are built from real rows (project, existing task titles, roster, open tasks, deadlines), so
the model never invents the context, only the suggestion.

## UI
- `features/ai/AiTaskGenerator.tsx` — dialog on the project board: prompt + count → suggestions are
  editable (title, priority, due date) and removable, then created one by one through the normal
  task API. Partial failures stop and report how many were saved.
- `features/ai/AiInsights.tsx` — card on the workspace overview with “Balance workload” and
  “Summarise progress”; renders imbalances, bottlenecks and recommendations, and surfaces the
  `plan_required` / `ai_not_configured` messages verbatim.
- Loading, error and empty states are implemented in both components.

## Verification
- `apps/api/src/lib/ai.test.ts` → provider resolution, prompt/JSON-mode request shape, malformed
  JSON rejection, schema-mismatch rejection, provider 401 handling, network failure, missing key.
- `pnpm --filter @teamsync/api test` → 28/28 (AI suite included).
- Web typecheck / lint / build clean; `AiInsights` and `AiTaskGenerator` are lazy-loaded with their
  pages.

## Required to go live
```
AI_PROVIDER=openai        # openai | groq | openrouter | deepseek | mistral | any OpenAI-compatible
AI_API_KEY=<secret>       # wrangler secret put AI_API_KEY
AI_MODEL=                 # optional, provider default otherwise
AI_BASE_URL=              # optional, e.g. https://api.groq.com/openai/v1
```
AI features additionally require the workspace to be on Pro or Organization, which is gated in the
API *and* backed by the `plan_limits` table in the database.
