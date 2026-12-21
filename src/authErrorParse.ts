// Only return local copy keys. Never show a server message or confirm registration.
export function parseAuthError(error: unknown) {
  if (!error || typeof error !== "object") return "failure";
  const status = "status" in error ? error.status : undefined;
  const name = "name" in error ? error.name : undefined;
  if (status === 429) return "rateLimit";
  // Auth also uses this name for HTTP 5xx responses.
  if (
    status === 0 ||
    (status === undefined && name === "AuthRetryableFetchError")
  )
    return "offline";
  switch ("code" in error ? error.code : undefined) {
    case "invalid_credentials":
      return "credentials";
    case "email_not_confirmed":
      return "unconfirmed";
    case "otp_expired":
      return "code";
    case "weak_password":
      return "weakPassword";
    case "email_address_invalid":
      return "email";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "rateLimit";
    default:
      return "failure";
  }
}
