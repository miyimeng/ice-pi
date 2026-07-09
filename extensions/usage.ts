import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const USAGE_PROMPT = String.raw`Create a Pi usage report for all of my Pi sessions over the last 1, 7, 30, and 90 days.

Goal:
- Produce a clean Markdown table for each window: 1 day, 7 days, 30 days, 90 days.
- For each model in each window, show:
  - model/provider
  - assistant messages counted
  - input tokens
  - output tokens
  - cached input/read tokens
  - total tokens
  - price in USD
- Include a grand total row for each window.
- Use current model pricing from models.dev, not stale local assumptions.

Detailed steps:
1. Find all Pi session JSONL files under ~/.pi/agent/sessions recursively.
2. Use the filesystem timestamps and/or session/header/message timestamps to include sessions/messages from the last 1, 7, 30, and 90 days relative to now.
3. Parse every JSONL line safely. Ignore malformed lines, but mention if any were skipped.
4. Count only Pi assistant message entries that have model usage data. In Pi session files these are usually entries like:
   - { type: "message", message: { role: "assistant", provider, model, usage, ... } }
5. Group by a stable model key. Prefer provider + model from the record, for example "openai-codex/gpt-5.5". If only model is present, use that.
6. For each Pi assistant message with usage, add:
   - messages += 1
   - input tokens from usage.input or equivalent
   - output tokens from usage.output or equivalent
   - cached input/read tokens from usage.cacheRead or equivalent
   - total tokens from usage.totalTokens if present, otherwise input + output + cached input/read
7. Do not include a cached output/write column. Cached output tokens are not a normal billing field; only cached input/read tokens should be shown unless a future schema explicitly requires otherwise.
8. Fetch/read pricing from models.dev for each model without loading the entire https://models.dev/api.json response into the agent context. IMPORTANT: do not scrape or paste the raw full api.json payload into the conversation because it is very large and can exceed the context window. Instead, use a shell script to fetch/process it outside the conversation and print only the small matched pricing records needed for the models present in the sessions. For example, use curl with a normal browser user-agent and jq/python to filter provider/model keys locally, or use targeted web search snippets. Prefer exact provider/model matches, and document any fuzzy mapping assumptions.
9. If fetching https://models.dev/api.json directly returns 403, try a browser-like User-Agent header from the shell, or use targeted search/scrape pages. Still only emit the filtered pricing rows for relevant models, never the full API JSON.
10. Compute price from the token counts and models.dev rates. Be careful about units: most prices are per 1M tokens. Account for separate input, output, and cached read/input rates when models.dev provides them. If a rate is unavailable, use 0 for that component and add a note.
11. Present the result as concise Markdown:
   - One section per window: Last 1 day, Last 7 days, Last 30 days, Last 90 days
   - A table with columns: Model, Messages, Input, Output, Cached In, Total Tokens, Price
   - A total row at the bottom of each table
   - Format token counts with commas and USD with 4 decimal places unless larger amounts warrant 2 decimals.
12. Add a short "Pricing notes" section listing models.dev lookup date, unmatched models, assumptions, and skipped/invalid session lines if any.

Helpful implementation hint:
- It is fine to write a temporary script in /tmp or use node/python from the shell to parse ~/.pi/agent/sessions/**/*.jsonl.
- For models.dev pricing, prefer a script that downloads/parses/filter-matches outside agent context and prints only compact JSON or table rows for relevant models. Avoid tool calls that return the complete api.json markdown/content to the agent.
- Do not modify any session files.`;

export default function (pi: ExtensionAPI) {
  pi.registerCommand("usage", {
    description: "Ask the agent to summarize Pi usage and cost for the last 1, 7, 30, and 90 days",
    handler: async (_args, ctx) => {
      await ctx.waitForIdle();
      pi.sendUserMessage(USAGE_PROMPT);
    },
  });
}
