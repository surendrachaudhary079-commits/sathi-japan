// JapanMates build step (runs on Vercel at every deploy).
// Copies the site into dist/ and, for each public page, runs its JavaScript once in a
// simulated browser (jsdom) so the finished text is in the HTML itself. Search engines
// and AI tools that don't run JavaScript can then read every page. Each page also gets a
// Nepali copy (ne-<page>.html, home: ne.html) so Nepali text can be found too.
// You never run this yourself: keep editing the normal files and upload as before.
import fs from "node:fs";
import path from "node:path";
import { JSDOM, ResourceLoader, VirtualConsole } from "jsdom";
import { loadAreas, wardPages, wardHtml, hubHtml } from "./wards.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.join(ROOT, "dist");
const SITE = "https://www.japanmates.com";
const PAGES = ["index.html", "garbage.html", "guides.html", "visa.html", "spouse.html", "checklists.html",
  "driving.html", "deadlines.html", "letter.html", "rate.html", "events.html", "translate.html",
  "card.html", "about.html", "privacy.html"];
const COPY = /\.(html|js|css|png|jpg|jpeg|webp|svg|ico|json|ics|txt|xml)$/i;
const SKIP = new Set(["package.json", "package-lock.json", "vercel.json"]);

const neName = (p) => (p === "index.html" ? "ne.html" : "ne-" + p);
const urlOf = (file) => SITE + "/" + (file === "index.html" ? "" : file);

// 1. Copy the site's own files (not README, SQL, build scripts or node_modules).
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
for (const f of fs.readdirSync(ROOT)) {
  const full = path.join(ROOT, f);
  if (fs.statSync(full).isFile() && COPY.test(f) && !SKIP.has(f)) fs.copyFileSync(full, path.join(OUT, f));
}

// 2. Render each page.
class Local extends ResourceLoader {
  fetch(url) {
    const u = new URL(url);
    if (u.origin !== SITE) return Promise.resolve(Buffer.from(""));   // fonts, CDNs: not needed
    if (/\.css$/.test(u.pathname)) return Promise.resolve(Buffer.from(""));
    const f = path.join(ROOT, decodeURIComponent(u.pathname));
    return fs.promises.readFile(f).catch(() => Buffer.from(""));
  }
}
function stubs(w, lang) {
  try { w.localStorage.setItem("lang", lang); } catch (e) {}
  w.fetch = () => Promise.reject(new Error("no network during build"));
  w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.scrollTo = () => {};
  w.HTMLCanvasElement.prototype.getContext = () => null;
}
async function render(page, lang, src = fs.readFileSync(path.join(ROOT, page), "utf8")) {
  const vc = new VirtualConsole();          // page errors (no canvas, no network) are expected here
  const dom = new JSDOM(src, {
    url: SITE + "/" + (lang === "ne" ? neName(page) : page), runScripts: "dangerously", resources: new Local(),
    pretendToBeVisual: true, virtualConsole: vc, beforeParse: (w) => stubs(w, lang),
  });
  await new Promise((r) => { dom.window.addEventListener("load", r); setTimeout(r, 8000); });
  await new Promise((r) => setTimeout(r, 800));
  const d = dom.window.document;
  d.documentElement.lang = lang;
  const head = d.head;
  head.querySelectorAll('link[rel="canonical"], link[rel="alternate"][hreflang]').forEach((e) => e.remove());
  const add = (attrs) => { const l = d.createElement("link"); for (const k in attrs) l.setAttribute(k, attrs[k]); head.appendChild(l); };
  add({ rel: "canonical", href: urlOf(lang === "ne" ? neName(page) : page) });
  add({ rel: "alternate", hreflang: "en", href: urlOf(page) });
  add({ rel: "alternate", hreflang: "ne", href: urlOf(neName(page)) });
  add({ rel: "alternate", hreflang: "x-default", href: urlOf(page) });
  if (lang === "ne") {   // Nepali title and description from the page's own Nepali heading and first paragraph
    const h1 = d.querySelector("main h1, h1"), p = [...d.querySelectorAll("main p, p")].find((x) => x.textContent.trim().length > 40);
    const clean = (t) => t.replace(/\s+/g, " ").trim();
    const parts = h1 ? [...h1.childNodes].map((n) => clean(n.textContent)).filter(Boolean) : [];
    const ne = parts.filter((t) => /[\u0900-\u097F]/.test(t));
    if (ne.length) d.title = ne.join(" – ") + " | JapanMates जापानमेट्स";
    const md = head.querySelector('meta[name="description"]');
    if (md && p && /[\u0900-\u097F]/.test(p.textContent)) md.setAttribute("content", clean(p.textContent).slice(0, 160));
  }
  if (lang === "ne") {   // a Nepali address always opens in Nepali, and the choice is remembered as before
    const s = d.createElement("script");
    s.textContent = 'try{localStorage.setItem("lang","ne")}catch(e){}';
    head.insertBefore(s, head.firstChild);
  }
  const html = "<!DOCTYPE html>\n" + d.documentElement.outerHTML;
  dom.window.close();
  return html;
}
const words = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>/g, " ").replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
// One garbage page per ward, made from areas.js (see build/wards.mjs).
const AREAS = loadAreas(ROOT);
const WARDS = wardPages(AREAS);
for (const page of PAGES) {
  for (const lang of ["en", "ne"]) {
    let html = await render(page, lang);
    if (page === "garbage.html") html = html.replace(/<\/main>/, hubHtml(AREAS, WARDS, lang) + "</main>");
    fs.writeFileSync(path.join(OUT, lang === "ne" ? neName(page) : page), html);
    console.log(`${lang} ${page}: ${words(html)} words`);
  }
}
for (const w of WARDS) {
  for (const lang of ["en", "ne"]) {
    const html = await render(w.file, lang, wardHtml(AREAS, w, lang, WARDS));
    fs.writeFileSync(path.join(OUT, lang === "ne" ? neName(w.file) : w.file), html);
    console.log(`${lang} ${w.file}: ${words(html)} words`);
  }
}

// 3. Sitemap with both languages.
const today = new Date().toISOString().slice(0, 10);
const alt = (p) => `<xhtml:link rel="alternate" hreflang="en" href="${urlOf(p)}"/><xhtml:link rel="alternate" hreflang="ne" href="${urlOf(neName(p))}"/>`;
const sm = [...PAGES, ...WARDS.map((w) => w.file)].flatMap((p) => [urlOf(p), urlOf(neName(p))].map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod>${alt(p)}</url>`));
fs.writeFileSync(path.join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${sm.join("\n")}\n</urlset>\n`);
console.log("done");
