type Storage = {
  sql: {
    exec(
      query: string,
      ...args: string[]
    ): {
      toArray(): { count?: number }[];
    };
  };
  transactionSync<T>(work: () => T): T;
};
type Env = {
  COLLECTOR_AGENT_BUDGET_TOKEN?: string;
  BUDGET: {
    getByName(name: string): { fetch(request: Request): Promise<Response> };
  };
};

const response = (status: number) => new Response(null, { status });
const encoder = new TextEncoder();

// Compare digests, so neither the length nor the content of the token leaks
// through response timing.
async function authorized(header: string | null, token: string) {
  const [given, expected] = await Promise.all(
    [header ?? "", "Bearer " + token].map((value) =>
      crypto.subtle.digest("SHA-256", encoder.encode(value)),
    ),
  );
  const a = new Uint8Array(given!);
  const b = new Uint8Array(expected!);
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i]! ^ b[i]!;
  return difference === 0;
}
const subjectFormat = /^[\da-f]{64}$/;

export default {
  async fetch(request: Request, env: Env) {
    if (request.method !== "POST") return response(405);
    if (
      !env.COLLECTOR_AGENT_BUDGET_TOKEN ||
      !(await authorized(
        request.headers.get("Authorization"),
        env.COLLECTOR_AGENT_BUDGET_TOKEN,
      ))
    )
      return response(403);
    return env.BUDGET.getByName("global").fetch(request);
  },
};

// No collector data, prompts or replies are stored here. The owner counter
// expires on the next UTC day's reservation, and the shared counter at month end.
export class CollectorAgentBudget {
  constructor(private readonly state: { storage: Storage }) {}

  async fetch(request: Request) {
    const body: unknown = await request.json().catch(() => null);
    const subject =
      body && typeof body === "object" && "subject" in body && body.subject;
    if (typeof subject !== "string" || !subjectFormat.test(subject))
      return response(400);

    const day = new Date().toISOString().slice(0, 10);
    const month = day.slice(0, 7);
    const storage = this.state.storage;
    const sql = storage.sql;
    sql.exec(
      "create table if not exists counters (period text, subject text, count integer not null, primary key(period, subject))",
    );
    const accepted = storage.transactionSync(() => {
      sql.exec(
        "delete from counters where period < ? and period <> ?",
        day,
        month,
      );
      const limits = [
        { period: day, subject, maximum: 60 },
        { period: day, subject: "all", maximum: 200 },
        { period: month, subject: "all", maximum: 2000 },
      ];
      for (const { period, subject, maximum } of limits) {
        const row = sql
          .exec(
            "select count from counters where period = ? and subject = ?",
            period,
            subject,
          )
          .toArray()[0];
        if ((row?.count ?? 0) >= maximum) return false;
      }
      for (const { period, subject } of limits) {
        sql.exec(
          "insert into counters values (?, ?, 1) on conflict(period, subject) do update set count = count + 1",
          period,
          subject,
        );
      }
      return true;
    });
    return response(accepted ? 204 : 429);
  }
}
