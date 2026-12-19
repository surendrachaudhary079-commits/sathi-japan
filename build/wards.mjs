// JapanMates build step: one garbage page per ward (Niigata City, Shinjuku, Fukuoka City),
// in English and Nepali, made from areas.js so they always match the garbage calendar.
// Each page lists every town's collection days as plain text, links the city's own page and
// says how long the data is valid. Used by build/prerender.mjs; never edit the output by hand.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

export function loadAreas(root) {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, "areas.js"), "utf8"), ctx);
  return ctx.window.SATHI_AREAS;
}

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const neName = (p) => "ne-" + p;
const ORDER = [1, 2, 3, 4, 5, 6, 0];   // Monday first
const L = {
  en: {
    days: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    dshort: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    nth: ["", "1st", "2nd", "3rd", "4th", "5th"], and: " & ", list: ", ", short: true,
    every: (d) => "Every " + d, nthOf: (n, d) => n + " " + d, off: (m) => ` (not in ${m})`,
    date: (iso, M) => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${M[m - 1]} ${y}`; },
    title: (w, c) => `${w} garbage days by town, ${c}`,
    h1: (w, c) => `Garbage days in ${w}, ${c}`,
    intro: (w, t) => `Find your town below to see which day each kind of garbage is collected in ${w}. ${t}`,
    put: (t) => `Put it out by ${t} on the collection day.`, putMany: (t) => `Put it out by ${t} on the collection day (your calendar below says which).`,
    night: "Put it out after dark, by midnight, on the collection day.",
    times: { "08:00": "8:00 AM", "08:30": "8:30 AM", "12:00": "noon" },
    updated: "Checked", valid: (d) => `Valid until ${d}`, source: "Official page", sourceCity: "City garbage rules",
    remind: "Get a free reminder the evening before", remindP: "Tap your town in the list to open it on the JapanMates garbage calendar, then turn on reminders.",
    holH: "Year-end and New Year",
    niiHol: "No collection on 1–3 January. On 31 December only burnable garbage is collected.",
    niiJan: "In January, some calendars move the monthly items one week later. Check your paper calendar.",
    stdHol: "No collection from 31 December to 3 January.",
    howH: "How to put each kind out", schedH: "Collection days by town",
    cal: (n) => `Calendar ${n}`, putBy: "put out by", towns: "Towns",
    multi: "* This town has more than one calendar. Find your number on the city map",
    emap: "City map (Japanese)", town: "Town",
    special: (o, t) => `Collection is different in this busy area. Ask the ${o}: ${t}.`,
    plasticFrom: "Plastic collection starts on 1 February 2027. Until then, plastic goes in burnable garbage.",
    nopl: "The city's plastic list doesn't show these areas yet. Check the plastic day search or ask your ward office.",
    plaSearch: "Plastic day search (Japanese)",
    bulkyH: "Large items", bulkyLink: "Book online",
    notOfficial: "Not official information. Rules can change, so check with your city office.",
    hubIntro: (c, n) => `${c} has ${n} wards. Pick yours to see the collection days for every town.`,
    wardsH: "Wards", townsN: (n) => `${n} towns`, cityTitle: (c) => `${c} garbage days by ward and town`, cityH1: (c) => `Garbage days in ${c}`,
    cityDesc: (c, n, w) => `${c}: garbage collection days for all ${n} towns in ${w} wards, in English and Nepali, from the city's official calendars. Valid until 31 March 2027.`,
    otherH: "Other areas", from: "from",
    calendarLink: "garbage.html", desc: (w, c, n) => `${w}, ${c}: collection days for burnable, recyclable and other garbage in all ${n} towns, in English and Nepali. Valid until 31 March 2027.`,
  },
  ne: {
    days: ["आइतबार", "सोमबार", "मंगलबार", "बुधबार", "बिहीबार", "शुक्रबार", "शनिबार"],
    dshort: ["आइत", "सोम", "मंगल", "बुध", "बिही", "शुक्र", "शनि"],
    months: ["जनवरी", "फेब्रुअरी", "मार्च", "अप्रिल", "मे", "जुन", "जुलाई", "अगस्ट", "सेप्टेम्बर", "अक्टोबर", "नोभेम्बर", "डिसेम्बर"],
    nth: ["", "पहिलो", "दोस्रो", "तेस्रो", "चौथो", "पाँचौं"], and: " र ", list: ", ",
    every: (d) => "हरेक " + d, nthOf: (n, d) => n + " " + d, off: (m) => ` (${m} बाहेक)`,
    date: (iso, M) => { const [y, m, d] = iso.split("-").map(Number); return `${M[m - 1]} ${d}, ${y}`; },
    title: (w, c) => `${c} ${w} – टाउन अनुसार फोहोर फाल्ने दिन`,
    h1: (w, c) => `${c} ${w} – फोहोर फाल्ने दिन`,
    intro: (w, t) => `${w} मा कुन दिन कुन फोहोर उठाइन्छ, तल आफ्नो टाउन खोज्नुहोस्। ${t}`,
    put: (t) => `फोहोर उठाउने दिन ${t} भित्र राख्नुहोस्।`, putMany: (t) => `फोहोर उठाउने दिन ${t} भित्र राख्नुहोस् (तलको आफ्नो क्यालेन्डरमा हेर्नुहोस्)।`,
    night: "फोहोर उठाउने दिन अँध्यारो भएपछि, रातको १२ बजेभित्र राख्नुहोस्।",
    times: { "08:00": "बिहान ८:००", "08:30": "बिहान ८:३०", "12:00": "दिउँसो १२:००" },
    updated: "जाँचेको", valid: (d) => `${d} सम्म मान्य`, source: "आधिकारिक पेज", sourceCity: "सिटीको फोहोर नियम",
    remind: "अघिल्लो बेलुका निःशुल्क रिमाइन्डर पाउनुहोस्", remindP: "सूचीमा आफ्नो टाउन थिच्नुहोस्, JapanMates फोहोर क्यालेन्डरमा खुल्छ, अनि रिमाइन्डर खोल्नुहोस्।",
    holH: "वर्षको अन्त्य र नयाँ वर्ष",
    niiHol: "जनवरी १–३ मा फोहोर उठाइँदैन। डिसेम्बर ३१ मा जल्ने फोहोर मात्र उठाइन्छ।",
    niiJan: "जनवरीमा केही क्यालेन्डरमा महिनामा एकपटक उठाइने फोहोर एक हप्ता पछि सर्छ। आफ्नो कागजी क्यालेन्डर हेर्नुहोस्।",
    stdHol: "डिसेम्बर ३१ देखि जनवरी ३ सम्म फोहोर उठाइँदैन।",
    howH: "कुन फोहोर कसरी राख्ने", schedH: "टाउन अनुसार फोहोर उठाउने दिन",
    cal: (n) => `क्यालेन्डर ${n}`, putBy: "राख्ने समय", towns: "टाउनहरू",
    multi: "* यो टाउनमा एकभन्दा बढी क्यालेन्डर छन्। सिटीको नक्सामा आफ्नो नम्बर हेर्नुहोस्",
    emap: "सिटीको नक्सा (जापानी)", town: "टाउन",
    special: (o, t) => `यो व्यस्त क्षेत्रमा संकलन फरक हुन्छ। ${o} लाई सोध्नुहोस्: ${t}।`,
    plasticFrom: "प्लास्टिक संकलन २०२७ फेब्रुअरी १ देखि सुरु हुन्छ। त्यसअघि प्लास्टिक जल्ने फोहोरमै जान्छ।",
    nopl: "सिटीको प्लास्टिक सूचीमा यी क्षेत्र अझै देखिँदैनन्। प्लास्टिक दिन खोज हेर्नुहोस् वा वार्ड कार्यालयमा सोध्नुहोस्।",
    plaSearch: "प्लास्टिक दिन खोज (जापानी)",
    bulkyH: "ठूला सामान", bulkyLink: "अनलाइन बुकिङ",
    notOfficial: "यो आधिकारिक जानकारी होइन। नियम बदलिन सक्छन्, त्यसैले आफ्नो सिटी कार्यालयमा जाँच्नुहोस्।",
    hubIntro: (c, n) => `${c} मा ${n} वटा वार्ड छन्। हरेक टाउनको फोहोर उठाउने दिन हेर्न आफ्नो वार्ड छान्नुहोस्।`,
    wardsH: "वार्डहरू", townsN: (n) => `${n} टाउन`, cityTitle: (c) => `${c} – वार्ड र टाउन अनुसार फोहोर फाल्ने दिन`, cityH1: (c) => `${c} – फोहोर फाल्ने दिन`,
    cityDesc: (c, n, w) => `${c}: ${w} वटा वार्डका सबै ${n} टाउनको फोहोर उठाउने दिन, नेपाली र अंग्रेजीमा, सिटीको आधिकारिक क्यालेन्डरबाट। २०२७ मार्च ३१ सम्म मान्य।`,
    otherH: "अरू क्षेत्र", from: "देखि",
    calendarLink: "ne-garbage.html", desc: (w, c, n) => `${c} ${w}: सबै ${n} टाउनको जल्ने, पुन: प्रयोग हुने र अरू फोहोर उठाउने दिन, नेपाली र अंग्रेजीमा। २०२७ मार्च ३१ सम्म मान्य।`,
  },
};
const JA_D = ["日", "月", "火", "水", "木", "金", "土"];

// "Every Mon, Thu (月・木)" / "2nd & 4th Wed (水)" / several clauses joined by "; "
function daysText(rule, t) {
  const parts = rule.c.map((cl) => {
    const d = ORDER.filter((x) => cl.d.includes(x));
    const names = d.map((x) => (t.short && d.length > 1 ? t.dshort[x] : t.days[x])).join(t.list);
    const ja = ` (${d.map((x) => JA_D[x]).join("・")})`;
    if (!cl.n) return t.every(names) + ja;
    return t.nthOf(cl.n.map((n) => t.nth[n]).join(t.and), names) + ja;
  });
  let s = parts.join("; ");
  if (rule.off && rule.off.length) s += t.off(rule.off.map((m) => t.months[m - 1]).join(t.list));
  return s;
}
const catName = (c, lang) => `${c.icon} ${lang === "ne" ? c.ne : c.en}`;

export function wardPages(A) {
  const pages = [];
  for (const c of A.cities) {
    if (c.id === "shinjuku") pages.push({ file: "garbage-shinjuku.html", city: c, ward: null, towns: c.towns.map((t, i) => [t, i]) });
    else for (const w of c.wards || []) {
      const towns = c.towns.map((t, i) => [t, i]).filter(([t]) => t.w === w.id);
      if (towns.length) pages.push({ file: `garbage-${c.id}-${w.id}.html`, city: c, ward: w, towns });
    }
    if (c.wards && c.wards.length) pages.push({ file: `garbage-${c.id}.html`, city: c, ward: null, hub: true, towns: c.towns.map((t, i) => [t, i]) });
  }
  return pages;
}

function cityLabel(c, lang) { return c.id === "shinjuku" ? (lang === "ne" ? "टोकियो" : "Tokyo") : c.name[lang]; }
function wardLabel(pg, lang) { return pg.hub ? (lang === "ne" ? "सबै वार्ड" : "All wards") : pg.ward ? pg.ward[lang] : (lang === "ne" ? "सिन्जुकु" : "Shinjuku"); }
function jaLabel(pg) { return pg.ward && !pg.hub ? pg.city.name.ja + pg.ward.ja : pg.city.name.ja; }

export function wardHtml(A, pg, lang, all) {
  const t = L[lang], c = pg.city, M = t.months, SITE = "https://www.japanmates.com";
  const W = wardLabel(pg, lang), C = cityLabel(c, lang);
  const self = lang === "ne" ? neName(pg.file) : pg.file;
  const area = (i) => `${t.calendarLink}?area=${c.id}.${i}`;
  const off = pg.ward && pg.ward.url ? pg.ward.url : c.source;
  const tl = (town) => `<span lang="ja">${esc(town.ja)}</span>${town.ro ? ` (${esc(town.ro)})` : ""}`;
  let put, sched = "", notes = [];

  if (pg.hub) {
    const ws = all.filter((p) => p.city === c && !p.hub);
    put = t.hubIntro(c.name[lang], ws.length);
    sched = `<ul class="wl">${ws.map((p) => `<li><a href="${lang === "ne" ? neName(p.file) : p.file}"><b>${esc(p.ward[lang])}</b> <span lang="ja">(${esc(p.ward.ja)})</span></a> · ${esc(t.townsN(new Set(p.towns.map(([x]) => x.ja)).size))}${p.ward.url ? ` · <a href="${esc(p.ward.url)}" target="_blank" rel="noopener">${esc(t.source)} ↗</a>` : ""}</li>`).join("")}</ul>`;
  } else if (c.type === "cal") {
    const ids = [...new Set(pg.towns.map(([tw]) => tw.cal))].sort((a, b) => c.calendars[a].name.localeCompare(c.calendars[b].name, "ja", { numeric: true }));
    const times = [...new Set(ids.map((id) => c.calendars[id].put))].sort();
    put = (times.length > 1 ? t.putMany : t.put)(times.map((x) => t.times[x] || x).join(lang === "ne" ? " वा " : " or "));
    let anyMulti = false;
    for (const id of ids) {
      const cal = c.calendars[id];
      const rows = c.categories.filter((cg) => cal.r[cg.id]).map((cg) => `<li><b>${esc(catName(cg, lang))}:</b> ${esc(daysText(cal.r[cg.id], t))}</li>`).join("");
      const tw = pg.towns.filter(([x]) => x.cal === id).map(([x, i]) => { anyMulti ||= !!x.multi; return `<a href="${area(i)}">${tl(x)}${x.multi ? "*" : ""}</a>`; }).join("、");
      sched += `<article class="cal"><h3>${esc(t.cal(cal.name))} <small>· ${esc(t.putBy)} ${esc(t.times[cal.put] || cal.put)} · <a href="${esc(cal.url)}" target="_blank" rel="noopener">${esc(t.source)} ↗</a></small></h3><ul class="days">${rows}</ul><p class="tw"><b>${esc(t.towns)}:</b> ${tw}</p></article>`;
    }
    if (anyMulti) notes.push(`${esc(t.multi)}: <a href="${esc(c.emap)}" target="_blank" rel="noopener">${esc(t.emap)} ↗</a>${pg.ward.tel ? ` · 📞 ${esc(pg.ward.tel)}` : ""}`);
  } else {
    put = c.night ? t.night : t.put(t.times[c.putOutBy] || t.times["08:00"]);
    const cats = c.categories;
    const ruleOf = (tw, cg) => {
      if (c.type === "wk") { const p = c.patterns[tw.p]; return p[cg.id] ? daysText(p[cg.id], t) : "–"; }
      if (cg.id === "res") return daysText({ c: [{ d: tw.res }] }, t);
      if (cg.id === "burn") return daysText({ c: [{ d: tw.burn }] }, t);
      if (cg.id === "metal") return daysText({ c: [{ d: [tw.metal.wd], n: tw.metal.nth }] }, t);
      return "–";
    };
    const head = `<tr><th scope="col">${esc(t.town)}</th>${cats.map((cg) => `<th scope="col">${esc(catName(cg, lang))}${cg.from ? ` <small>(${esc(t.from === "from" ? "from " + t.date(cg.from, M) : t.date(cg.from, M) + " " + t.from)})</small>` : ""}</th>`).join("")}</tr>`;
    const body = pg.towns.map(([tw, i]) => {
      const name = `<th scope="row"><a href="${area(i)}">${tl(tw)}</a>${tw.note && !tw.ja.includes(tw.note) ? `<br><small lang="ja">${esc(tw.note)}</small>` : ""}</th>`;
      if (tw.special) { const o = c.offices[tw.office]; return `<tr>${name}<td colspan="${cats.length}">${esc(t.special(lang === "ne" ? o.ja : o.en, o.tel))}</td></tr>`; }
      return `<tr>${name}${cats.map((cg) => `<td>${esc(cg.id === "plastic" && tw.nopl ? "?" : ruleOf(tw, cg))}</td>`).join("")}</tr>`;
    }).join("");
    sched = `<div class="tbl"><table><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
    if (cats.some((cg) => cg.from)) notes.push(esc(t.plasticFrom));
    if (pg.towns.some(([tw]) => tw.nopl) && c.plasticSearch) notes.push(`${esc(t.nopl)} <a href="${esc(c.plasticSearch)}" target="_blank" rel="noopener">${esc(t.plaSearch)} ↗</a>`);
  }

  const hol = c.type === "cal"
    ? `<p>${esc(t.niiHol)}</p>${pg.towns.some(([tw]) => c.calendars[tw.cal].jan) ? `<p>${esc(t.niiJan)}</p>` : ""}`
    : `<p>${esc(t.stdHol)}</p>`;
  const how = c.categories.filter((cg) => cg.how).map((cg) => `<li><b>${esc(catName(cg, lang))}</b> <span lang="ja">(${esc(cg.ja)})</span>: ${esc(cg.how[lang])}</li>`).join("");
  const bulky = c.bulky ? `<section><h2>${esc(t.bulkyH)}</h2><p>${esc(c.bulky[lang])}${c.bulky.url ? ` <a href="${esc(c.bulky.url)}" target="_blank" rel="noopener">${esc(t.bulkyLink)} ↗</a>` : ""}</p></section>` : "";
  const others = A.cities.map((cc) => {
    const ps = all.filter((p) => p.city === cc).sort((a, b) => (b.hub ? 1 : 0) - (a.hub ? 1 : 0));
    return `<p><b>${esc(cc.name[lang])}:</b> ${ps.map((p) => p === pg ? `<b>${esc(wardLabel(p, lang))}</b>` : `<a href="${lang === "ne" ? neName(p.file) : p.file}">${esc(wardLabel(p, lang))}</a>`).join(" · ")}</p>`;
  }).join("");
  const desc = pg.hub ? t.cityDesc(c.name[lang], new Set(pg.towns.map(([x]) => x.ja)).size, all.filter((p) => p.city === c && !p.hub).length) : t.desc(W, C, new Set(pg.towns.map(([x]) => x.ja)).size);
  const TITLE = pg.hub ? t.cityTitle(c.name[lang]) : t.title(W, C), H1 = pg.hub ? t.cityH1(c.name[lang]) : t.h1(W, C);
  const INTRO = pg.hub ? put : t.intro(W, put);
  const SCHED_H = pg.hub ? t.wardsH : t.schedH;
  const ld = { "@context": "https://schema.org", "@type": "WebPage", name: H1, inLanguage: lang, url: `${SITE}/${self}`, dateModified: c.lastChecked,
    isBasedOn: off, publisher: { "@type": "Organization", name: "JapanMates", url: SITE + "/" },
    about: { "@type": "Place", name: jaLabel(pg), address: { "@type": "PostalAddress", addressCountry: "JP", addressLocality: jaLabel(pg) } } };
  const other = lang === "ne" ? pg.file : neName(pg.file);

  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(TITLE)} (${esc(jaLabel(pg))}) | JapanMates${lang === "ne" ? " जापानमेट्स" : ""}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="JapanMates">
<meta property="og:title" content="${esc(H1)}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}/${self}">
<meta property="og:image" content="${SITE}/og.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0F6B57">
<link rel="manifest" href="manifest.json">
<link rel="icon" href="icon-192.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Mukta:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="theme.css">
<style>
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-padding-top:80px}
body{margin:0;background:var(--sx-paper);color:var(--sx-text);font:400 17px/1.6 var(--sx-f)}
a{color:var(--sx-green)}
:focus-visible{outline:3px solid var(--sx-blue);outline-offset:3px;border-radius:8px}
.wrap{max-width:960px;margin:0 auto;padding:0 16px}
h1{font-size:clamp(28px,6vw,40px);line-height:1.15;margin:26px 0 8px;color:var(--sx-green);font-weight:800;letter-spacing:-.02em}
h2{font-size:22px;margin:0 0 10px;font-weight:800}
h3{font-size:18px;margin:0 0 6px}
h3 small{font-weight:500;color:var(--sx-muted);font-size:14px}
section{background:var(--sx-card);border:1px solid var(--sx-line);border-radius:22px;box-shadow:var(--sx-shadow);padding:20px;margin-top:18px}
section p{margin:0 0 10px}
.muted{color:var(--sx-muted)}
.meta{font-size:15px}
.btn{display:inline-flex;align-items:center;gap:8px;min-height:46px;padding:0 16px;border-radius:12px;font-weight:700;text-decoration:none;background:var(--sx-green);color:#fff}
@media (prefers-color-scheme:dark){.btn{color:#0B1715}}
.note{background:var(--sx-butter);border-radius:14px;padding:10px 14px;margin:10px 0 0}
ul{margin:0;padding-left:20px}
li{margin:0 0 4px}
.cal{border-top:1px solid var(--sx-line);padding:14px 0}
.cal:first-of-type{border-top:0;padding-top:0}
.tw{font-size:15px;margin:6px 0 0}
.tw a{text-decoration:none}
.wl{list-style:none;padding:0}
.wl li{padding:8px 0;border-bottom:1px solid var(--sx-line)}
.tbl{overflow-x:auto;margin:0 -6px}
table{border-collapse:collapse;font-size:14px;min-width:640px;width:100%}
th,td{border-bottom:1px solid var(--sx-line);padding:7px 6px;text-align:left;vertical-align:top}
thead th{position:sticky;top:0;background:var(--sx-card)}
tbody th{font-weight:600}
tbody th a{text-decoration:none}
</style>
</head>
<body>
<header id="sxHead"></header>
<main class="wrap" id="main">
  <h1>${esc(H1)} <small lang="ja" class="muted" style="font-size:.5em;font-weight:600">${esc(jaLabel(pg))}</small></h1>
  <p class="lead">${esc(INTRO)}</p>
  <p class="muted meta">${esc(t.updated)}: ${esc(t.date(c.lastChecked, M))} · ${esc(t.valid(t.date(c.validUntil, M)))} · <a href="${esc(off)}" target="_blank" rel="noopener">${esc(t.source)} ↗</a>${pg.ward && c.source !== off ? ` · <a href="${esc(c.source)}" target="_blank" rel="noopener">${esc(t.sourceCity)} ↗</a>` : ""}</p>
  <p class="note">⚠️ ${esc(t.notOfficial)}</p>
  <p><a class="btn" href="${t.calendarLink}">🔔 ${esc(t.remind)}</a></p>
  <p class="muted">${esc(t.remindP)}</p>

  <section aria-labelledby="sH">
    <h2 id="sH">${esc(SCHED_H)}</h2>
    ${notes.map((n) => `<p class="note">${n}</p>`).join("")}
    ${sched}
  </section>
  <section aria-labelledby="hH">
    <h2 id="hH">${esc(t.holH)}</h2>
    ${hol}
  </section>
  <section aria-labelledby="wH">
    <h2 id="wH">${esc(t.howH)}</h2>
    <ul>${how}</ul>
  </section>
  ${bulky}
  <section aria-labelledby="oH">
    <h2 id="oH">${esc(t.otherH)}</h2>
    ${others}
  </section>
</main>
<footer id="sxFoot"></footer>
<script src="site.js"></script>
<script>
(function(){var first=true;if(!window.Sathi)return;Sathi.onLang(function(l){
  var want=l==="ne"?"ne":"en";if(want==="${lang}"){first=false;return}
  if(first&&"${lang}"==="ne"){first=false;return}
  location.replace("${other}"+location.hash)})})();
</script>
</body>
</html>
`;
}

// A short "Garbage days by ward" list for the main garbage page.
export function hubHtml(A, all, lang) {
  const t = L[lang];
  const rows = A.cities.map((cc) => {
    const ps = all.filter((p) => p.city === cc).sort((a, b) => (b.hub ? 1 : 0) - (a.hub ? 1 : 0));
    return `<p><b>${esc(cc.name[lang])}</b> <small>(${esc(t.updated)}: ${esc(t.date(cc.lastChecked, t.months))} · <a href="${esc(cc.source)}" target="_blank" rel="noopener">${esc(t.source)} ↗</a>)</small>: ${ps.map((p) => `<a href="${lang === "ne" ? neName(p.file) : p.file}">${esc(wardLabel(p, lang))}</a>`).join(" · ")}</p>`;
  }).join("");
  const h = lang === "ne" ? "वार्ड अनुसार फोहोर फाल्ने दिन" : "Garbage days by ward";
  const p = lang === "ne" ? "हरेक टाउनको दिन एकै पेजमा, सिटीको आधिकारिक पेजको लिंकसहित।" : "Every town's days on one page, with a link to the city's own page.";
  return `<section class="card" style="margin-top:16px" id="byWard" aria-labelledby="byWardH"><div class="hd"><h2 id="byWardH">${h}</h2></div><p style="margin:-4px 0 12px;color:var(--muted);font-size:15.5px">${p}</p>${rows}<p style="margin:10px 0 0;color:var(--muted);font-size:15px">⚠️ ${esc(t.notOfficial)}</p></section>`;
}
