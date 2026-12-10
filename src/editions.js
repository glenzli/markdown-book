import { renderChapters } from "./markdown.js";

/** Render each manuscript against its own directory and the shared book assets. */
export async function renderEditions(book, base) {
  const { language, locales, ...metadata } = book.manifest;
  const editions = [
    {
      manifest: book.manifest,
      base,
      segment: "",
      label: languageName(language),
    },
    ...Object.entries(locales ?? {}).map(([language, locale]) => ({
      manifest: {
        ...metadata,
        language,
        title: locale.title,
        description: locale.description,
        chapters: metadata.chapters.map(({ id, volume }) => ({
          id,
          ...(volume ? { volume } : {}),
          ...locale.chapters[id],
        })),
        ...(metadata.volumes
          ? {
              volumes: metadata.volumes.map(({ id, title }) => ({
                id,
                title: locale.volumeTitles?.[id] ?? title,
              })),
            }
          : {}),
      },
      coverSpec: locale.cover,
      base: `${base}${language.toLowerCase()}/`,
      segment: language.toLowerCase(),
      label: locale.label,
    })),
  ];
  for (const edition of editions) {
    edition.chapters = await renderChapters(
      { ...book, manifest: edition.manifest },
      edition.base,
      base,
    );
    const byId = new Map(
      edition.chapters.map((chapter) => [chapter.id, chapter]),
    );
    for (const chapter of edition.chapters) {
      for (const reference of chapter.references) {
        if (!byId.get(reference.chapterId).anchors.includes(reference.anchor))
          throw new Error(
            `${chapter.file}: Missing chapter anchor: ${reference.chapterId}#${reference.anchor}`,
          );
      }
    }
  }
  return editions;
}

function languageName(language) {
  if (language === "zh-CN") return "中文";
  try {
    return new Intl.DisplayNames([language], { type: "language" }).of(language);
  } catch {
    return language;
  }
}

export function editionCatalog({
  manifest,
  segment,
  label,
  base,
  chapters,
  cover,
}) {
  return {
    language: manifest.language,
    label,
    segment,
    title: manifest.title,
    description: manifest.description,
    href: base,
    ...(cover ? { cover: { href: cover.href, alt: cover.alt } } : {}),
    ...chapterCatalog(manifest, chapters, base),
  };
}

export function chapterCatalog(manifest, chapters, base) {
  return {
    ...(manifest.volumes?.length ? { volumes: manifest.volumes } : {}),
    chapters: chapters.map(({ id, title, volume }) => ({
      id,
      title,
      href: `${base}${id}/`,
      ...(volume ? { volume } : {}),
    })),
  };
}

export function editionPageLinks(editions, chapter) {
  if (editions.length <= 1) return [];
  return editions.map(({ manifest, segment, label, base, chapters }) => {
    const target = chapter
      ? chapters.find(({ id }) => id === chapter.id)
      : null;
    return {
      language: manifest.language,
      segment,
      label,
      href: target ? `${base}${target.id}/` : base,
      anchors: chapter ? correspondingAnchors(chapter, target) : {},
    };
  });
}

function correspondingAnchors(chapter, target) {
  const anchors = new Map();
  const targetIds = new Set(target.anchors);
  if (
    chapter.headings.length === target.headings.length &&
    chapter.headings.every(
      ({ level }, index) => level === target.headings[index].level,
    )
  ) {
    chapter.headings.forEach(({ id }, index) =>
      anchors.set(id, target.headings[index].id),
    );
  }
  for (const { id } of chapter.headings)
    if (targetIds.has(id)) anchors.set(id, id);
  for (const { anchor } of chapter.exercises)
    if (targetIds.has(anchor)) anchors.set(anchor, anchor);
  // Search produces generated IDs. Match demo IDs by occurrence, as experiment state does.
  const demos = (entry) =>
    entry.readingEntries.filter(({ kind }) => kind === "interactive");
  const targetDemos = demos(target);
  for (const { component, anchor } of demos(chapter)) {
    const index = targetDemos.findIndex(
      (entry) => entry.component === component,
    );
    if (index >= 0) anchors.set(anchor, targetDemos.splice(index, 1)[0].anchor);
  }
  return Object.fromEntries(anchors);
}
