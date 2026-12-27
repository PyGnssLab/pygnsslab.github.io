// Builds the pages of the theory book from the directory theory/ of the pygnsslab repository.
//
//   cd tools && npm install
//   node build_book.mjs ../../pygnsslab/theory            -> ../theory/*.html, figures, KaTeX files
//   node build_book.mjs ../../pygnsslab/theory --print x  -> x/book.html, one page to print
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const katex = require("katex");
const MarkdownIt = require("markdown-it");
const hljs = require("highlight.js/lib/core");
hljs.registerLanguage("python", require("highlight.js/lib/languages/python"));

const here = path.dirname(new URL(import.meta.url).pathname);
const source = path.resolve(process.argv[2]);
const printing = process.argv[3] === "--print" ? path.resolve(process.argv[4]) : null;
const site = path.resolve(here, "..");
let current = "", problems = 0;

function math(tex, display) {
  try {
    return katex.renderToString(tex, { displayMode: display, throwOnError: true, strict: "ignore", output: "html" });
  } catch (e) {
    problems++;
    console.error(`${current}: ${e.message}`);
    return `<code>${md.utils.escapeHtml(tex)}</code>`;
  }
}

const md = new MarkdownIt({ html: false, typographer: false, linkify: false });
md.inline.ruler.before("escape", "math", (state, silent) => {
  const s = state.src, i = state.pos;
  if (s.startsWith("$$", i)) {
    const end = s.indexOf("$$", i + 2);
    if (end < 0) return false;
    if (!silent) state.push("display", "", 0).content = s.slice(i + 2, end).trim();
    state.pos = end + 2;
    return true;
  }
  if (s[i] !== "$" || /\s/.test(s[i + 1] || " ")) return false;
  let j = i + 1;
  while (j < s.length && !(s[j] === "$" && s[j - 1] !== "\\")) j++;
  if (j >= s.length || /\s/.test(s[j - 1]) || /[0-9]/.test(s[j + 1] || "")) return false;
  if (!silent) state.push("math", "", 0).content = s.slice(i + 1, j).replace(/^`(.*)`$/s, "$1");
  state.pos = j + 1;
  return true;
});
// <a id="key"></a>: the address of an entry of the bibliography, the only HTML that the chapters contain
md.inline.ruler.before("escape", "anchor", (state, silent) => {
  const m = state.src.slice(state.pos).match(/^<a id="([a-z0-9-]+)"><\/a>/);
  if (!m) return false;
  if (!silent) state.push("anchor", "", 0).content = m[1];
  state.pos += m[0].length;
  return true;
});
md.renderer.rules.anchor = (t, i) => `<a id="${printing ? current.replace(".md", "") + "-" : ""}${t[i].content}"></a>`;
md.renderer.rules.math = (t, i) => math(t[i].content, false);
md.renderer.rules.display = (t, i) => `<span class="formula" tabindex="0">${math(t[i].content, true)}</span>`;
md.renderer.rules.fence = (t, i) => {
  const lang = t[i].info.trim(), text = t[i].content;
  if (lang === "math") return `<div class="formula" tabindex="0">${math(text, true)}</div>\n`;
  if (lang === "python" || lang === "py") return `<pre class="example" tabindex="0"><code>${hljs.highlight(text, { language: "python" }).value}</code></pre>\n`;
  return `<pre class="${lang === "text" ? "output" : "plain"}" tabindex="0"><code>${md.utils.escapeHtml(text)}</code></pre>\n`;
};
const plain = (s) => s.replace(/<[^>]+>/g, "").trim();
const slug = (s) => plain(s).toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s+/g, "-");
// addresses inside a chapter: headings and entries of the bibliography
const addresses = {};
function known(file, address) {
  if (!addresses[file]) {
    const text = fs.readFileSync(path.join(source, file), "utf8").replace(/^```[\s\S]*?^```/gm, "");
    addresses[file] = new Set([...[...text.matchAll(/^#+ (.*)$/gm)].map((m) => slug(m[1].replace(/\$[^$]*\$/g, ""))), ...[...text.matchAll(/<a id="([^"]+)">/g)].map((m) => m[1])]);
  }
  return addresses[file].has(decodeURIComponent(address));
}
md.renderer.rules.heading_open = (t, i) => `<${t[i].tag} id="${printing ? current.replace(".md", "") + "-" : ""}${slug(t[i + 1].content.replace(/\$[^$]*\$/g, ""))}">`;
md.renderer.rules.table_open = () => `<div class="scroll" tabindex="0"><table>\n`;
md.renderer.rules.table_close = () => `</table></div>\n`;
const defaultLink = md.renderer.rules.link_open || ((t, i, o, e, s) => s.renderToken(t, i, o));
md.renderer.rules.link_open = (t, i, o, e, s) => {
  let href = t[i].attrGet("href");
  const m = href.match(/^([\w-]+)\.md(#.*)?$/);
  if (m) {
    if (!fs.existsSync(path.join(source, m[1] + ".md"))) { problems++; console.error(`${current}: link to missing ${href}`); }
    else if (m[2] && !known(m[1] + ".md", m[2].slice(1))) { problems++; console.error(`${current}: link to missing ${href}`); }
    if (printing) href = m[2] ? `#${m[1]}-${m[2].slice(1)}` : `#${m[1] === "README" ? "contents" : m[1]}`;
    else href = (m[1] === "README" ? "./" : m[1] + ".html") + (m[2] || "");
    t[i].attrSet("href", href);
  } else if (/^\.\.\//.test(href)) t[i].attrSet("href", "https://github.com/PyGnssLab/pygnsslab/blob/main/" + href.slice(3));
  return defaultLink(t, i, o, e, s);
};

function body(file) {
  current = path.basename(file);
  let html = md.render(fs.readFileSync(file, "utf8"));
  html = html.replace(/<p>(<img [^>]*>)<\/p>\s*<p><em>([\s\S]*?)<\/em><\/p>/g, "<figure>$1<figcaption>$2</figcaption></figure>");
  html = html.replace(/<p>(<img [^>]*>)\s*<em>([\s\S]*?)<\/em><\/p>/g, "<figure>$1<figcaption>$2</figcaption></figure>");
  html = html.replace(/<img src="(figures\/[^"]+)"/g, (m, f) => {
    const svg = fs.existsSync(path.join(source, f)) ? fs.readFileSync(path.join(source, f), "utf8") : (problems++, console.error(`${current}: missing ${f}`), "");
    const size = svg.match(/<svg[^>]*?width="([\d.]+)pt"[^>]*?height="([\d.]+)pt"|<svg[^>]*?height="([\d.]+)pt"[^>]*?width="([\d.]+)pt"/);
    const [w, h] = size ? [size[1] || size[4], size[2] || size[3]].map((v) => Math.round(v * 4 / 3)) : [672, 345];
    return `<img src="${f}" width="${w}" height="${h}"${printing ? "" : ' loading="lazy"'}`;
  });
  return html;
}

const files = fs.readdirSync(source).filter((f) => f.endsWith(".md") && f !== "README.md").sort((a, b) => (/^app/.test(a) - /^app/.test(b)) || a.localeCompare(b));
const titles = Object.fromEntries(files.map((f) => [f, plain(md.renderInline(fs.readFileSync(path.join(source, f), "utf8").match(/^# (.*)$/m)[1]))]));

if (printing) {
  fs.mkdirSync(printing, { recursive: true });
  const parts = [`<section class="cover"><h1>GNSS from the ground up</h1><p>The theory of satellite positioning, from the first principle to integer ambiguities</p><p class="by">PyGNSSLab, ${new Date().toISOString().slice(0, 10)}<br>https://pygnsslab.github.io/theory/</p></section>`,
    `<section class="chapter" id="contents">${body(path.join(source, "README.md"))}</section>`,
    ...files.map((f) => { const b = body(path.join(source, f)); return `<section class="chapter" id="${f.replace(".md", "")}">${b}</section>`; })];
  fs.cpSync(path.join(source, "figures"), path.join(printing, "figures"), { recursive: true });
  fs.cpSync(path.join(path.dirname(require.resolve("katex")), "fonts"), path.join(printing, "fonts"), { recursive: true });
  fs.copyFileSync(path.join(path.dirname(require.resolve("katex")), "katex.min.css"), path.join(printing, "katex.min.css"));
  fs.copyFileSync(path.join(site, "assets/book.css"), path.join(printing, "book.css"));
  fs.copyFileSync(path.join(site, "assets/fonts/archivo.woff2"), path.join(printing, "fonts/archivo.woff2"));
  fs.writeFileSync(path.join(printing, "book.html"), `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>GNSS from the ground up</title>
<link rel="stylesheet" href="katex.min.css"><link rel="stylesheet" href="book.css"></head><body class="print"><main class="text">${parts.join("\n")}</main></body></html>`);
} else {
  const out = path.join(site, "theory");
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(path.join(out, "figures"), { recursive: true });
  for (const f of fs.readdirSync(path.join(source, "figures"))) if (f.endsWith(".svg")) fs.copyFileSync(path.join(source, "figures", f), path.join(out, "figures", f));
  const kd = path.dirname(require.resolve("katex")), ka = path.join(site, "assets/katex");
  fs.rmSync(ka, { recursive: true, force: true });
  fs.mkdirSync(path.join(ka, "fonts"), { recursive: true });
  for (const f of fs.readdirSync(path.join(kd, "fonts"))) if (f.endsWith(".woff2")) fs.copyFileSync(path.join(kd, "fonts", f), path.join(ka, "fonts", f));
  fs.writeFileSync(path.join(ka, "katex.min.css"), fs.readFileSync(path.join(kd, "katex.min.css"), "utf8").replace(/,url\([^)]*\.(woff|ttf)\) format\("[^"]*"\)/g, ""));
  fs.copyFileSync(path.join(path.dirname(kd), "LICENSE"), path.join(ka, "LICENSE"));
  const parts = [["Foundations", 1, 5], ["Satellites and signals", 6, 8], ["What disturbs the signal", 9, 12], ["Positioning", 13, 22], ["What else the data tell", 23, 24]];
  const number = (f) => parseInt(f, 10);
  const item = (f, now) => `<li><a href="${f.replace(".md", ".html")}"${f === now ? ' aria-current="page"' : ""}>${titles[f]}</a></li>`;
  const contents = (now) => parts.map(([t, a, b]) => `<li>${t}<ul>${files.filter((f) => number(f) >= a && number(f) <= b).map((f) => item(f, now)).join("")}</ul></li>`).join("")
    + `<li>Appendices<ul>${files.filter((f) => /^app/.test(f)).map((f) => item(f, now)).join("")}</ul></li>`;
  const page = (file, title, main, before, after) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="GNSS from the ground up: an open textbook on the theory of satellite positioning.">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0b1d30" media="(prefers-color-scheme: dark)">
<link rel="icon" href="../assets/img/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="../assets/katex/katex.min.css">
<link rel="stylesheet" href="../assets/style.css">
<link rel="stylesheet" href="../assets/book.css">
</head>
<body class="book">
<a class="skip" href="#text">Skip to content</a>
<header class="top wrap">
  <a class="brand" href="/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="../assets/img/logo-dark.svg">
      <img src="../assets/img/logo.svg" alt="PyGNSSLab" width="232" height="42">
    </picture>
  </a>
  <nav aria-label="Main">
    <a href="./">Theory book</a>
    <a href="https://github.com/PyGnssLab/pygnsslab">GitHub</a>
  </nav>
</header>
<div class="shelf wrap">
<nav class="contents" aria-label="Contents of the book"><details open><summary>Contents</summary><ul>${contents(file)}</ul></details></nav>
<main id="text" class="text">
${main}
<nav class="turn" aria-label="Next and previous chapter">${before ? `<a rel="prev" href="${before.replace(".md", ".html")}"><span>Previous</span>${titles[before]}</a>` : "<span></span>"}${after ? `<a rel="next" href="${after.replace(".md", ".html")}"><span>Next</span>${titles[after]}</a>` : ""}</nav>
</main>
</div>
<script>if (matchMedia("(max-width: 64rem)").matches) document.querySelector(".contents details").open = false;</script>
</body>
</html>
`;
  fs.writeFileSync(path.join(out, "index.html"), page("README.md", "GNSS from the ground up: the theory of satellite positioning", body(path.join(source, "README.md")), null, files[0]));
  files.forEach((f, i) => fs.writeFileSync(path.join(out, f.replace(".md", ".html")), page(f, titles[f] + " - GNSS from the ground up", body(path.join(source, f)), files[i - 1], files[i + 1])));
}
console.log(`${files.length} chapters and appendices, ${problems} problems`);
process.exitCode = problems ? 1 : 0;
