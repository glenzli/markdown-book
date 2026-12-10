import test from "node:test";
import assert from "node:assert/strict";
import { readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildBook } from "../src/build.js";
import { loadBook } from "../src/manifest.js";
import { fixture } from "./fixtures.js";

test("volumes group both directories without changing chapter routes or pagination", async (t) => {
  const book = await fixture();
  t.after(() => rm(book.root, { recursive: true, force: true }));
  const chapters = [
    { id: "preface", file: "preface.md" },
    { ...book.manifest.chapters[0], volume: "basics" },
    { ...book.manifest.chapters[1], volume: "examples" },
  ];
  const volumes = [
    { id: "basics", title: "卷一·基础" },
    { id: "examples", title: "卷二 <算例>" },
  ];
  await writeFile(path.join(book.root, "preface.md"), "# 书序\n");
  await Promise.all(
    chapters.map(({ id }) =>
      writeFile(path.join(book.root, `${id}-en.md`), `# English ${id}\n`),
    ),
  );
  await book.manifestWrite({
    ...book.manifest,
    chapters,
    volumes,
    locales: {
      en: {
        label: "English",
        title: "Example book",
        volumeTitles: { basics: "Volume I" },
        chapters: Object.fromEntries(
          chapters.map(({ id }) => [id, { file: `${id}-en.md` }]),
        ),
      },
    },
  });
  const base = "/books/test/";
  const outDir = path.join(book.root, "dist");
  await buildBook(book.root, { base, outDir });
  const index = await readFile(path.join(outDir, "index.html"), "utf8");
  assert.equal(index.match(/data-mb-volume="basics" open/g)?.length, 2);
  assert.equal(index.match(/data-mb-volume="examples">/g)?.length, 2);
  assert.match(index, /本书|测试书籍/);
  assert.match(index, /href="\/books\/test\/preface\/"[^>]*>[\s\S]*?书序/);
  const second = await readFile(path.join(outDir, "second/index.html"), "utf8");
  assert.match(second, /data-mb-volume="basics"><summary>卷一·基础/);
  assert.match(
    second,
    /data-mb-volume="examples" open><summary>卷二 &lt;算例&gt;/,
  );
  assert.match(second, /href="\/books\/test\/second\/" aria-current="page"/);
  assert.match(
    second,
    /class="chapter-pagination"[^>]*><a href="\/books\/test\/first\/"/,
  );
  const english = await readFile(
    path.join(outDir, "en/first/index.html"),
    "utf8",
  );
  assert.match(english, /data-mb-volume="basics" open><summary>Volume I/);
  assert.match(english, /data-mb-volume="examples"><summary>卷二 &lt;算例&gt;/);
  const catalog = JSON.parse(await readFile(path.join(outDir, "catalog.json")));
  assert.deepEqual(catalog.volumes, volumes);
  assert.deepEqual(
    catalog.chapters.map(({ id, href, volume }) => [id, href, volume]),
    [
      ["preface", "/books/test/preface/", undefined],
      ["first", "/books/test/first/", "basics"],
      ["second", "/books/test/second/", "examples"],
    ],
  );
  assert.deepEqual(catalog.locales[1].volumes, [
    { id: "basics", title: "Volume I" },
    volumes[1],
  ]);
});

test("volume validation catches broken assignments and allows flat books", async (t) => {
  const book = await fixture();
  t.after(() => rm(book.root, { recursive: true, force: true }));
  await loadBook(book.root);
  const volume = { id: "basics", title: "卷一" };
  const [first, second] = book.manifest.chapters;
  const withVolume = { ...first, volume: volume.id };
  const invalid = [
    [{ chapters: [withVolume, second] }, /unknown volume: basics/],
    [{ volumes: [volume, volume] }, /Duplicate volume id: basics/],
    [{ volumes: [volume] }, /Volume basics has no chapters/],
    [
      {
        volumes: [volume],
        chapters: [
          withVolume,
          second,
          { id: "third", file: "third.md", volume: "basics" },
        ],
      },
      /Chapters of volume basics must be consecutive/,
    ],
  ];
  for (const [metadata, expected] of invalid) {
    await book.manifestWrite({ ...book.manifest, ...metadata });
    await assert.rejects(loadBook(book.root), expected);
  }
});
