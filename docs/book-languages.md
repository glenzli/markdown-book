# Manuscript languages / 正文语言

[中文](#中文) · [English](#english)

## 中文

Markdown Book 0.10.0 支持同一本书的多个语言版本。现有的 language、title、description 和 chapters 仍定义默认语言与原有地址。翻译稿的标题、说明和章文件登记在可选的 locales 中，章节 id 与默认稿一致。

```json
{
  "formatVersion": 1,
  "id": "example",
  "language": "zh-CN",
  "title": "摄影成像科学",
  "chapters": [{ "id": "exposure", "file": "exposure.md" }],
  "locales": {
    "en": {
      "label": "English",
      "title": "Photographic Imaging Science",
      "description": "From light to a digital image.",
      "cover": {
        "src": "locales/en/cover.png",
        "alt": "Lens cross-section and sensor"
      },
      "chapters": {
        "exposure": { "title": "Exposure", "file": "locales/en/exposure.md" }
      }
    }
  }
}
```

译稿按相对路径链接本语言的 Markdown。媒体可放在共用目录，路径从当前 Markdown 出发，且须位于书根内。题目和答案在本语言内配对。保留相同章节 id、题解 id、互动组件 id、出现顺序和状态含义，可以在切换时沿用阅读位置及实验参数。正文顶部显示其他语言的链接。界面语言仍在阅读设置中单独选择。

多卷书的章节归属由默认稿确定。可在对应语言下加 `"volumeTitles": { "volume-1": "Volume I" }`，其余卷使用默认稿标题。

网站构建保留默认语言路径，例如 /books/imaging/exposure/。其他语言用小写语言标签作目录，例如 /books/imaging/en/exposure/。catalog.json 的 locales 记录书名、说明、语言标签、版别入口和章节链接。默认目录与各版有自己的 search.json，资源共用根目录 assets/ 与 media/。站点应发布整棵构建目录。check 与 build 都会校验每个语言版本。

## English

Markdown Book 0.10.0 supports multiple manuscript languages. The existing language, title, description, and chapters describe the default edition and its existing URLs. Add translations under the optional locales field. Each language declares a display label, title, description, optional cover, and a chapter entry for every default chapter ID. Chapter order comes from the default edition. An edition without its own cover uses the default cover.

Link to other Markdown files in the same edition by relative path. Media may be shared anywhere inside the book root. Use the same chapter and exercise IDs across translations. Keep component IDs, occurrence order, and parameter semantics aligned so experiments can resume after switching. Components receive the active manuscript language in the optional language property of their mount context. The reader interface has a separate language preference.

Volumes use the chapter assignments from the default edition. An edition can set `"volumeTitles": { "volume-1": "Volume I" }` to translate specific volume titles.

Static builds keep the default paths, such as /books/imaging/exposure/. Translated paths insert a lowercase language tag, such as /books/imaging/en/exposure/. The alternate edition link works without JavaScript. When heading levels and order agree, the reader can land at the corresponding heading. It also preserves matching exercise, solution, and experiment anchors. Each edition has a search.json index. The assets/ and media/ directories are shared. Catalog consumers can read the locales array in catalog.json. Publish the complete build directory to include the alternate routes. On a multilingual website, the automatic interface language follows the page. An explicit interface preference still applies across editions.

Both check and build validate all declared editions. Books with no locales field use the same routes and interface as before.
