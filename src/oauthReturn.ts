/**
 * A cancelled or failed OAuth sign-in returns with error parameters in the
 * query or, for some errors, in the fragment. Returns whether there was one and
 * the address without it. Other query parameters and app hash routes are kept.
 */
export function stripOAuthError(
  path: string,
  search: string,
  hash: string,
): { failed: boolean; address: string } {
  const query = new URLSearchParams(search);
  const inQuery = query.has("error") || query.has("error_description");
  const inHash = /^#(.*&)?error(_description)?=/.test(hash);
  if (!inQuery && !inHash) return { failed: false, address: "" };
  for (const name of ["error", "error_code", "error_description"])
    query.delete(name);
  const rest = query.toString();
  return {
    failed: true,
    address: path + (rest ? "?" + rest : "") + (inHash ? "" : hash),
  };
}

/** What the page remembers while the browser is at Google. */
export type GoogleRequest = { state: string; nonce: string; started: number };
const requestLife = 10 * 60 * 1000;

/**
 * Google's sign-in page with this site as the return address, so Google names
 * tradio.gr instead of the auth server. `hashedNonce` is the SHA-256 digest of
 * the nonce kept in the request.
 */
export function googleAddress(
  clientId: string,
  returnTo: string,
  state: string,
  hashedNonce: string,
) {
  const query = new URLSearchParams({
    client_id: clientId,
    redirect_uri: returnTo,
    response_type: "id_token",
    scope: "openid email profile",
    state,
    nonce: hashedNonce,
  });
  return "https://accounts.google.com/o/oauth2/v2/auth?" + query.toString();
}

/**
 * Reads the ID token Google left in the fragment. Returns undefined when the
 * page was not opened by such a return, and null when the answer does not
 * belong to a recent request from this browser (a forged or replayed link).
 */
export function readGoogleReturn(
  hash: string,
  saved: string | null,
  now: number,
): { token: string; nonce: string } | null | undefined {
  const answer = new URLSearchParams(hash.replace(/^#/, ""));
  const token = answer.get("id_token");
  if (!token) return undefined;
  try {
    const request: unknown = JSON.parse(saved ?? "null");
    if (
      request &&
      typeof request === "object" &&
      "state" in request &&
      "nonce" in request &&
      "started" in request &&
      typeof request.state === "string" &&
      typeof request.nonce === "string" &&
      typeof request.started === "number" &&
      request.state !== "" &&
      request.state === answer.get("state") &&
      now >= request.started &&
      now - request.started <= requestLife
    )
      return { token, nonce: request.nonce };
  } catch {
    // Not a request this page wrote.
  }
  return null;
}
