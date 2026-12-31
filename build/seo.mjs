// JapanMates build step: search and share tags. finishHead() fixes each finished page's <head>
// after prerender.mjs has run it; sitemapXml() writes the sitemap with the same language links.
// - canonical: the page's own address.
// - Language links (hreflang): every page names its English and Nepali copy, and English as the
//   default, so Google knows the two pages are translations of each other.
// - Share link (og:url): the page's own address, so a shared Nepali page opens in Nepali.
// - A page can give its Nepali title and description in two meta tags, used for its ne- copy:
//     <meta name="jm:title-ne" content="...">
//     <meta name="jm:description-ne" content="...">
//   Without them the Nepali title comes from the page's Nepali heading, as before.
//   Both tags are removed from the finished pages.
// Plain text work only (no simulated browser), so build/check-seo.mjs can test it on its own.

export const SITE = "https://www.japanmates.com";
export const PAGES = ["index.html", "garbage.html", "guides.html", "visa.html", "spouse.html", "checklists.html",
  "driving.html", "deadlines.html", "letter.html", "rate.html", "events.html", "translate.html",
  "card.html", "about.html", "privacy.html"];
export const neName = (p) => (p === "index.html" ? "ne.html" : "ne-" + p);
export const urlOf = (file) => SITE + "/" + (file === "index.html" ? "" : file);

const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const metaRe = (attr, name, flags = "i") =>
  new RegExp(`<meta\\b[^>]*\\b${attr}=["']${reEsc(name)}["'][^>]*>\\s*`, flags);
const contentOf = (tag) => (tag && (tag.match(/\bcontent=(["'])([\s\S]*?)\1/i) || [])[2]) ?? null;
const attrEsc = (s) => String(s).replace(/&(?!(?:[a-z]+|#\d+|#x[0-9a-f]+);)/gi, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** html: a finished page. lang: "en" or "ne". en, ne: full addresses of the English and Nepali copy. */
export function finishHead(html, { lang, en, ne }) {
  const headEnd = html.search(/<\/head>/i);
  if (headEnd < 0) return html;
  let head = html.slice(0, headEnd);
  const rest = html.slice(headEnd);
  const self = lang === "ne" ? ne : en;

  // Nepali title and description given by the page itself.
  const titleNe = contentOf((head.match(metaRe("name", "jm:title-ne")) || [])[0]);
  const descNe = contentOf((head.match(metaRe("name", "jm:description-ne")) || [])[0]);
  head = head.replace(metaRe("name", "jm:title-ne", "gi"), "").replace(metaRe("name", "jm:description-ne", "gi"), "");
  if (lang === "ne" && titleNe) {
    const t = `<title>${titleNe}</title>`;
    head = /<title\b[^>]*>[\s\S]*?<\/title>/i.test(head) ? head.replace(/<title\b[^>]*>[\s\S]*?<\/title>/i, t) : head + t;
  }
  if (lang === "ne" && descNe) {
    const tag = `<meta name="description" content="${attrEsc(descNe)}">`;
    head = metaRe("name", "description").test(head) ? head.replace(metaRe("name", "description"), tag) : head + tag;
  }

  // Share link = the page's own address.
  const og = `<meta property="og:url" content="${attrEsc(self)}">`;
  head = metaRe("property", "og:url").test(head) ? head.replace(metaRe("property", "og:url"), og) : head + og;

  // canonical and language links: drop any the page had, then add one set.
  head = head.replace(/<link\b[^>]*\brel=["']canonical["'][^>]*>\s*/gi, "")
             .replace(/<link\b[^>]*\bhreflang=[^>]*>\s*/gi, "");
  head += `<link rel="canonical" href="${attrEsc(self)}">`
        + `<link rel="alternate" hreflang="en" href="${attrEsc(en)}">`
        + `<link rel="alternate" hreflang="ne" href="${attrEsc(ne)}">`
        + `<link rel="alternate" hreflang="x-default" href="${attrEsc(en)}">`;

  return head + rest;
}

/** The sitemap: every page in both languages, each with the same language links as the page itself.
 *  pages: English file names. */
export function sitemapXml(pages, { urlOf, neName, today }) {
  const alt = (p) => `<xhtml:link rel="alternate" hreflang="en" href="${urlOf(p)}"/>`
    + `<xhtml:link rel="alternate" hreflang="ne" href="${urlOf(neName(p))}"/>`
    + `<xhtml:link rel="alternate" hreflang="x-default" href="${urlOf(p)}"/>`;
  const rows = pages.flatMap((p) => [urlOf(p), urlOf(neName(p))].map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod>${alt(p)}</url>`));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${rows.join("\n")}\n</urlset>\n`;
}
