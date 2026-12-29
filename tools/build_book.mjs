// Builds the pages of the theory book from the directory theory/ of the pygnsslab repository, in English and in Turkish,
// and the Turkish start page from index.html and start_tr.json.
//
//   cd tools && npm install
//   node build_book.mjs ../../pygnsslab/theory               -> ../theory/*.html, ../tr/theory/*.html, ../tr/index.html, KaTeX files
//   node build_book.mjs ../../pygnsslab/theory --print x     -> x/book.html, one page to print
//   node build_book.mjs ../../pygnsslab/theory --print x tr  -> the same in Turkish
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const katex = require("katex");
const MarkdownIt = require("markdown-it");
const hljs = require("highlight.js/lib/core");
hljs.registerLanguage("python", require("highlight.js/lib/languages/python"));

const here = path.dirname(new URL(import.meta.url).pathname);
const english = path.resolve(process.argv[2]);
let source = english;
const printing = process.argv[3] === "--print" ? path.resolve(process.argv[4]) : null;
const site = path.resolve(here, "..");
const home = "https://pygnsslab.github.io";
let current = "", problems = 0;

const words = {
  en: {
    book: "GNSS from the ground up", subject: "the theory of satellite positioning", description: "GNSS from the ground up: an open textbook on the theory of satellite positioning.",
    cover: "The theory of satellite positioning, from the first principle to integer ambiguities", skip: "Skip to content", main: "Main", theory: "Theory book",
    contents: "Contents", ofBook: "Contents of the book", turn: "Next and previous chapter", previous: "Previous", next: "Next", appendices: "Appendices",
    parts: ["Foundations", "Satellites and signals", "What disturbs the signal", "Positioning", "What else the data tell", "Together with other sensors"], other: "Türkçe", languages: "Language", base: "/",
  },
  tr: {
    book: "Temelden GNSS", subject: "uydularla konum belirlemenin teorisi", description: "Temelden GNSS: uydularla konum belirlemenin teorisi üzerine açık bir ders kitabı.",
    cover: "İlk ilkeden tam sayı ambiguity'lere kadar uydularla konum belirlemenin teorisi", skip: "İçeriğe geç", main: "Ana menü", theory: "Teori kitabı",
    contents: "İçindekiler", ofBook: "Kitabın içindekiler listesi", turn: "Sonraki ve önceki bölüm", previous: "Önceki", next: "Sonraki", appendices: "Ekler",
    parts: ["Temeller", "Uydular ve sinyaller", "Sinyali bozan etkiler", "Konum belirleme", "Verinin anlattığı başka şeyler", "Başka sensörlerle birlikte"], other: "English", languages: "Dil", base: "/tr/",
  },
};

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
const slug = (s) => plain(s).toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s-]/gu, "").trim().replace(/\s+/g, "-");
// addresses inside a chapter: headings and entries of the bibliography
let addresses = {};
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
  } else if (/^\.\.\//.test(href)) t[i].attrSet("href", "https://github.com/PyGnssLab/pygnsslab/blob/main/" + href.replace(/^(\.\.\/)+/, ""));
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

const files = fs.readdirSync(english).filter((f) => f.endsWith(".md") && f !== "README.md").sort((a, b) => (/^app/.test(a) - /^app/.test(b)) || a.localeCompare(b));
const katexFiles = path.dirname(require.resolve("katex"));

function edition(lang) {
  source = lang === "en" ? english : path.join(english, lang);
  addresses = {};
  for (const f of ["README.md", ...files]) if (!fs.existsSync(path.join(source, f))) throw new Error(`${lang}: ${f} is missing`);
  return Object.fromEntries(files.map((f) => [f, plain(md.renderInline(fs.readFileSync(path.join(source, f), "utf8").match(/^# (.*)$/m)[1]))]));
}

function printBook(lang) {
  edition(lang);
  const w = words[lang];
  fs.mkdirSync(printing, { recursive: true });
  const parts = [`<section class="cover"><h1>${w.book}</h1><p>${w.cover}</p><p class="by">PyGNSSLab, ${new Date().toISOString().slice(0, 10)}<br>${home}${w.base}theory/</p></section>`,
    `<section class="chapter" id="contents">${body(path.join(source, "README.md"))}</section>`,
    ...files.map((f) => { const b = body(path.join(source, f)); return `<section class="chapter" id="${f.replace(".md", "")}">${b}</section>`; })];
  fs.cpSync(path.join(source, "figures"), path.join(printing, "figures"), { recursive: true });
  fs.cpSync(path.join(katexFiles, "fonts"), path.join(printing, "fonts"), { recursive: true });
  fs.copyFileSync(path.join(katexFiles, "katex.min.css"), path.join(printing, "katex.min.css"));
  fs.copyFileSync(path.join(site, "assets/book.css"), path.join(printing, "book.css"));
  for (const f of ["archivo.woff2", "archivo-tr.woff2"]) fs.copyFileSync(path.join(site, "assets/fonts", f), path.join(printing, "fonts", f));
  fs.writeFileSync(path.join(printing, "book.html"), `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${w.book}</title>
<link rel="stylesheet" href="katex.min.css"><link rel="stylesheet" href="book.css"></head><body class="print"><main class="text">${parts.join("\n")}</main></body></html>`);
}

function pages(lang) {
  const titles = edition(lang), w = words[lang], other = lang === "en" ? "tr" : "en";
  const out = path.join(site, lang === "en" ? "theory" : `${lang}/theory`), assets = lang === "en" ? "../assets" : "../../assets";
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(path.join(out, "figures"), { recursive: true });
  for (const f of fs.readdirSync(path.join(source, "figures"))) if (f.endsWith(".svg")) fs.copyFileSync(path.join(source, "figures", f), path.join(out, "figures", f));
  const ranges = [[1, 5], [6, 8], [9, 12], [13, 22], [23, 24], [25, 25]];
  const number = (f) => parseInt(f, 10);
  const item = (f, now) => `<li><a href="${f.replace(".md", ".html")}"${f === now ? ' aria-current="page"' : ""}>${titles[f]}</a></li>`;
  const contents = (now) => ranges.map(([a, b], k) => `<li>${w.parts[k]}<ul>${files.filter((f) => number(f) >= a && number(f) <= b).map((f) => item(f, now)).join("")}</ul></li>`).join("")
    + `<li>${w.appendices}<ul>${files.filter((f) => /^app/.test(f)).map((f) => item(f, now)).join("")}</ul></li>`;
  const address = (language, file) => `${words[language].base}theory/${file === "README.md" ? "" : file.replace(".md", ".html")}`;
  const page = (file, title, main, before, after) => `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${w.description}">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0b1d30" media="(prefers-color-scheme: dark)">
<link rel="alternate" hreflang="en" href="${home}${address("en", file)}">
<link rel="alternate" hreflang="tr" href="${home}${address("tr", file)}">
<link rel="alternate" hreflang="x-default" href="${home}${address("en", file)}">
<link rel="icon" href="${assets}/img/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${assets}/katex/katex.min.css">
<link rel="stylesheet" href="${assets}/style.css">
<link rel="stylesheet" href="${assets}/book.css">
</head>
<body class="book">
<a class="skip" href="#text">${w.skip}</a>
<header class="top wrap">
  <a class="brand" href="${w.base}">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="${assets}/img/logo-dark.svg">
      <img src="${assets}/img/logo.svg" alt="PyGNSSLab" width="232" height="42">
    </picture>
  </a>
  <nav aria-label="${w.main}">
    <a href="./">${w.theory}</a>
    <a href="https://github.com/PyGnssLab/pygnsslab">GitHub</a>
    <a class="language" href="${address(other, file)}" hreflang="${other}" lang="${other}">${w.other}</a>
  </nav>
</header>
<div class="shelf wrap">
<nav class="contents" aria-label="${w.ofBook}"><details open><summary>${w.contents}</summary><ul>${contents(file)}</ul></details></nav>
<main id="text" class="text">
${main}
<nav class="turn" aria-label="${w.turn}">${before ? `<a rel="prev" href="${before.replace(".md", ".html")}"><span>${w.previous}</span>${titles[before]}</a>` : "<span></span>"}${after ? `<a rel="next" href="${after.replace(".md", ".html")}"><span>${w.next}</span>${titles[after]}</a>` : ""}</nav>
</main>
</div>
<script>if (matchMedia("(max-width: 64rem)").matches) document.querySelector(".contents details").open = false;</script>
</body>
</html>
`;
  fs.writeFileSync(path.join(out, "index.html"), page("README.md", `${w.book}: ${w.subject}`, body(path.join(source, "README.md")), null, files[0]));
  files.forEach((f, i) => fs.writeFileSync(path.join(out, f.replace(".md", ".html")), page(f, `${titles[f]} - ${w.book}`, body(path.join(source, f)), files[i - 1], files[i + 1])));
}

// The Turkish start page is index.html with the texts of start_tr.json, so both pages always show the same numbers.
function startPage() {
  const texts = JSON.parse(fs.readFileSync(path.join(here, "start_tr.json"), "utf8")), used = new Set();
  const say = (text) => {
    const key = text.replace(/\s+/g, " ").trim();
    if (/^\d+%$/.test(key)) return text.replace(key, "%" + key.slice(0, -1));
    if (!/\p{L}{2}/u.test(key.replace(/&\w+;/g, ""))) return text;
    if (/^[\d.]+ mm(\/yr)?$/.test(key)) return text.replace("/yr", "/yıl");
    if (!(key in texts)) { problems++; console.error(`index.html: no Turkish text for ${JSON.stringify(key)}`); return text; }
    used.add(key);
    return text.replace(/^(\s*)[\s\S]*?(\s*)$/, (m, a, b) => a + texts[key] + b);
  };
  const html = fs.readFileSync(path.join(site, "index.html"), "utf8")
    .replace('<a class="language" href="tr/" hreflang="tr" lang="tr">Türkçe</a>', '<a class="language" href="../" hreflang="en" lang="en"></a>')
    .split(/(<!--[\s\S]*?-->|<(script|style|pre|code|picture)\b[\s\S]*?<\/\2>|<[^>]+>)/)
    .filter((part, i) => i % 3 !== 2)
    .map((part, i) => i % 2 === 0 ? say(part) : /^<(meta name="description"|meta property="og:(description|title)")/.test(part) ? part.replace(/content="([^"]*)"/, (m, t) => `content="${say(t)}"`)
      : part.replace(/(aria-label|alt|data-axis)="([^"]*)"/g, (m, a, t) => a === "alt" && t === "PyGNSSLab" ? m : `${a}="${say(t)}"`))
    .join("")
    .replace('<html lang="en">', '<html lang="tr">').replace('hreflang="en" lang="en"></a>', 'hreflang="en" lang="en">English</a>')
    .replace(/((?:href|src|srcset|poster)=")assets\//g, "$1../assets/").replace('<track kind="subtitles" srclang="tr"', '<track default kind="subtitles" srclang="tr"').replace('<a class="brand" href="/">', '<a class="brand" href="/tr/">')
    .replace(`content="${home}/"`, `content="${home}/tr/"`);
  for (const key of Object.keys(texts)) if (!used.has(key)) { problems++; console.error(`start_tr.json: ${JSON.stringify(key)} is not in index.html`); }
  fs.mkdirSync(path.join(site, "tr"), { recursive: true });
  fs.writeFileSync(path.join(site, "tr/index.html"), html);
}

if (printing) printBook(process.argv[5] || "en");
else {
  const ka = path.join(site, "assets/katex");
  fs.rmSync(ka, { recursive: true, force: true });
  fs.mkdirSync(path.join(ka, "fonts"), { recursive: true });
  for (const f of fs.readdirSync(path.join(katexFiles, "fonts"))) if (f.endsWith(".woff2")) fs.copyFileSync(path.join(katexFiles, "fonts", f), path.join(ka, "fonts", f));
  fs.writeFileSync(path.join(ka, "katex.min.css"), fs.readFileSync(path.join(katexFiles, "katex.min.css"), "utf8").replace(/,url\([^)]*\.(woff|ttf)\) format\("[^"]*"\)/g, ""));
  fs.copyFileSync(path.join(path.dirname(katexFiles), "LICENSE"), path.join(ka, "LICENSE"));
  startPage();
  pages("en");
  pages("tr");
}
console.log(`${files.length} chapters and appendices, ${problems} problems`);
process.exitCode = problems ? 1 : 0;
