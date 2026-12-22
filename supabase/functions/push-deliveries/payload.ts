export function parsePushPayload(input: unknown) {
  if (
    !input ||
    typeof input !== "object" ||
    !("event" in input) ||
    !("notification_id" in input)
  )
    throw Error("Invalid push");
  const { event, notification_id } = input;
  if (
    typeof notification_id !== "string" ||
    !/^[1-9]\d{0,18}$/.test(notification_id)
  )
    throw Error("Invalid push");
  if (event === "spare_available") {
    if (!("edition" in input) || !("code" in input))
      throw Error("Invalid push");
    const { edition, code } = input;
    if (
      typeof edition !== "string" ||
      !/^[a-z0-9][a-z0-9_-]*$/i.test(edition) ||
      typeof code !== "string" ||
      !code.trim() ||
      code.length > 100
    )
      throw Error("Invalid push");
    return { event, edition, code, notification_id };
  }
  if (!("trade_id" in input)) throw Error("Invalid push");
  const { trade_id } = input;
  if (
    typeof event !== "string" ||
    ![
      "proposed",
      "accepted",
      "cancel_requested",
      "reported",
      "completed",
      "expired",
    ].includes(event) ||
    typeof trade_id !== "string" ||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(trade_id)
  )
    throw Error("Invalid push");
  return { event, trade_id, notification_id };
}
