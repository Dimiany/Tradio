import type { Language } from "./copy";
import { pages } from "./homeMetadata";

/** Keep the same screen, including form state and the in-app Back marker. */
export function syncLanguageAddress(lang: Language) {
  if (typeof document === "undefined") return;
  const path = lang === "en" ? "/en/" : "/";
  const syncPath = () => {
    const url = new URL(window.location.href);
    if (!/^\/(en\/?)?$/.test(url.pathname) || url.pathname === path) return;
    url.pathname = path;
    window.history.replaceState(window.history.state, "", url);
  };
  syncPath();
  document.documentElement.lang = lang;
  const [title, description] = pages[lang];
  document.title = title;
  const canonical = document.querySelector<HTMLLinkElement>(
    'link[rel="canonical"]',
  );
  const alternate = document.querySelector<HTMLLinkElement>(
    `link[hreflang="${lang}"]`,
  );
  if (canonical && alternate) canonical.href = alternate.href;
  function meta(key: string, value: string) {
    document.head
      .querySelector<HTMLMetaElement>(
        `meta[name="${key}"],meta[property="${key}"]`,
      )
      ?.setAttribute("content", value);
  }
  meta("description", description);
  meta("og:locale", lang === "en" ? "en_GB" : "el_GR");
  if (alternate) meta("og:url", alternate.href);
  for (const prefix of ["og", "twitter"]) {
    meta(prefix + ":title", title);
    meta(prefix + ":image:alt", title);
    meta(prefix + ":description", description);
  }

  // Older history entries can still carry the previous language prefix.
  window.addEventListener("popstate", syncPath);
  return () => window.removeEventListener("popstate", syncPath);
}
