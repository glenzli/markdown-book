/** Keep a visible heading, exercise or demo in view when changing edition. */
export function correspondingAnchor(state, language, currentHash = "") {
  const anchors = state.locales?.find(
    (entry) => entry.language === language,
  )?.anchors;
  if (!anchors) return "";
  try {
    const id = decodeURIComponent(currentHash.replace(/^#/, ""));
    const target = document.getElementById(id);
    if (Object.hasOwn(anchors, id) && target) {
      const rect = target.getBoundingClientRect();
      if (rect.bottom > 0 && rect.top < innerHeight) return anchors[id];
    }
  } catch {
    // The URL may contain a malformed fragment. Use the visible section instead.
  }
  let visible = "";
  for (const element of document.querySelectorAll("article [id]")) {
    if (!Object.hasOwn(anchors, element.id)) continue;
    if (element.getBoundingClientRect().top > Math.min(160, innerHeight / 3))
      break;
    visible = anchors[element.id];
  }
  return visible;
}

export function startBookLanguage(state, signal) {
  for (const link of document.querySelectorAll("[data-mb-book-language]")) {
    link.addEventListener(
      "click",
      () => {
        const url = new URL(link.href);
        url.hash = correspondingAnchor(
          state,
          link.dataset.mbBookLanguage,
          location.hash,
        );
        link.href = url.href;
        document.dispatchEvent(new Event("mb:save-navigation"));
        document.dispatchEvent(new Event("mb:save-experiments"));
      },
      { signal },
    );
  }
}
