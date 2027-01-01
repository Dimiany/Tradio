// Google Identity Services on the web: Google's own button runs in a frame
// served by accounts.google.com and returns a signed ID token to this page.
// The token goes to Supabase (signInWithIdToken), so the browser never leaves
// tradio.gr and Google's prompt names this site instead of the auth server.
//
// The OAuth client must list the page's origin under Authorized JavaScript
// origins, and origin + "/" under Authorized redirect URIs for visitors without
// cookie consent (signInWithGoogle). Other origins (preview builds, local IPs)
// go through Supabase.

const script = "https://accounts.google.com/gsi/client";
/** Origins registered with the Google OAuth client. */
export const identityOrigins = [
  "https://tradio.gr",
  "https://www.tradio.gr",
  "http://localhost:8081",
];

type Credential = { credential?: string };
type Gsi = {
  initialize(options: {
    client_id: string;
    callback: (response: Credential) => void;
    nonce: string;
    ux_mode: "popup";
    context: "signin";
    itp_support: boolean;
    use_fedcm_for_button: boolean;
  }): void;
  renderButton(
    parent: HTMLElement,
    options: {
      type: "standard";
      theme: "filled_black";
      size: "large";
      text: "continue_with";
      shape: "pill";
      logo_alignment: "left";
      width: number;
      locale: string;
    },
  ): void;
  cancel(): void;
};
declare global {
  interface Window {
    google?: { accounts?: { id?: Gsi } };
  }
}

let loading: Promise<Gsi> | undefined;
function load(): Promise<Gsi> {
  loading ??= new Promise<Gsi>((resolve, reject) => {
    const ready = () => {
      const gsi = window.google?.accounts?.id;
      if (gsi) resolve(gsi);
      else reject(Error("Google Identity Services unavailable"));
    };
    if (window.google?.accounts?.id) return ready();
    const tag = document.createElement("script");
    tag.src = script;
    tag.async = true;
    tag.onload = ready;
    tag.onerror = () => reject(Error("Google Identity Services blocked"));
    document.head.appendChild(tag);
  }).catch((e: unknown) => {
    loading = undefined;
    throw e;
  });
  return loading;
}

/** A random nonce and its SHA-256 hex digest. Google signs the digest. */
export async function nonce() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const raw = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(raw),
  );
  const hashed = Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  return { raw, hashed };
}

/**
 * Draws Google's button into `parent`. `signIn` receives the ID token and the
 * raw nonce whose digest Google embedded in it. Returns a cleanup function.
 */
export async function renderGoogleButton(
  parent: HTMLElement,
  clientId: string,
  locale: string,
  signIn: (token: string, rawNonce: string) => void,
) {
  const [gsi, pair] = await Promise.all([load(), nonce()]);
  // Consent can be withdrawn while the Google script is loading.
  if (!parent.isConnected) return;
  gsi.initialize({
    client_id: clientId,
    callback: ({ credential }) => {
      if (credential) signIn(credential, pair.raw);
    },
    nonce: pair.hashed,
    ux_mode: "popup",
    context: "signin",
    itp_support: true,
    use_fedcm_for_button: true,
  });
  gsi.renderButton(parent, {
    type: "standard",
    theme: "filled_black",
    size: "large",
    text: "continue_with",
    shape: "pill",
    logo_alignment: "left",
    width: Math.max(200, Math.min(400, Math.round(parent.clientWidth))),
    locale,
  });
  return () => {
    gsi.cancel();
    parent.replaceChildren();
  };
}
