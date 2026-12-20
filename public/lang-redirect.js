// First visit to the Greek home page from a browser whose main language is
// not Greek: open the English page once. Later visits, and the EL/EN toggle,
// are never overridden. Search engine and link-preview bots are left alone so
// both language versions stay indexable.
try {
  var seen = "tradio-language-seen";
  if (!localStorage.getItem(seen)) {
    localStorage.setItem(seen, "1");
    var language =
      (navigator.languages && navigator.languages[0]) ||
      navigator.language ||
      "";
    var bot =
      /bot|crawl|spider|slurp|bing|google|facebookexternalhit|preview|lighthouse/i.test(
        navigator.userAgent,
      );
    if (
      location.pathname === "/" &&
      language &&
      !/^el\b/i.test(language) &&
      !bot
    ) {
      location.replace("/en/" + location.search + location.hash);
    }
  }
} catch (e) {}
