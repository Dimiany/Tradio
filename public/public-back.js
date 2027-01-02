// Direct visits and new tabs keep the localized home link.
const backLink = document.querySelector("a.back");
if (
  backLink &&
  document.referrer.startsWith(location.origin + "/") &&
  history.length > 1
) {
  backLink.addEventListener("click", (event) => {
    if (
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    )
      return;
    event.preventDefault();
    history.back();
  });
}
