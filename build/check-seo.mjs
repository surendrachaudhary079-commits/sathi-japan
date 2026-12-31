// Checks the search and share tags that build/seo.mjs gives every page, without the full build.
// Run: node build/check-seo.mjs   (needs nothing installed). Prints problems, or "all good".
// It runs finishHead() on each page's source (and on each ward page from build/wards.mjs) and
// checks canonical, language links, share link, title, description and the sitemap together.
// What it can't see: the Nepali titles the full build takes from each page's Nepali heading.
import fs from "node:fs";
import path from "node:path";
import { PAGES, neName, urlOf, finishHead, sitemapXml } from "./seo.mjs";
import { loadAreas, wardPages, wardHtml } from "./wards.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const AREAS = loadAreas(ROOT);
const WARDS = wardPages(AREAS);
const problems = [];
const bad = (url, msg) => problems.push(`${url}: ${msg}`);

const all = (html, re) => [...html.matchAll(re)];
const attr = (tag, name) => (tag.match(new RegExp(`\\b${name}=(["'])([\\s\\S]*?)\\1`, "i")) || [])[2];
const headOf = (html) => html.slice(0, html.search(/<\/head>/i));

// 1. Every page in both languages.
const pages = new Map();   // url -> { file, lang, alt: {en, ne, x-default} }
const sources = [
  ...PAGES.map((p) => ({ file: p, src: (lang) => fs.readFileSync(path.join(ROOT, p), "utf8") })),
  ...WARDS.map((w) => ({ file: w.file, src: (lang) => wardHtml(AREAS, w, lang, WARDS) })),
];
const titles = { en: new Map(), ne: new Map() };
for (const { file, src } of sources) {
  for (const lang of ["en", "ne"]) {
    const en = urlOf(file), ne = urlOf(neName(file)), self = lang === "ne" ? ne : en;
    const html = finishHead(src(lang), { lang, en, ne });
    if (finishHead(html, { lang, en, ne }) !== html) bad(self, "running the fix twice changes the page");
    const head = headOf(html);
    const canon = all(head, /<link\b[^>]*\brel=["']canonical["'][^>]*>/gi).map((m) => attr(m[0], "href"));
    if (canon.length !== 1 || canon[0] !== self) bad(self, `canonical ${JSON.stringify(canon)}`);
    const og = all(head, /<meta\b[^>]*\bproperty=["']og:url["'][^>]*>/gi).map((m) => attr(m[0], "content"));
    if (og.length !== 1 || og[0] !== self) bad(self, `share link (og:url) ${JSON.stringify(og)}`);
    const alt = {};
    for (const m of all(head, /<link\b[^>]*\bhreflang=[^>]*>/gi)) {
      const h = attr(m[0], "hreflang");
      if (alt[h]) bad(self, `two hreflang="${h}" links`);
      if (attr(m[0], "rel") !== "alternate") bad(self, `hreflang="${h}" link is not rel=alternate`);
      alt[h] = attr(m[0], "href");
    }
    if (alt.en !== en || alt.ne !== ne || alt["x-default"] !== en || Object.keys(alt).length !== 3)
      bad(self, `language links ${JSON.stringify(alt)}`);
    if (/jm:(title|description)-ne/.test(html)) bad(self, "build-only Nepali title/description tag left in the page");
    const title = (head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1]?.trim();
    const desc = all(head, /<meta\b[^>]*\bname=["']description["'][^>]*>/gi).map((m) => attr(m[0], "content"));
    if (!title) bad(self, "no title");
    if (file !== "events-admin.html" && (desc.length !== 1 || !desc[0].trim())) bad(self, `description ${JSON.stringify(desc)}`);
    if (title) (titles[lang].get(title) || titles[lang].set(title, []).get(title)).push(self);
    pages.set(self, { file, lang, alt, title, desc: desc[0] });
  }
}
// Each language link must point back (reciprocal).
for (const [url, p] of pages) {
  for (const h of ["en", "ne"]) {
    const other = pages.get(p.alt[h]);
    if (!other) bad(url, `hreflang="${h}" points to a page that isn't built: ${p.alt[h]}`);
    else if (other.alt.en !== p.alt.en || other.alt.ne !== p.alt.ne) bad(url, `hreflang="${h}" page doesn't point back`);
  }
}
// English titles must all differ (Nepali ones come from the full build, see top).
for (const [t, urls] of titles.en) if (urls.length > 1) bad(urls.join(", "), `same title "${t}"`);
// The privacy pages, which used to share one English title and have no description.
const pe = pages.get(urlOf("privacy.html")), pn = pages.get(urlOf(neName("privacy.html")));
const deva = /[\u0900-\u097F]/;
if (!pn || pn.title === pe.title || !deva.test(pn.title)) bad(urlOf(neName("privacy.html")), `title not Nepali: ${pn?.title}`);
if (!pn || pn.desc === pe.desc || !deva.test(pn.desc || "")) bad(urlOf(neName("privacy.html")), `description not Nepali: ${pn?.desc}`);

// 2. Sitemap: exactly the built pages, with the same language links.
const sm = sitemapXml([...PAGES, ...WARDS.map((w) => w.file)], { urlOf, neName, today: "2000-01-01" });
const rows = all(sm, /<url>([\s\S]*?)<\/url>/g).map((m) => m[1]);
const listed = new Set();
for (const r of rows) {
  const loc = (r.match(/<loc>(.*?)<\/loc>/) || [])[1];
  listed.add(loc);
  const p = pages.get(loc);
  if (!p) { bad(loc, "in the sitemap but not built"); continue; }
  const alt = Object.fromEntries(all(r, /<xhtml:link[^>]*>/g).map((m) => [attr(m[0], "hreflang"), attr(m[0], "href")]));
  if (JSON.stringify(alt) !== JSON.stringify(p.alt)) bad(loc, `sitemap language links ${JSON.stringify(alt)} differ from the page's`);
}
for (const url of pages.keys()) if (!listed.has(url)) bad(url, "built but not in the sitemap");

console.log(`${pages.size} pages checked, ${rows.length} sitemap entries.`);
console.log(problems.length ? problems.join("\n") : "all good");
process.exit(problems.length ? 1 : 0);
