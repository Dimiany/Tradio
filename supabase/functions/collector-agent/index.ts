import { createCollectorAgent } from "./handler.ts";

const env = (name: string) => Deno.env.get(name) ?? "";
Deno.serve(
  createCollectorAgent({
    supabaseUrl: env("SUPABASE_URL").replace(/\/$/, ""),
    publishableKey: env("SUPABASE_PUBLISHABLE_KEY") || env("SUPABASE_ANON_KEY"),
    pilotOwner: env("COLLECTOR_AGENT_OWNER_ID"),
    cloudflareAccount: env("CF_ACCOUNT_ID"),
    cloudflareToken: env("CF_API_TOKEN"),
    budgetUrl: env("COLLECTOR_AGENT_BUDGET_URL"),
    budgetToken: env("COLLECTOR_AGENT_BUDGET_TOKEN"),
    subjectKey: env("COLLECTOR_AGENT_SUBJECT_KEY"),
  }),
);
