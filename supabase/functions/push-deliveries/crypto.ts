const bytes = (text: string) => new TextEncoder().encode(text);
export const decode = (value: string) =>
  Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
    c.charCodeAt(0),
  );
export const encode = (value: Uint8Array) =>
  btoa(String.fromCharCode(...value))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const subtle = crypto.subtle;
const curve = { name: "ECDH", namedCurve: "P-256" };
async function derive(
  secret: ArrayBuffer,
  salt: Uint8Array<ArrayBuffer>,
  info: Uint8Array<ArrayBuffer>,
  bits: number,
) {
  const key = await subtle.importKey("raw", secret, "HKDF", false, [
    "deriveBits",
  ]);
  return subtle.deriveBits(
    { name: "HKDF", hash: "SHA-256", info, salt },
    key,
    bits,
  );
}
// RFC 8291 section 3.4. Production always generates a new ephemeral key and salt.
export async function encrypt(
  text: string,
  p256dh: string,
  auth: string,
  salt = crypto.getRandomValues(new Uint8Array(16)),
  fixture?: CryptoKeyPair,
) {
  const pair =
    fixture ?? (await subtle.generateKey(curve, true, ["deriveBits"]));
  const ua = decode(p256dh);
  const sender = new Uint8Array(await subtle.exportKey("raw", pair.publicKey));
  const peer = await subtle.importKey("raw", ua, curve, false, []);
  const shared = await subtle.deriveBits(
    { name: "ECDH", public: peer },
    pair.privateKey,
    256,
  );
  const ikm = await derive(
    shared,
    decode(auth),
    new Uint8Array([...bytes("WebPush: info\0"), ...ua, ...sender]),
    256,
  );
  const cek = await derive(
    ikm,
    salt,
    bytes("Content-Encoding: aes128gcm\0"),
    128,
  );
  const iv = await derive(ikm, salt, bytes("Content-Encoding: nonce\0"), 96);
  const key = await subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ciphertext = await subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new Uint8Array([...bytes(text), 2]),
  );
  return new Uint8Array([
    ...salt,
    0,
    0,
    16,
    0,
    65,
    ...sender,
    ...new Uint8Array(ciphertext),
  ]);
}
export async function vapid(
  origin: string,
  subject: string,
  publicKey: string,
  d: string,
) {
  const point = decode(publicKey);
  const key = await subtle.importKey(
    "jwk",
    {
      kty: "EC",
      crv: "P-256",
      x: encode(point.slice(1, 33)),
      y: encode(point.slice(33)),
      d,
    },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const json = (obj: unknown) => encode(bytes(JSON.stringify(obj)));
  const input =
    json({ typ: "JWT", alg: "ES256" }) +
    "." +
    json({
      aud: origin,
      exp: Math.floor(Date.now() / 1000) + 3600,
      sub: subject,
    });
  const signature = await subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    bytes(input),
  );
  return (
    "vapid t=" +
    input +
    "." +
    encode(new Uint8Array(signature)) +
    ", k=" +
    publicKey
  );
}
