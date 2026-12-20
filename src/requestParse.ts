export const limits = {
  email: 254,
  subject: 120,
  contact: 1500,
  body: 4000,
  album: 150,
  stickers: 100000,
};

export function validText(value: unknown, max: number): value is string {
  return (
    typeof value === "string" &&
    !!value.trim() &&
    Array.from(value).length <= max
  );
}

export function validEmail(value: string) {
  return (
    validText(value, limits.email) && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)
  );
}

export function stickerCount(value: string) {
  const count = Number(value);
  return /^\d+$/.test(value) && count >= 1 && count <= limits.stickers
    ? count
    : null;
}

const uuid = "[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}";
const idPattern = new RegExp("^" + uuid + "$");
const pathPattern = new RegExp("^" + uuid + "/" + uuid + "$");
function timestamp(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-\d\d-\d\dT/.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

function parseRow(value: unknown) {
  if (!value || typeof value !== "object") throw new Error("Invalid request");
  const {
    id,
    kind,
    status,
    subject,
    body,
    album_name,
    sticker_count,
    attachment_path,
    created_at,
    handled_at,
  } = value as Record<string, unknown>;
  if (
    typeof id !== "string" ||
    !idPattern.test(id) ||
    (kind !== "contact" && kind !== "incident" && kind !== "album") ||
    (status !== "open" &&
      status !== "approved" &&
      status !== "rejected" &&
      status !== "closed") ||
    !validText(subject, limits.subject) ||
    !validText(body, limits.body) ||
    !timestamp(created_at) ||
    (status === "open" ? handled_at !== null : !timestamp(handled_at)) ||
    (attachment_path !== null &&
      (typeof attachment_path !== "string" ||
        !pathPattern.test(attachment_path)))
  )
    throw new Error("Invalid request");
  const base = {
    id,
    kind,
    status,
    subject,
    body,
    attached: attachment_path !== null,
    createdAt: created_at,
  } as const;
  if (kind === "album") {
    if (
      !validText(album_name, limits.album) ||
      typeof sticker_count !== "number" ||
      !Number.isInteger(sticker_count) ||
      sticker_count < 1 ||
      sticker_count > limits.stickers
    )
      throw new Error("Invalid album request");
    return { ...base, albumName: album_name, stickerCount: sticker_count };
  }
  if (album_name !== null || sticker_count !== null)
    throw new Error("Unexpected album details");
  return { ...base, albumName: null, stickerCount: null };
}

export type RequestRow = ReturnType<typeof parseRow>;
export function parseRequests(data: unknown): RequestRow[] {
  if (!Array.isArray(data)) throw new Error("Invalid history");
  return data.map(parseRow);
}
