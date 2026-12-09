import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { buildBook, checkBook } from "../src/build.js";
import { ReaderGateway } from "../src/reader-gateway.js";
import { fixture } from "./fixtures.js";

async function bilingual(t) {
  const book = await fixture();
  t.after(() => rm(book.root, { recursive: true, force: true }));
  await mkdir(path.join(book.root, "english"));
  book.manifest.locales = {
    en: {
      label: "English",
      title: "Sample book",
      description: "An English test edition.",
      cover: { src: "figures/noise.svg", alt: "English cover" },
      chapters: {
        first: { file: "english/first.md" },
        second: { file: "english/second.md" },
      },
    },
  };
  await book.manifestWrite();
  const write = (file, text) => writeFile(path.join(book.root, file), text);
  await write(
    "english/first.md",
    '# Opening\n\n## Noise\n\n[Next](second.md#second-section)\n\n<div data-mb-component="sample">\n\n![Fallback](../figures/noise.svg)\n\n</div>\n\n<div data-mb-exercise="ex-one">\n\nFind $x$.\n\n</div>\n',
  );
  await write(
    "english/second.md",
    '# Part two\n\n## Second section\n\n<div data-mb-solution="ans-one" data-mb-for="ex-one">\n\n$x=1$.\n\n</div>\n',
  );
  return book;
}

test("editions share assets and chapter identity with separate routes, indexes and exercise links", async (t) => {
  const book = await bilingual(t);
  const outDir = path.join(book.root, "output");
  const result = await buildBook(book.root, { base: "/books/sample/", outDir });
  const read = (file) => readFile(path.join(outDir, file), "utf8");
  const chinese = await read("first/index.html");
  const english = await read("en/first/index.html");
  assert.match(chinese, /<html lang="zh-CN"/);
  assert.match(english, /<html lang="en"/);
  assert.match(chinese, /hreflang="en" href="\/books\/sample\/en\/first\/"/);
  assert.match(
    english,
    /data-mb-book-language="zh-CN" href="\/books\/sample\/first\/"/,
  );
  assert.match(english, /href="\/books\/sample\/en\/second\/#second-section"/);
  assert.match(english, /src="\/books\/sample\/media\/figures\/noise.svg"/);
  assert.match(
    english,
    /href="\/books\/sample\/en\/second\/#mb-solution-ans-one"/,
  );
  assert.match(
    await read("en/second/index.html"),
    /href="\/books\/sample\/en\/first\/#mb-exercise-ex-one"/,
  );
  assert.equal(
    chinese.match(/src="([^"]*reader-[^"]+\.js)"/)[1],
    english.match(/src="([^"]*reader-[^"]+\.js)"/)[1],
  );
  const state = JSON.parse(
    chinese.match(/id="mb-state" type="application\/json">([^<]+)</)[1],
  );
  assert.equal(
    state.locales.find(({ language }) => language === "en").anchors["噪声"],
    "noise",
  );
  const catalog = JSON.parse(await read("catalog.json"));
  assert.equal(catalog.chapters[0].href, "/books/sample/first/");
  assert.equal(catalog.locales[1].chapters[0].href, "/books/sample/en/first/");
  assert.equal(result.locales[1].title, "Sample book");
  assert.deepEqual(catalog.locales[1].cover, {
    href: "/books/sample/media/figures/noise.svg",
    alt: "English cover",
  });
  assert.match(await read("en/index.html"), /alt="English cover"/);
  assert.match(await read("en/search.json"), /"chapterTitle":"Opening"/);
  assert.doesNotMatch(await read("search.json"), /"chapterTitle":"Opening"/);
});

test("translated chapters must exist and language routes cannot shadow chapter IDs", async (t) => {
  const book = await bilingual(t);
  delete book.manifest.locales.en.chapters.second;
  await book.manifestWrite();
  await assert.rejects(checkBook(book.root), /must translate every chapter/);
  book.manifest.chapters[0].id = "en";
  await book.manifestWrite();
  await assert.rejects(checkBook(book.root), /collides with a route/);
});

test("native gateway switches edition and search while preserving experiment identity", async (t) => {
  const book = await bilingual(t);
  const view = "c".repeat(32);
  const gateway = new ReaderGateway({
    stateFile: path.join(book.root, "recent.json"),
  });
  t.after(() => gateway.close());
  const opened = await gateway.view(view, book.root);
  assert.equal(opened.locales[1].language, "en");
  const chinese = await gateway.page(view, "first");
  await gateway.saveExperiments(
    view,
    opened.root,
    { '["first","sample",0]': { value: 4 } },
    opened.bookId,
  );
  const english = await gateway.page(
    view,
    "first",
    {
      stylesheetId: chinese.stylesheetId,
      javascriptIds: [chinese.javascriptId],
    },
    "en",
  );
  assert.equal(english.language, "en");
  assert.equal(english.javascript, undefined);
  assert.equal(english.stylesheet, undefined);
  assert.match(english.body, /data:image\/svg\+xml;base64,/);
  assert.match(english.body, />Find /);
  assert.deepEqual(english.experiments.values['["first","sample",0]'], {
    value: 4,
  });
  assert.ok(
    (await gateway.index(view, "en")).entries.some(
      ({ heading }) => heading === "Noise",
    ),
  );
  await assert.rejects(
    gateway.page(view, "first", {}, "unknown"),
    /Unknown book language/,
  );
});
