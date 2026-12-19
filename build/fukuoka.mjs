// Adds Fukuoka City to areas.js (window.SATHI_AREAS) from the tables in build/fukuoka/.
// Run it yourself after changing those tables, or after data-src/build_areas.py has rebuilt
// areas.js (that script doesn't know about Fukuoka):   node build/fukuoka.mjs
// It replaces only the "fukuoka" city and leaves Niigata, Shinjuku and the rest as they are.
// See build/fukuoka/README.md for where each table comes from.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const DIR = path.join(ROOT, "build", "fukuoka");
const CHECKED = "2026-12-19";          // the day the tables were copied from the city's pages
const VALID_UNTIL = "2027-03-31";      // ward pages give no end date; re-check before the new fiscal year
const PLASTIC_FROM = "2027-02-01";     // 令和9年2月1日: plastic gets its own weekly day

const WARDS = [
  { id: "higashi", ja: "東区", en: "Higashi Ward", ne: "हिगासी वार्ड", page: "005higashi.html", updated: "2026-11-17" },
  { id: "hakata", ja: "博多区", en: "Hakata Ward", ne: "हाकाता वार्ड", page: "007hakata.html", updated: "2026-07-01" },
  { id: "chuo", ja: "中央区", en: "Chuo Ward", ne: "चुओ वार्ड", page: "004chuo.html", updated: "2023-11-13" },
  { id: "minami", ja: "南区", en: "Minami Ward", ne: "मिनामी वार्ड", page: "006minami.html", updated: "2026-07-01" },
  { id: "jonan", ja: "城南区", en: "Jonan Ward", ne: "जोनान वार्ड", page: "jonan.html", updated: "2026-07-01" },
  { id: "sawara", ja: "早良区", en: "Sawara Ward", ne: "सावारा वार्ड", page: "003sawara.html", updated: "2019-02-27" },
  { id: "nishi", ja: "西区", en: "Nishi Ward", ne: "निसी वार्ड", page: "002nishi.html", updated: "2026-07-01" },
];
const WD = { 日: 0, 月: 1, 火: 2, 水: 3, 木: 4, 金: 5, 土: 6 };

// ---------- read the tables ----------
const rows = f => fs.readFileSync(path.join(DIR, f), "utf8").split("\n").filter(l => l.trim()).map(l => l.split("\t"));
const N = s => (s || "").normalize("NFKC").replace(/\s+/g, "");
// "愛宕2～4丁目" → {base:"愛宕", nums:[2,3,4]}; "大字飯氏" → {base:"大字飯氏", nums:[null]}
function parseName(name) {
  const n = N(name), m = /^(.*?)(\d+(?:[~,、・]\d+)*)丁目$/.exec(n);
  if (!m) return { base: n, nums: [null] };
  const nums = [];
  for (const p of m[2].split(/[,、・]/)) { const q = p.split("~").map(Number); if (q.length === 2) for (let k = q[0]; k <= q[1]; k++) nums.push(k); else nums.push(q[0]); }
  return { base: m[1], nums };
}
const noteKey = s => N(s).replace(/[、，]/g, ",").replace(/[（]/g, "(").replace(/[）]/g, ")");
const OTHER = "上記以外";

// Plastic days, per ward + 町名 + 丁目 (the plastic table splits some towns differently)
const plastic = new Map();
const wardByJa = Object.fromEntries(WARDS.map(w => [w.ja, w.id]));
for (const [wj, name, note, day] of rows("plastic.tsv")) {
  const w = wardByJa[wj]; if (!w || !(day in WD)) throw new Error(`plastic.tsv: bad row ${wj} ${name} ${day}`);
  const { base, nums } = parseName(name);
  for (const k of nums) { const key = `${w}|${base}|${k ?? ""}`; if (!plastic.has(key)) plastic.set(key, []); plastic.get(key).push({ note: note || "", d: WD[day] }); }
}
// Garbage days (燃えるごみ, 燃えないごみ, 空きびん・ペットボトル), one table per ward
const rule = s => {                         // "火金" → every Tue & Fri; "3金" → 3rd Friday of the month
  const m = /^(\d)?([日月火水木金土]+)$/.exec(s); if (!m) throw new Error("bad day " + s);
  const d = [...m[2]].map(c => WD[c]);
  return { c: [m[1] ? { d, n: [+m[1]] } : { d }] };
};

// Which plastic day goes with one garbage row and one 丁目
function plasticFor(w, base, k, wardNote, wardNotes) {
  const list = plastic.get(`${w}|${base}|${k ?? ""}`) || [];
  if (!list.length) return null;
  const same = xs => xs.length && xs.every(x => x.d === xs[0].d);
  if (same(list)) return [{ note: "", d: list[0].d }];
  // 1) the plastic table has the same address split as the garbage table
  const exact = list.filter(p => noteKey(p.note) === noteKey(wardNote));
  if (exact.length) return [{ note: "", d: exact[0].d }];
  // 2) "上記以外" (everything else) ↔ "上記以外"
  const isOther = s => /以外$/.test(N(s));
  if (wardNote && isOther(wardNote)) { const o = list.filter(p => isOther(p.note)); if (o.length === 1) return [{ note: "", d: o[0].d }]; }
  // 3) the garbage row names addresses that the plastic table splits further, all on one day
  const specific = list.filter(p => p.note && !isOther(p.note) && !wardNotes.some(n => noteKey(n) === noteKey(p.note)));
  if (wardNote && !isOther(wardNote)) {
    if (same(specific)) return [{ note: "", d: specific[0].d }];
    if (specific.length) return specific.map(p => ({ note: p.note, d: p.d }));
  }
  // 4) the garbage table doesn't split this town but the plastic table does: one entry per plastic split
  return list.map(p => ({ note: p.note, d: p.d }));
}
// Address splits that don't line up between the two tables, checked by hand
const EXTRA = {
  // 香椎駅東1丁目: 12番24・25号 is "上記以外" for garbage but is on Monday for plastic
  "higashi|香椎駅東|1|上記以外": [{ note: "12番24・25号", d: 1 }, { note: OTHER, d: 2 }],
};

const fmtNums = nums => {
  const out = []; let a = nums[0], b = nums[0];
  for (const x of nums.slice(1).concat([null])) { if (x === b + 1) { b = x; continue; } out.push(a === b ? `${a}` : b === a + 1 ? `${a}・${b}` : `${a}～${b}`); a = b = x; }
  return out.join("・");
};
const patterns = [], patKey = new Map();
const pat = p => { const k = JSON.stringify(p); if (!patKey.has(k)) { patKey.set(k, patterns.length); patterns.push(p); } return patKey.get(k); };
const towns = [], missing = [];
for (const w of WARDS) {
  const table = rows(`${w.id}.tsv`);
  const notesOf = new Map();
  for (const [name, note] of table) { const { base, nums } = parseName(name); for (const k of nums) { const key = `${base}|${k ?? ""}`; if (!notesOf.has(key)) notesOf.set(key, []); notesOf.get(key).push(note || ""); } }
  for (const [name, note, burn, nb, bt] of table) {
    const { base, nums } = parseName(name);
    const groups = [];                                  // 丁目 with the same plastic answer stay together
    for (const k of nums) {
      const extra = EXTRA[`${w.id}|${base}|${k ?? ""}|${N(note)}`];
      const pl = extra || plasticFor(w.id, base, k, note, notesOf.get(`${base}|${k ?? ""}`));
      const sig = JSON.stringify(pl);
      const g = groups.find(x => x.sig === sig); if (g) g.nums.push(k); else groups.push({ sig, pl, nums: [k], extra: !!extra });
    }
    for (const g of groups) {
      const ja = g.nums[0] == null ? name.normalize("NFKC").replace(/\s+/g, "") : `${base}${fmtNums(g.nums)}丁目`;
      const base_r = { burn: rule(burn), nonburn: rule(nb), bottle: rule(bt) };
      if (!g.pl) { missing.push(`${w.ja} ${ja}`); towns.push(clean({ ja, w: w.id, note: note || "", p: pat(base_r), nopl: 1 })); continue; }
      for (const p of g.pl) {
        const notes = g.extra ? p.note : [note, p.note && p.note !== note ? `プラ: ${p.note}` : ""].filter(Boolean).join(" / ");
        towns.push(clean({ ja, w: w.id, note: notes, p: pat({ ...base_r, plastic: { c: [{ d: [p.d] }] } }) }));
      }
    }
  }
}
function clean(o) { for (const k in o) if (o[k] === "" || o[k] == null) delete o[k]; return o; }

// ---------- the city ----------
const city = {
  id: "fukuoka", type: "wk", night: true,
  name: { en: "Fukuoka City", ne: "फुकुओका सिटी", ja: "福岡市" },
  coverage: { en: "All 7 wards", ne: "सबै ७ वटा वार्ड", ja: "全7区" },
  noCollection: ["12-31", "01-01", "01-02", "01-03"],
  categories: [
    { id: "burn", icon: "🔥", color: "#E4572E", ja: "燃えるごみ", en: "Burnable garbage", ne: "जल्ने फोहोर",
      how: { en: "Kitchen waste, paper, cloth, rubber, leather, wood, nappies and leaves – in the city's burnable bag (45 L ¥45, 30 L ¥30, 15 L ¥15, 10 L ¥10). Drain liquids first. Until 31 January 2027 plastic also goes in this bag.",
        ne: "भान्साको फोहोर, कागज, कपडा, रबर, छाला, काठ, डायपर र पात – सिटीको जल्ने फोहोरको झोलामा (४५ लि. ¥४५, ३० लि. ¥३०, १५ लि. ¥१५, १० लि. ¥१०)। पहिले तरल पदार्थ निकाल्नुहोस्। २०२७ जनवरी ३१ सम्म प्लास्टिक पनि यही झोलामा जान्छ।" } },
    { id: "plastic", from: PLASTIC_FROM, icon: "♻️", color: "#2A9D8F", ja: "プラスチック", en: "Plastic", ne: "प्लास्टिक",
      how: { en: "From 1 February 2027: items made only of plastic, under 50 cm – trays, cups, bottle caps, snack bags, foam – in the city's plastic bag (45 L ¥22, 25 L ¥12). Not PET bottles, dirty items, hard plastic 5 mm or thicker, or things with metal or rubber parts.",
        ne: "२०२७ फेब्रुअरी १ देखि: प्लास्टिक मात्रले बनेका, ५० से.मि. भन्दा साना सामान – ट्रे, कप, बोतलको बिर्को, खाजाको खोल, फोम – सिटीको प्लास्टिक झोलामा (४५ लि. ¥२२, २५ लि. ¥१२)। PET बोतल, फोहोर लागेका, ५ मि.मि. वा बढी बाक्लो कडा प्लास्टिक, वा धातु/रबर जोडिएका सामान होइन।" } },
    { id: "nonburn", icon: "🔩", color: "#6C757D", ja: "燃えないごみ", en: "Non-burnable garbage", ne: "नजल्ने फोहोर",
      how: { en: "Empty cans, metal, glass, ceramics, small appliances and used-up spray cans – in the city's non-burnable bag (45 L ¥45, 30 L ¥30, 15 L ¥15). Take out rechargeable batteries; button batteries are not accepted.",
        ne: "खाली क्यान, धातु, सिसा, माटोका भाँडा, साना बिजुली सामान र सकिएका स्प्रे क्यान – सिटीको नजल्ने फोहोरको झोलामा (४५ लि. ¥४५, ३० लि. ¥३०, १५ लि. ¥१५)। रिचार्ज हुने ब्याट्री निकाल्नुहोस्; बटन ब्याट्री लिइँदैन।" } },
    { id: "bottle", icon: "🍾", color: "#3A86FF", ja: "空きびん・ペットボトル", en: "Glass bottles & PET bottles", ne: "सिसाका बोतल र PET बोतल",
      how: { en: "Food, drink and cosmetic bottles and PET bottles – together in the same city bag (45 L ¥22, 30 L ¥15). Not broken glass, heat-proof glass or chemical bottles.",
        ne: "खाना, पेय र कस्मेटिकका बोतल र PET बोतल – सिटीको एउटै झोलामा सँगै (४५ लि. ¥२२, ३० लि. ¥१५)। फुटेको सिसा, तातो सहने सिसा वा रसायनका बोतल होइन।" } },
  ],
  wards: WARDS.map(w => ({ id: w.id, ja: w.ja, en: w.en, ne: w.ne, url: `https://www.city.fukuoka.lg.jp/kankyo/kateigomi/life/${w.page}`, updated: w.updated })),
  plasticSearch: "https://plastics-bunbetsu-fukuoka-city.jp/search-plastic-collection-schedule.html",
  bulky: {
    en: "Large items need a booking: phone 092-731-1153 (Mon–Sat 9:00–17:00, closed Sundays and 29 Dec – 3 Jan) or online / LINE any time. Buy a ticket (¥300, ¥500 or ¥1,000) and put the item out by 8:30 AM on the day.",
    ne: "ठूला सामानका लागि बुकिङ चाहिन्छ: फोन 092-731-1153 (सोम–शनि ९:००–१७:००, आइतबार र डिसेम्बर २९ – जनवरी ३ बन्द) वा अनलाइन / LINE मा जुनसुकै बेला। टिकट (¥३००, ¥५०० वा ¥१,०००) किनेर त्यो दिन बिहान ८:३० भित्र सामान राख्नुहोस्।",
    url: "https://sodaigomi-kankyo.city.fukuoka.lg.jp/guide/",
  },
  guideEn: "https://www.city.fukuoka.lg.jp/kankyo/jigyokeigomi/life/katei-bunbetsu/documents/R9EnglishRulebook.pdf",
  source: "https://www.city.fukuoka.lg.jp/kankyo/kateigomi/life/005higashi.html",
  lastChecked: CHECKED, validUntil: VALID_UNTIL,
  patterns, towns,
};

// ---------- write areas.js ----------
const file = path.join(ROOT, "areas.js");
const code = fs.readFileSync(file, "utf8");
const ctx = { window: {} }; vm.runInNewContext(code, ctx);
const A = ctx.window.SATHI_AREAS;
const i = A.cities.findIndex(c => c.id === "fukuoka");
if (i >= 0) A.cities[i] = city; else A.cities.push(city);
A.links = A.links.filter(l => l.en !== "Fukuoka City");   // now covered, so not in "other cities"
const head = code.slice(0, code.indexOf("window.SATHI_AREAS="));
fs.writeFileSync(file, head + "window.SATHI_AREAS=" + JSON.stringify(A) + ";\n");
console.log(`Fukuoka: ${towns.length} entries, ${patterns.length} day patterns, ${WARDS.length} wards.`);
if (missing.length) console.log(`No plastic day in the city's plastic table for: ${missing.join(", ")}`);
