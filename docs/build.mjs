import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { marked } from "marked";

const read = (path) => readFile(path, "utf8");
await mkdir("dist", { recursive: true });
await cp("public", "dist", { recursive: true });
await Promise.all(
  ["geist", "geist-mono"].map(async (font) => {
    const root = `node_modules/@fontsource-variable/${font}`;
    await cp(
      `${root}/files/${font}-latin-wght-normal.woff2`,
      `dist/${font}.woff2`
    );
    await cp(`${root}/LICENSE`, `dist/${font}-license.txt`);
  })
);
await cp("../LICENSE", "dist/license.txt");
const paths = {
  arrow: "M4 12h16m-6-6 6 6-6 6",
  up: "M5 19 19 5M5 5h14v14",
  github:
    "M9 22v-3c-3.5 1-3.5-1.5-5-2m11 5v-4a2.9 2.9 0 0 0-.85-2.25C17 15.4 20 14.3 20 9.5a4.9 4.9 0 0 0-1.25-3.4 4.6 4.6 0 0 0-.15-3.35s-1-.35-3.6 1.2a12 12 0 0 0-6 0C6.4 2.4 5.4 2.75 5.4 2.75A4.6 4.6 0 0 0 5.25 6.1 4.9 4.9 0 0 0 4 9.5c0 4.8 3 5.9 5.85 6.25A2.9 2.9 0 0 0 9 18v1",

  moon: "M21 13A9 9 0 1 1 11 3a7.5 7.5 0 0 0 10 10Z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M20 4l-1.5 1.5m-13 13L4 20",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6",
  file: "M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1Zm0 0v14",
  clipboard: "M8 8h12v13H8zM4 16H3V3h12v1",
  close: "M5 5l14 14m0-14L5 19",
  menu: "M3 6h18M3 12h18M3 18h18",
  code: "m8 7-5 5 5 5m8-10 5 5-5 5m-2-14-4 18",
};
const icon = (key) =>
  `<svg class="icon ${key}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
const repo = "https://github.com/mstuart/blood-proptest";
const pages = [
  {
    id: "index",
    title: "Overview",
    description:
      "Generate inputs for a property in Blood, shrink a failure, and replay its original input.",
  },
  {
    id: "start",
    title: "Get started",
    description: "Install Blood Proptest and run your first property test.",
  },
  {
    id: "guide",
    title: "Testing guide",
    icon: "file",
    description:
      "Choose inputs, write a property, and reproduce a counterexample.",
  },
  {
    id: "api",
    title: "API reference",
    icon: "code",
    description:
      "Look up strategies, test limits, and the fields in a failure report.",
  },
];
const examples = [
  [
    "Integers",
    "shrink_tests.blood",
    "Find the first nonnegative integer that exceeds one byte. Replay the original failure with its seed and index.",
  ],
  [
    "Bytes",
    "bytes_tests.blood",
    "Check that a round trip through hexadecimal encoding preserves every byte.",
  ],
  [
    "Text",
    "text_tests.blood",
    "Shrink a string until it contains a single character that takes more than one byte.",
  ],
  [
    "Pairs",
    "pairs_tests.blood",
    "Pair a sequence with a batch size. Skip empty sequences and check that no items disappear.",
  ],
  [
    "Grid",
    "grid_tests.blood",
    "Pair each cut position with every read size. Reproduce the first read that crosses the cut.",
  ],
];
const grid = [
  ...[0, 1, 2, 3, 4, 5].map((i) => `M16 ${133 + i * 19}h528`),
  ...Array.from({ length: 19 }, (_, i) => `M${-28 + 32 * i} 245l84 -140`),
]
  .map((d) => `<path d="${d}"/>`)
  .join("");
// First failing input in shrink_tests.blood at seed 42, index 1.
// Mirror reduce_number for the monotone predicate n < 256.
const accepted = [{ attempt: 0, value: 392 }];
const probes = [392];
let [high] = probes;
let previous;
do {
  previous = high;
  probes.push(0);
  let low = 0;
  while (high - low > 1) {
    const value = Math.floor((low + high) / 2);
    probes.push(value);
    if (value < 256) {
      low = value;
    } else {
      high = value;
      accepted.push({ attempt: probes.length - 1, value });
    }
  }
} while (high !== previous);
const columns = accepted
  .map(({ attempt, value }, i) => {
    const h = Math.round(value * 0.44);
    return `
<g transform="translate(${37 + 96 * i} ${222 - h})" class="block" data-attempt="${attempt}" data-value="${value}">
<path class="shadow" d="M-4 ${h + 6}h84l23 -38H19Z"/>
<g class="shape">
<path class="side" fill="#3621ae" d="M72 0L93 -35v${h}l-21 35Z"/>
<path class="top" fill="url(#top)" d="M0 0L21 -35H93L72 0Z"/>
<path class="front" fill="url(#front)" d="M0 0H72v${h}H0Z"/>
</g>
<text x="36" y="41" text-anchor="middle">${value}</text>
<text x="37" y="${h + 27}" text-anchor="middle" class="key">${i === 0 ? "Start" : `#${attempt}`}</text>
</g>`;
  })
  .join("");
const esc = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const token =
  /(?<token>\/\/[^\n]*|"(?:\\.|[^"\\])*"|\b(?:namespace|let|test|provide|assert|pub|fn|needs|fails|return|move|mut|if|else|true|false)\b|\b\d+(?:u\d+)?\b|\b[A-Za-z_]\w*(?=\()|\b(?:proptest|http|match|for|in|std)\b)/gu;
const number = /^\d/u;
const keyword =
  /^(?:test|let|assert|namespace|provide|pub|fn|needs|fails|return|move|mut|if|else|true|false)$/u;
function color(value) {
  if (value.startsWith('"')) {
    return "string";
  }
  if (value.startsWith("//")) {
    return "comment";
  }
  if (number.test(value)) {
    return "num";
  }
  if (keyword.test(value)) {
    return "keyword";
  }
  return "fn";
}
function highlight(s) {
  return s
    .split(token)
    .map((v, i) =>
      i % 2 ? `<span class="${color(v)}">${esc(v)}</span>` : esc(v)
    )
    .join("");
}
const block = (source, lang = "text", label = lang) =>
  `<div class="snippet"><div class="bar"><span>${esc(label)}</span><button type="button" class="copy" aria-label="Copy code">${icon("clipboard")}<span>Copy</span></button></div><pre tabindex="0"><code>${lang === "blood" || lang === "json" ? highlight(source.trimEnd()) : esc(source.trimEnd())}</code></pre></div>`;
const tabs = `<div class="choices" aria-label="Choose an example" role="group">${examples.map(([name], i) => `<button type="button" data-panel="sample-${i}" aria-controls="sample-${i}" aria-pressed="${i === 0}">${name}</button>`).join("")}</div>`;
const samples = await Promise.all(
  examples.map(async ([name, file, description], i) => {
    const source = await read(`../examples/${file}`);
    return `<div id="sample-${i}" class="sample" ${i ? "hidden" : ""}>
<div class="explain"><h3>${name}</h3><p>${description}</p>
<a class="sample-link" href="${repo}/blob/main/examples/${file}">View on GitHub ${icon("up")}</a></div>
<div class="program">${block(source, "blood", file)}</div></div>`;
  })
);
function home() {
  return `<section class="hero"><div class="intro">
 <div class="eyebrow"><b></b> Blood 0.0.27 <i>/</i> Property testing</div>
 <h1>Shrink failing<br><em>inputs.</em></h1>
 <p>Generate test inputs for a property in Blood. When a case fails, reduce it to a smaller example or replay it from its seed and index.</p>
 <div class="ctas"><a class="primary" href="start.html">Get started ${icon("arrow")}</a><a class="secondary" href="#examples">${icon("code")} Examples</a></div></div>
 <div class="demo">
  <div class="art">
    <svg viewBox="0 0 560 266" role="img" aria-labelledby="chart-title" aria-describedby="explanation">
      <title id="chart-title">Failing integers for n less than 256, starting with 392</title>
      <defs>
        <linearGradient id="front" x2="0.3" y2="1"><stop stop-color="#9383ff"/><stop offset="1" stop-color="#5942dc"/></linearGradient>
        <linearGradient id="top" x2="1" y2="1"><stop stop-color="#dedbff"/><stop offset="1" stop-color="#bdb1ff"/></linearGradient>
        <linearGradient id="last" x2="0.4" y2="1"><stop stop-color="#4532da"/><stop offset="1" stop-color="#301aac"/></linearGradient>
      </defs>
      <g class="chart-grid">${grid}</g>
      ${columns}
    </svg>
  </div>
  <div class="interaction">
    <label for="control">Shrink budget <output id="amount" for="control">19 attempts</output></label>
    <input id="control" type="range" value="${probes.length - 1}" min="0" max="${probes.length - 1}" data-probes="${probes.join(",")}" aria-describedby="explanation">
    <div class="demo-detail"><p id="explanation" aria-live="polite"><code>n &lt; 256</code><span> passes at 255. Failure at </span><strong>256</strong>.</p><a href="#sample-0" class="demo-link">See test →</a></div>
  </div>
</div>
</section>
 <div class="catalog"><div class="rule"><h2>Documentation</h2></div><div class="cards">
 ${pages
   .slice(2)
   .map(
     (page) =>
       `<a class="card" href="${page.id}.html"><div class="tile">${icon(page.icon)}</div><div><h3>${page.title}</h3><p>${page.description}</p></div>${icon("up")}</a>`
   )
   .join("")}</div></div>
 <section id="examples"><div class="rule"><h2>Examples</h2></div><p class="prereq"><a href="start.html">Add Proptest to your test dependencies</a> before running these examples.</p>${tabs}${samples.join("")}<p class="prereq"><a href="blood-proptest-examples-0.1.0.zip" download>Download examples</a> · <a href="blood-proptest-0.1.0.zip" download>Download source</a></p></section>`;
}
const pageLinks = (page) =>
  pages
    .map(
      (p) =>
        `<a href="${p.id}.html" ${p === page ? 'aria-current="page"' : ""}>${p.title}</a>`
    )
    .join("");
const search = [];
const outerHyphens = /^-|-$/gu;
const pagePath = /^(?:\.\/)?(?<name>start|guide|api)\.md(?<fragment>#.*)?$/u;
const relativePath = /^(?:\.\.\/){2}(?<path>.+)$/u;
function docPage(source) {
  const headings = [];
  const ids = new Set(["main", "site-nav", "find", "theme", "menu", "results"]);
  const renderer = new marked.Renderer();
  renderer.link = function (link) {
    const href = link.href
      .replace(pagePath, "$<name>.html$<fragment>")
      .replace(relativePath, `${repo}/blob/main/$<path>`);
    return marked.Renderer.prototype.link.call(this, { ...link, href });
  };
  renderer.code = ({ text, lang }) => block(text, lang);
  renderer.heading = ({ depth, text, tokens }) => {
    const title = renderer.parser.parseInline(tokens);
    if (depth === 1) {
      return `<h1>${title}</h1>`;
    }
    const slug = text
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/gu, "-")
      .replace(outerHyphens, "");
    let id = slug;
    let count = 0;
    while (ids.has(id)) {
      count += 1;
      id = `${slug}-${count}`;
    }
    ids.add(id);
    if (depth === 2) {
      headings.push({ id, title });
    }
    return `<h${depth} id="${id}"><a href="#${id}">${title}</a></h${depth}>`;
  };
  renderer.table = ({ header, rows }) => {
    const inline = ({ tokens }) => renderer.parser.parseInline(tokens);
    const labels = header.map(inline);
    const titles = labels
      .map((label) => `<th scope="col">${label}</th>`)
      .join("");
    const values = rows.map((row) => {
      const cells = row
        .map(
          (cell, index) =>
            `<td><span aria-hidden="true" class="field-name">${labels[index]}</span>${inline(cell)}</td>`
        )
        .join("");
      return `<tr>${cells}</tr>`;
    });
    return `<div class="matrix"><table><thead><tr>${titles}</tr></thead><tbody>${values.join("")}</tbody></table></div>`;
  };
  const html = marked.parse(source, { renderer });
  const toc = headings
    .map(({ id, title }) => `<a href="#${id}">${title}</a>`)
    .join("");
  return `<div class="docs"><article><div class="eyebrow"><b></b> Blood 0.0.27 <i>/</i> Property testing</div><details class="jump"><summary>On this page</summary>${toc}</details>${html}</article>
 <aside><div class="eyebrow">On this page</div>${toc}</aside></div>`;
}
const markup = await Promise.all(
  pages.map(async (p) => {
    const content =
      p.id === "index" ? home() : docPage(await read(`pages/${p.id}.md`));
    return [p, content];
  })
);
const sections =
  /<h2 id="(?<id>[^"]+)">(?<title>.+?)<\/h2>(?<body>[\s\S]*?)(?=<h2 |<\/article>)/gu;
const plain = (html) =>
  html
    .replaceAll(/<[^>]+>/gu, " ")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&amp;", "&")
    .replaceAll(/\s+/gu, " ")
    .trim();
for (const [p, content] of markup) {
  search.push({
    title: p.title,
    href: `${p.id}.html`,
    text: `${p.description} ${plain(content.split("<h2", 1)[0])}`,
    area: "Blood Proptest",
  });
  for (const {
    groups: { id, title, body },
  } of content.matchAll(sections)) {
    search.push({
      title: plain(title),
      href: `${p.id}.html#${id}`,
      text: plain(body),
      area: p.title,
    });
  }
}
for (const [i, [title, file, description]] of examples.entries()) {
  search.push({
    title,
    area: "Examples",
    href: `index.html#sample-${i}`,
    text: `${file} ${description}`,
  });
}
await writeFile(
  "dist/index-data.js",
  `window.docIndex = ${JSON.stringify(search)};`
);
await Promise.all(
  markup.map(([page, content]) => {
    const title =
      page.id === "index"
        ? "Blood Proptest | Property testing in Blood"
        : `${page.title} | Blood Proptest`;
    return writeFile(
      `dist/${page.id}.html`,
      `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="description" content="${page.description}"><link rel="icon" href="logo.svg">
<link rel="preload" href="geist.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="style.css">
<script src="theme.js"></script><script defer src="index-data.js"></script><script defer src="app.js"></script>${page.id === "index" ? '<script defer src="demo.js"></script>' : ""}</head>
<body><a class="skip" href="#main">Skip to content</a>
<header><div class="wrap head"><a class="brand" href="index.html"><img width="30" height="30" src="logo.svg" alt="">Blood Proptest</a>
<nav id="site-nav">${pageLinks(page)}<a class="github-mobile" href="${repo}">GitHub ${icon("up")}</a></nav>
<div class="utils"><button aria-label="Search documentation" id="find" type="button">${icon("search")} <span>Search docs</span> <kbd>/</kbd></button><button class="tool" aria-label="Switch theme" id="theme" type="button">${icon("moon")}${icon("sun")}</button><a href="${repo}" class="tool github-link" aria-label="GitHub repository">${icon("github")}</a><button class="tool" id="menu" type="button" aria-label="Toggle navigation" aria-expanded="false" aria-controls="site-nav">${icon("menu")}</button></div></div></header>
<main class="wrap" id="main">${content}</main>
<footer class="wrap"><a class="brand" href="index.html"><img width="22" height="22" src="logo.svg" alt="">Blood Proptest</a><div><a href="${repo}">GitHub ${icon("up")}</a> <i>/</i> <a href="license.txt">MIT license</a> <i>/</i> <a href="https://blood-lang.org/">Blood language </a></div></footer>
<dialog aria-label="Search documentation"><div class="searchbox">${icon("search")}<input autofocus type="search" placeholder="Search documentation" aria-label="Search documentation"><button type="button" class="tool" aria-label="Close search">${icon("close")}</button></div><div id="results"></div></dialog>
</body></html>`
    );
  })
);

await import("./distribute.mjs");
