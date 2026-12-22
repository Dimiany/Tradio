/**
 * The one-time token from a password reset link (#reset/<token>), or null when
 * the address carries none or something that cannot be one. Auth checks it.
 */
export function resetToken(param: string | undefined) {
  return param && /^[\w-]{16,128}$/.test(param) ? param : null;
}

/** Errors of the reset form, as copy keys. */
export function resetFailure(
  error: unknown,
):
  | "expired"
  | "samePassword"
  | "weakPassword"
  | "rateLimit"
  | "offline"
  | "failure" {
  if (!error || typeof error !== "object") return "failure";
  const status = "status" in error ? error.status : undefined;
  const code = "code" in error ? error.code : undefined;
  if (code === "same_password") return "samePassword";
  if (code === "weak_password") return "weakPassword";
  if (status === 429) return "rateLimit";
  if (code === "otp_expired" || code === "reset_link_invalid") return "expired";
  if (
    status === 0 ||
    (status === undefined &&
      "name" in error &&
      error.name === "AuthRetryableFetchError")
  )
    return "offline";
  return "failure";
}
