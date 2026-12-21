import type { SupportFile } from "./supportFile";
import { rpc } from "./accounts";
import { parseRequests } from "./requestParse";

export async function myRequests(owner: string) {
  return parseRequests(await rpc("my_requests", { p_owner: owner }));
}

export async function submitContact(
  email: string,
  subject: string,
  body: string,
) {
  await rpc("submit_contact", {
    p_email: email,
    p_subject: subject,
    p_body: body,
  });
}

export async function submitRequest(
  owner: string,
  subject: string,
  body: string,
  album?: { name: string; count: number },
  file?: SupportFile,
) {
  if (file) {
    // Up to about 6.7 MB of base64: allow a slow mobile upload. The key makes a retry safe.
    await rpc(
      "submit_support_file",
      {
        p_owner: owner,
        p_subject: subject,
        p_body: body,
        p_key: file.key,
        p_file: file.data,
      },
      120000,
    );
    return;
  }
  await rpc("submit_request", {
    p_owner: owner,
    p_kind: album ? "album" : "incident",
    p_subject: subject,
    p_body: body,
    ...(album && { p_album_name: album.name, p_sticker_count: album.count }),
  });
}
