// First visit to the Greek home page from a browser whose main language is
// not Greek: open the English page once. A browser that also lists Greek stays
// on the Greek page: many Greek visitors use an English system. Later visits, and the EL/EN toggle,
// are never overridden. Search engine and link-preview bots are left alone so
// both language versions stay indexable.
try {
  var seen = "tradio-language-seen";
  if (!localStorage.getItem(seen)) {
    localStorage.setItem(seen, "1");
    var languages =
      navigator.languages && navigator.languages.length
        ? Array.prototype.slice.call(navigator.languages)
        : navigator.language
          ? [navigator.language]
          : [];
    var greek = languages.some(function (tag) {
      return /^el\b/i.test(tag);
    });
    var bot =
      /bot|crawl|spider|slurp|bing|google|facebookexternalhit|preview|lighthouse/i.test(
        navigator.userAgent,
      );
    if (
      location.pathname === "/" &&
      // Keep the language of the public page when its Back link opens home.
      !document.referrer.startsWith(location.origin + "/") &&
      languages.length &&
      !greek &&
      !bot
    ) {
      location.replace("/en/" + location.search + location.hash);
    }
  }
} catch (e) {}
