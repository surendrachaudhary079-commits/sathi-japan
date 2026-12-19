"use strict";
// =====================================================================
// JapanMates – "Which bag?" item search on garbage.html
// Type an item in English, Nepali or Japanese; see how Niigata City or Shinjuku sorts it.
// Data: sorting-data.js (built by build/sorting.mjs from each city's official list), loaded on first use.
// The Japanese item names, categories and notes are the cities' own words. English and Nepali are our
// translation – they always appear next to the Japanese original.
// garbage.html calls JMSort.init(host) and JMSort.render(); host gives the language, the saved area's city
// and that area's collection day for a category.
// =====================================================================
(function () {
const DATA_URL = "sorting-data.js";
const SRC = {
  niigata: { url: "https://www.city.niigata.lg.jp/kurashi/gomi/gomishigen/gomidasi/niigata/chart/index.html",
    ja: "新潟市 分別早見表（50音順）", updated: "2024-11-01",
    none: "https://www.city.niigata.lg.jp/kurashi/gomi/gomishigen/gomidasi/syusyunasi/none.html" },
  shinjuku: { url: "https://www.city.shinjuku.lg.jp/seikatsu/seiso01_001025.html",
    ja: "新宿区 資源・ごみ分別辞典", updated: "2026-12-03" },
};
const NAME = { niigata: { en: "Niigata City", ne: "निगाता सिटी", ja: "新潟市" }, shinjuku: { en: "Shinjuku", ne: "सिन्जुकु", ja: "新宿区" } };
// Category: labels, colour and icon (same as the garbage calendar), and the calendar category it is collected with.
const RES = { en: " – Recyclables day", ne: " – रिसाइकल दिन" };
const CATS = {
  niigata: {
    burnable: { en: "Burnable garbage", ne: "जल्ने फोहोर", ja: "燃やすごみ", c: "#E4572E", i: "flame", day: "burnable" },
    nonburnable: { en: "Non-burnable garbage", ne: "नजल्ने फोहोर", ja: "燃やさないごみ", c: "#6C757D", i: "cup", day: "nonburnable" },
    plastic: { en: "Plastic packaging (プラ mark)", ne: "प्लास्टिक प्याकेजिङ (プラ चिन्ह भएको)", ja: "プラマーク容器包装", c: "#2A9D8F", i: "tub", day: "plastic" },
    pet: { en: "PET bottles", ne: "पेट बोतल", ja: "ペットボトル", c: "#3A86FF", i: "bottle", day: "pet" },
    paper: { en: "Old paper", ne: "पुरानो कागज", ja: "古紙類", c: "#8D6E63", i: "paper", day: "paper" },
    glass: { en: "Glass bottles (food, drink, cosmetics)", ne: "सिसाका बोतल (खाना, पेय, कस्मेटिक)", ja: "飲食用・化粧品びん", c: "#43AA8B", i: "glass", day: "glass" },
    cans: { en: "Food & drink cans", ne: "खाना र पेयका क्यान", ja: "飲食用缶", c: "#F4A261", i: "can", day: "cans" },
    special5: { en: "Special 5 items", ne: "विशेष ५ वस्तु", ja: "特定5品目", c: "#D62828", i: "battery", day: "special5" },
    branches: { en: "Branches, leaves & grass", ne: "हाँगा, पात र घाँस", ja: "枝葉・草", c: "#588157", i: "leaf", day: "branches" },
    bulky: { en: "Bulky garbage (booking needed)", ne: "ठूलो फोहोर (बुकिङ चाहिन्छ)", ja: "粗大ごみ", c: "#8A5A3C", i: "sofa" },
    none: { en: "The city doesn't collect this", ne: "सिटीले यो उठाउँदैन", ja: "排出禁止物", c: "#5B6770", i: "no" },
  },
  shinjuku: {
    burn: { en: "Burnable garbage", ne: "जल्ने फोहोर", ja: "燃やすごみ", c: "#E4572E", i: "flame", day: "burn" },
    metal: { en: "Metal, ceramics & glass garbage", ne: "धातु, माटोका भाँडा र सिसाको फोहोर", ja: "金属・陶器・ガラスごみ", c: "#6C757D", i: "cup", day: "metal" },
    resplastic: { en: "Resource plastic", ne: "पुन: प्रयोग हुने प्लास्टिक", ja: "資源プラスチック", c: "#2A9D8F", i: "tub", day: "res", res: 1 },
    paper: { en: "Old paper", ne: "पुरानो कागज", ja: "古紙", c: "#8D6E63", i: "paper", day: "res", res: 1 },
    bcp: { en: "Bottles, cans & PET bottles", ne: "बोतल, क्यान र PET बोतल", ja: "びん・缶・ペットボトル", c: "#3A86FF", i: "bottle", day: "res", res: 1 },
    spray: { en: "Spray cans, gas cartridges & batteries", ne: "स्प्रे क्यान, ग्यास क्यान र ब्याट्री", ja: "スプレー缶・カセットボンベ・乾電池", c: "#D62828", i: "battery", day: "res", res: 1 },
    bulky: { en: "Bulky garbage (booking needed)", ne: "ठूलो फोहोर (बुकिङ चाहिन्छ)", ja: "粗大ごみ", c: "#8A5A3C", i: "sofa" },
    none: { en: "The city doesn't collect this", ne: "सिटीले यो उठाउँदैन", ja: "収集不可", c: "#5B6770", i: "no" },
  },
};
const POPULAR = ["PET bottle", "Battery (dry cell)", "Spray can", "Frying pan", "Food waste", "Cardboard box",
  "Mobile phone / smartphone", "Futon / bedding", "Umbrella", "Bicycle"];
const L = {
  en: {
    h: "Which bag? Search an item", p: "Type an item in English, Nepali or Japanese – for example “PET bottle”, “ब्याट्री” or 「フライパン」.",
    ph: "e.g. battery, ब्याट्री, 電池", rules: "Rules for", common: "Often searched",
    loading: "Loading the list…", loadErr: "Couldn't load the list. Check your internet connection and try again.", retry: "Try again",
    none: (q, c) => `“${q}” isn't in ${c}'s list. Try a shorter or simpler word, or the Japanese name.`,
    count: (n, c) => `${n} found in ${c}'s list`, more: "Show more", or: "or",
    yourArea: "Your area", next: "next", resDay: "Put it out on Recyclables day (資源).",
    book: "Book a pickup", notColl: "Ask the shop or a specialist company.", notCollLink: "Garbage the city doesn't collect",
    depends: "Depends on the material or size – see the note.", trans: "English and Nepali are our translation. The Japanese is the city's own text.",
    src: "From", list: "official list", upd: "updated", checked: "checked", other: "Each city has its own rules.",
    notCovered: "Item search covers Niigata City and Shinjuku for now.", size: "Size or material can change the bag. When unsure, follow the official list and the notice at your collection point.",
    clear: "Clear",
  },
  ne: {
    h: "कुन झोलामा? सामान खोज्नुहोस्", p: "सामानको नाम नेपाली, अंग्रेजी वा जापानीमा लेख्नुहोस् – जस्तै “ब्याट्री”, “PET bottle” वा 「フライパン」।",
    ph: "जस्तै ब्याट्री, battery, 電池", rules: "नियम", common: "धेरै खोजिने",
    loading: "सूची लोड हुँदैछ…", loadErr: "सूची लोड हुन सकेन। इन्टरनेट जाँचेर फेरि प्रयास गर्नुहोस्।", retry: "फेरि प्रयास",
    none: (q, c) => `“${q}” ${c} को सूचीमा भेटिएन। छोटो वा सजिलो शब्द, वा जापानी नाम लेखेर हेर्नुहोस्।`,
    count: (n, c) => `${c} को सूचीमा ${n} वटा भेटियो`, more: "अरू देखाउनुहोस्", or: "वा",
    yourArea: "तपाईंको क्षेत्र", next: "अर्को", resDay: "रिसाइकल दिन (資源) मा फाल्नुहोस्।",
    book: "बुकिङ गर्नुहोस्", notColl: "किनेको पसल वा विशेषज्ञ कम्पनीलाई सोध्नुहोस्।", notCollLink: "सिटीले नउठाउने फोहोर",
    depends: "सामग्री वा साइज अनुसार फरक पर्छ – तलको नोट हेर्नुहोस्।", trans: "अंग्रेजी र नेपाली हाम्रो अनुवाद हो। जापानी भाग सिटीकै लेखाइ हो।",
    src: "स्रोत:", list: "आधिकारिक सूची", upd: "अपडेट", checked: "जाँचिएको", other: "हरेक सिटीको नियम फरक हुन्छ।",
    notCovered: "सामान खोज अहिले निगाता सिटी र सिन्जुकुका लागि मात्र छ।", size: "साइज वा सामग्रीले झोला बदलिन सक्छ। शंका लागे आधिकारिक सूची र संकलन स्थलको सूचना पालना गर्नुहोस्।",
    clear: "हटाउनुहोस्",
  },
};

let host = null, cityId = null, query = "", limit = 12, state = "idle", idx = null;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const lang = () => (host && host.lang() === "ne" ? "ne" : "en");
const supported = (c) => c === "niigata" || c === "shinjuku";

// Search text: Unicode-normalised, lower case, katakana → hiragana, no spaces or punctuation
function norm(s) {
  return String(s || "").normalize("NFKC").toLowerCase()
    .replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .replace(/[\s.,'’"“”()（）・、。/／!?！？\-–—~〜「」【】:;]/g, "");
}
const noBr = (s) => String(s).replace(/[（(].*?[）)]/g, "");

function buildIndex() {
  const D = window.JM_SORT;
  idx = {};
  for (const id of ["niigata", "shinjuku"]) {
    const rows = D[id].map((r, i) => ({ i, ja: r[0], cats: r[1].split("|"), note: r[2] >= 0 ? D.notes[r[2]] : null,
      en: r[3], alt: r[4] ? r[4].split("|") : [], sub: r[5], ne: "", con: [] }));
    for (const r of rows) {
      r.nJa = norm(r.ja); r.nJa0 = norm(noBr(r.ja)); r.nEn = norm(r.en); r.nEn0 = norm(noBr(r.en));
      r.nAlt = r.alt.map(norm); r.all = r.nJa + "|" + r.nEn + "|" + r.nAlt.join("|");
    }
    idx[id] = rows;
  }
  idx.common = D.common.map(([en, ne, alt, n, s]) => {
    const c = { en, ne, names: [en, noBr(en), ne, ...(alt ? alt.split("|") : []), ...en.split(" / ")].map(norm).filter(Boolean), rows: { niigata: n, shinjuku: s } };
    for (const id of ["niigata", "shinjuku"]) for (const i of c.rows[id]) { const r = idx[id][i]; if (!r.ne) r.ne = ne; r.con.push(c); r.all += "|" + norm(ne); }
    return c;
  });
}

function search(q, id) {
  const nq = norm(q);
  if (!nq) return [];
  const words = q.normalize("NFKC").toLowerCase().split(/\s+/).map(norm).filter(Boolean);
  const score = new Map();
  const add = (i, s) => { if (s > (score.get(i) || 0)) score.set(i, s); };
  const variants = [nq]; // simple English plurals: batteries → battery, boxes → box, cans → can
  if (/[a-z]{3,}ies$/.test(nq)) variants.push(nq.replace(/ies$/, "y"));
  else if (/[a-z]{2,}(s|x|z|ch|sh)es$/.test(nq)) variants.push(nq.replace(/es$/, ""));
  else if (/[a-z]{3,}[^s]s$/.test(nq)) variants.push(nq.replace(/s$/, ""));
  for (const v of variants) {
    for (const c of idx.common) {
      let s = 0;
      for (const n of c.names) s = Math.max(s, n === v ? 1000 : n.startsWith(v) ? 800 : n.includes(v) ? 500 : 0);
      if (s) c.rows[id].forEach((i) => add(i, s));
    }
    for (const r of idx[id]) {
      let s = 0;
      if (r.nJa === v || r.nJa0 === v || r.nEn === v || r.nEn0 === v) s = 900;
      else if (r.nAlt.includes(v)) s = 850;
      else if (r.nJa.startsWith(v) || r.nEn.startsWith(v)) s = 650;
      else if (r.nAlt.some((a) => a.startsWith(v))) s = 600;
      else if (r.all.includes(v)) s = 350;
      if (s) add(r.i, s);
    }
  }
  if (!score.size && words.length > 1) for (const r of idx[id]) if (words.every((w) => r.all.includes(w))) add(r.i, 200);
  return [...score.entries()].sort((a, b) => b[1] - a[1] || idx[id][a[0]].ja.length - idx[id][b[0]].ja.length).map(([i]) => idx[id][i]);
}

function icon(cat) {
  if (cat.i === "no") return `<span class="gi sm" style="background:${cat.c}" aria-hidden="true"><svg viewBox="0 0 32 32"><g fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><circle cx="16" cy="16" r="10"/><path d="M9 9l14 14"/></g></svg></span>`;
  return `<span class="gi sm" style="background:${cat.c}" aria-hidden="true"><svg><use href="#g-${cat.i}"/></svg></span>`;
}

function rowHtml(r, id) {
  const lg = lang(), t = L[lg], other = lg === "ne" ? "en" : "ne", C = CATS[id];
  const primary = lg === "ne" && r.ne ? r.ne : r.en, second = lg === "ne" ? (r.ne ? r.en : "") : r.ne;
  const cats = r.cats.map((k) => {
    const cg = C[k], ja = k === "paper" && r.sub ? r.sub : cg.ja;
    return `<div class="srt-cat">${icon(cg)}<div><b>${esc(cg[lg])}${cg.res ? esc(RES[lg]) : ""}</b><small>${esc(cg[other])} · <span lang="ja">${esc(ja)}</span></small></div></div>`;
  }).join(`<span class="srt-or">${esc(t.or)}</span>`);
  let extra = "";
  if (r.cats.length > 1) extra += `<p class="srt-tip">${esc(t.depends)}</p>`;
  // The user's own area, when it is in this city: collection rule and next date for this kind
  const days = [];
  for (const k of r.cats) {
    const cg = C[k];
    if (!cg.day || !host || !host.day) continue;
    const d = host.day(id, cg.day);
    if (d && d.rule) days.push(`${r.cats.length > 1 ? esc(cg[lg]) + ": " : ""}${esc(d.rule)}${d.next ? ` · ${esc(t.next)} <b>${esc(d.next)}</b>` : ""}`);
  }
  if (days.length) extra += `<p class="srt-day">📅 ${esc(t.yourArea)}: ${days.join(" / ")}</p>`;
  else if (r.cats.some((k) => C[k].res)) extra += `<p class="srt-day">📅 ${esc(t.resDay)}</p>`;
  if (r.note) extra += `<p class="srt-note">${esc(lg === "ne" ? r.note[2] : r.note[1])}<small lang="ja">${esc(r.note[0])}</small></p>`;
  const acts = [];
  if (r.cats.includes("bulky")) { const c = (window.SATHI_AREAS && window.SATHI_AREAS.cities || []).find((x) => x.id === id); if (c && c.bulky) acts.push(`<a href="${esc(c.bulky.url)}" target="_blank" rel="noopener">${esc(t.book)} ↗</a>`); }
  if (r.cats.includes("none")) acts.push(`${esc(t.notColl)}${SRC[id].none ? ` <a href="${SRC[id].none}" target="_blank" rel="noopener">${esc(t.notCollLink)} ↗</a>` : ""}`);
  if (acts.length) extra += `<p class="srt-act">${acts.join(" · ")}</p>`;
  return `<li class="srt-r"><div class="srt-name"><b>${esc(primary)}</b><small>${second ? esc(second) + " · " : ""}<span lang="ja">${esc(r.ja)}</span></small></div><div class="srt-cats">${cats}</div>${extra}</li>`;
}

// Which city's rules: the saved area's city, else the last city chosen here, else Niigata
function pickCity() {
  if (cityId) return;
  const hc = host && host.city && host.city();
  let saved = null; try { saved = localStorage.getItem("sortCity"); } catch (e) {}
  cityId = supported(hc) ? hc : supported(saved) ? saved : "niigata";
}

function renderResults() {
  const box = $("srtRes"), t = L[lang()];
  if (!box) return;
  pickCity();
  if (!query.trim()) { box.innerHTML = ""; return; }
  if (state === "loading" || state === "idle") { box.innerHTML = `<p class="srt-msg">${esc(t.loading)}</p>`; return; }
  if (state === "error") { box.innerHTML = `<p class="srt-msg">${esc(t.loadErr)} <button type="button" class="srt-link" id="srtRetry">${esc(t.retry)}</button></p>`; $("srtRetry").onclick = () => { state = "idle"; load(); }; return; }
  const cn = NAME[cityId][lang()], res = search(query, cityId);
  if (!res.length) { box.innerHTML = `<p class="srt-msg">${esc(t.none(query.trim(), cn))}</p>`; return; }
  box.innerHTML = `<p class="srt-count">${esc(t.count(res.length, cn))}</p><ul class="srt-list">${res.slice(0, limit).map((r) => rowHtml(r, cityId)).join("")}</ul>` +
    (res.length > limit ? `<button type="button" class="btn out sm srt-more" id="srtMore">${esc(t.more)} (${res.length - limit})</button>` : "") +
    `<p class="srt-fine">${esc(t.size)} ${esc(t.trans)}</p>`;
  if ($("srtMore")) $("srtMore").onclick = () => { limit += 24; renderResults(); };
}

function load() {
  if (window.JM_SORT) { if (!idx) buildIndex(); state = "ready"; return renderResults(); }
  if (state === "loading") return;
  state = "loading"; renderResults();
  const s = document.createElement("script");
  s.src = DATA_URL; s.async = true;
  s.onload = () => { if (window.JM_SORT) { buildIndex(); state = "ready"; } else state = "error"; renderResults(); };
  s.onerror = () => { state = "error"; s.remove(); renderResults(); };
  document.head.appendChild(s);
}

function setQuery(q) {
  query = q; limit = 12;
  const inp = $("srtQ"); if (inp && inp.value !== q) inp.value = q;
  if ($("srtClear")) $("srtClear").hidden = !q;
  if (q.trim()) load();
  renderResults();
}

function render() {
  const card = $("sortCard");
  if (!card) return;
  const lg = lang(), t = L[lg], hc = host && host.city && host.city();
  pickCity();
  $("srtHt").textContent = t.h;
  $("srtP").textContent = t.p;
  const inp = $("srtQ"); inp.placeholder = t.ph; inp.setAttribute("aria-label", t.h);
  $("srtClear").textContent = t.clear;
  $("srtCities").innerHTML = `<span class="srt-lbl">${esc(t.rules)}</span>` + ["niigata", "shinjuku"].map((id) =>
    `<button type="button" data-c="${id}" aria-pressed="${id === cityId}">${esc(NAME[id][lg])} <span lang="ja">${NAME[id].ja}</span></button>`).join("") +
    (hc && !supported(hc) ? `<small class="srt-lbl">${esc(t.notCovered)}</small>` : `<small class="srt-lbl">${esc(t.other)}</small>`);
  $("srtCities").querySelectorAll("button[data-c]").forEach((b) => b.onclick = () => {
    cityId = b.dataset.c; try { localStorage.setItem("sortCity", cityId); } catch (e) {} limit = 12; render(); });
  $("srtChips").innerHTML = `<span class="srt-lbl">${esc(t.common)}:</span>` + POPULAR.map((en) => {
    const c = idx && idx.common.find((x) => x.en === en), label = lg === "ne" ? (c ? c.ne : NE_POP[en] || en) : en;
    return `<button type="button" data-q="${esc(label)}">${esc(label)}</button>`;
  }).join("");
  $("srtChips").querySelectorAll("button[data-q]").forEach((b) => b.onclick = () => { setQuery(b.dataset.q); $("srtQ").focus(); });
  const s = SRC[cityId];
  $("srtSrc").innerHTML = `${esc(t.src)} <a href="${s.url}" target="_blank" rel="noopener">${esc(s.ja)} – ${esc(t.list)} ↗</a> (${esc(t.upd)} ${s.updated}; ${esc(t.checked)} ${(window.JM_SORT && window.JM_SORT.checked) || "2026-12-19"}).`;
  renderResults();
}
// Nepali names for the "often searched" buttons before the list has loaded (same as build/sorting/common.json)
const NE_POP = { "PET bottle": "पेट बोतल (प्लास्टिकको बोतल)", "Battery (dry cell)": "ब्याट्री (सेल)", "Spray can": "स्प्रे क्यान", "Frying pan": "फ्राइङ प्यान (कराही)",
  "Food waste": "खानाको फोहोर (जुठो)", "Cardboard box": "कार्डबोर्ड बाकस", "Mobile phone / smartphone": "मोबाइल फोन", "Futon / bedding": "सिरक / डसना (फुटोन)",
  "Umbrella": "छाता", "Bicycle": "साइकल" };

function init(h) {
  host = h;
  const inp = $("srtQ");
  if (!inp) return;
  let tm = null;
  inp.addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(() => setQuery(inp.value), 120); });
  inp.addEventListener("focus", () => { if (!window.JM_SORT) load(); }, { once: true });
  $("srtClear").onclick = () => { setQuery(""); inp.focus(); };
  $("srtForm").onsubmit = (e) => { e.preventDefault(); setQuery(inp.value); inp.blur(); };
  // ?item=… opens the search with that word (for links shared in groups)
  const q = new URLSearchParams(location.search).get("item");
  if (q && q.length < 60) setQuery(q);
}

window.JMSort = { init, render, search: (q, id) => { if (!idx && window.JM_SORT) buildIndex(); return idx ? search(q, id) : []; }, norm };
})();
