// Builds sorting-data.js (the item search on garbage.html) from the files in build/sorting/.
// Run by hand when a city's list changes:  node build/sorting.mjs
// Not part of the Vercel build: the finished sorting-data.js is committed.
//
// Sources (copied word for word from the cities' own pages):
//  - niigata.tsv  : 新潟市 分別早見表（50音順） https://www.city.niigata.lg.jp/kurashi/gomi/gomishigen/gomidasi/niigata/chart/index.html
//  - shinjuku.tsv : 新宿区 資源・ごみ分別辞典 https://www.city.shinjuku.lg.jp/seikatsu/seiso01_001025.html
//  - shinjuku-extra.tsv : items named only in that page's opening line, not in its table
//    (「一辺の長さがおおむね30cmを超える家具、寝具、電気製品、自転車などは粗大ごみです。」)
// Translations (written for JapanMates, need a review by a Nepali speaker):
//  - notes-tr.json            : each official note in English and Nepali
//  - niigata-en.json, shinjuku-en.json : English name + search words for every item
//  - common.json              : ~110 common items with Nepali names, linked to the official rows
import fs from "node:fs";
import path from "node:path";

const DIR = path.join(path.dirname(new URL(import.meta.url).pathname), "sorting");
const OUT = path.join(DIR, "..", "..", "sorting-data.js");
const CHECKED = "2026-12-19";   // the day both lists were copied from the official pages

const tsv = (f) => fs.readFileSync(path.join(DIR, f), "utf8").trim().split("\n").slice(1).map((l) => l.split("\t"));
const json = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));

// Official category text → our key. Shinjuku's recyclables all go out on its weekly 資源 day.
const CAT = {
  niigata: {
    "燃やすごみ": "burnable", "燃やさないごみ": "nonburnable", "粗大ごみ": "bulky", "プラマーク容器包装": "plastic",
    "ペットボトル": "pet", "飲食用・化粧品びん": "glass", "飲食用缶": "cans", "特定５品目": "special5", "特定5品目": "special5",
    "枝葉・草": "branches", "排出禁止物": "none",
    "古紙類（新聞）": "paper", "古紙類（雑誌・雑がみ）": "paper", "古紙類（段ボール）": "paper", "古紙類（紙パック）": "paper",
  },
  shinjuku: {
    "燃やすごみ": "burn", "金属・陶器・ガラスごみ": "metal", "粗大ごみ": "bulky", "収集不可": "none",
    "資源プラスチック": "resplastic", "古紙": "paper", "びん・缶・ペットボトル": "bcp", "スプレー缶・カセットボンベ・乾電池": "spray",
  },
};

const notesTr = json("notes-tr.json");
const notes = [], noteIdx = new Map();
function note(ja) {
  if (!ja) return -1;
  if (!noteIdx.has(ja)) {
    const tr = notesTr[ja];
    if (!tr) throw new Error("No translation for note: " + ja);
    noteIdx.set(ja, notes.length);
    notes.push([ja, tr.en, tr.ne]);
  }
  return noteIdx.get(ja);
}

function city(id, rows, en) {
  return rows.map((r) => {
    const [item, catJa, noteJa] = id === "niigata" ? r.slice(1) : r;
    const keys = catJa.split("、").map((c) => {
      const k = CAT[id][c.trim()];
      if (!k) throw new Error(`${id}: unknown category ${c} (${item})`);
      return k;
    });
    const e = en[item];
    if (!e) throw new Error(`${id}: no English for ${item}`);
    const sub = id === "niigata" && keys[0] === "paper" ? catJa : "";   // which of Niigata's 4 paper kinds
    return [item, keys.join("|"), note(noteJa || ""), e.en, (e.alt || []).join("|"), sub];
  });
}

const cities = {
  niigata: { items: city("niigata", tsv("niigata.tsv"), json("niigata-en.json")) },
  shinjuku: { items: city("shinjuku", [...tsv("shinjuku.tsv"), ...tsv("shinjuku-extra.tsv")], json("shinjuku-en.json")) },
};

// Common items: exact official names, or a prefix ending in *
const common = json("common.json").map((c) => {
  const link = {};
  for (const id of ["niigata", "shinjuku"]) {
    const names = cities[id].items.map((r) => r[0]), hit = new Set();
    for (const k of c[id]) names.forEach((n, i) => { if (k.endsWith("*") ? n.startsWith(k.slice(0, -1)) : n === k) hit.add(i); });
    link[id] = [...hit].sort((a, b) => a - b);
  }
  return [c.en, c.ne, c.alt.join("|"), link.niigata, link.shinjuku];
});

const data = { checked: CHECKED, notes, niigata: cities.niigata.items, shinjuku: cities.shinjuku.items, common };
fs.writeFileSync(OUT, "// Built by build/sorting.mjs from the cities' official sorting lists – do not edit by hand.\n" +
  "window.JM_SORT=" + JSON.stringify(data) + ";\n");
console.log(`sorting-data.js: Niigata ${cities.niigata.items.length} items, Shinjuku ${cities.shinjuku.items.length} items, ${notes.length} notes, ${common.length} common items`);
const empty = common.filter((c) => !c[3].length && !c[4].length);
if (empty.length) console.log("Common items with no match:", empty.map((c) => c[0]).join(", "));
