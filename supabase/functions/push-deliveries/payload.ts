export function parsePushPayload(input: unknown) {
  if (
    !input ||
    typeof input !== "object" ||
    !("event" in input) ||
    !("trade_id" in input) ||
    !("notification_id" in input)
  )
    throw Error("Invalid push");
  const { event, trade_id, notification_id } = input;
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
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(trade_id) ||
    typeof notification_id !== "string" ||
    !/^[1-9]\d{0,18}$/.test(notification_id)
  )
    throw Error("Invalid push");
  return { event, trade_id, notification_id };
}
