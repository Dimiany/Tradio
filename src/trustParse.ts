export type Trust = {
  tier: "new" | "trusted" | "top";
  completedTrades: number;
  completionRate: number | null;
  replyRate: number | null;
};

const rate = (n: unknown): n is number | null =>
  n === null ||
  (typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 100);

// Older servers omit these fields. Never infer a badge on the client.
export function parseTrust(value: unknown): Trust | undefined {
  if (!value || typeof value !== "object") return;
  const { tier, completedTrades, completionRate, replyRate } = value as Record<
    string,
    unknown
  >;
  if (
    (tier !== "new" && tier !== "trusted" && tier !== "top") ||
    typeof completedTrades !== "number" ||
    !Number.isSafeInteger(completedTrades) ||
    completedTrades < 0 ||
    !rate(completionRate) ||
    !rate(replyRate)
  )
    return;
  return { tier, completedTrades, completionRate, replyRate };
}
