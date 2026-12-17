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
