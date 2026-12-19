# JapanMates

Life-in-Japan tools for foreign residents, in English and Nepali.
Website: https://www.japanmates.com · Hosting: Vercel (Hobby) · Database: Supabase (Tokyo)

Plain HTML, CSS and JavaScript pages – no framework, no build step needed to deploy.
Server code is small Vercel functions in `api/`.

---

## 1. Files

| File | What it is |
|---|---|
| `index.html` | Home page: hero, 6 service cards, garbage preview for the saved area, "New to Japan", tools, help lines, trusted info |
| `guides.html` + `guides-data.js` | Service guides: New to Japan, City office & paperwork, Healthcare & emergency, Banking & payments, Japanese learning, Daily life. **Only official, checked links – edit `guides-data.js` when something changes** |
| `driving.html` + `driving-data.js` | **Driving licence guide**: path finder, exchange (外免切替), new licence, licence types, country exemption list, prefecture centres (Niigata in full), document checklists (printable), official fees, test practice, after-licence info. **All facts, fees and sources live in `driving-data.js`** |
| `events.html` | **Events**: Nepali festivals (countdown), community events by prefecture / near me, Japanese holidays, reminders, calendar files, event submission form |
| `events-admin.html` | Your private page to approve submissions and confirm festival dates (needs `ADMIN_CODE`) |
| `api/events.js` | Events server: holidays from the Cabinet Office CSV, events from Supabase, reminders, submissions, admin |
| `prefs.js` | The 47 prefectures (names + approximate capital position for "Near me") |
| `supabase-events.sql` | Tables `events` and `event_reminders`, nightly clean-up, and the 2083 (2026–27) festival dates as "Expected" |
| `about.html` | About, Contact (`#contact`) and Help/FAQ (`#help`) |
| `site.js` | Shared header (logo, menu, EN/नेपाली switch – remembered on the phone), shared footer, icons. **Put your contact email in `CONTACT_EMAIL` at the top** |
| `theme.css` | Shared colours (green/teal + blue, yellow, pastels), header and footer styles |
| `robots.txt`, `sitemap.xml` | Help Google find the pages |
| `garbage.html` | **Garbage calendar** – area, next collection, reminder, 2–6 week schedule, sorting guide, calendar file |
| `areas.js` | **All garbage data** (Niigata City: 91 official calendars, 1,272 towns; all of Shinjuku; all 7 wards of Fukuoka City). Built from `data-src/`, then `build/fukuoka.mjs` adds Fukuoka |
| `deadlines.html`, `visa.html`, `spouse.html`, `checklists.html` (+ `checklists-data.js`), `letter.html`, `rate.html` | Other tools |
| `share.js` | Share button (Viber, WhatsApp, Facebook, LINE, copy link) |
| `sort-search.js` + `sorting-data.js` | **"Which bag?" item search** on the garbage page (Niigata City 972 items, Shinjuku 458). `sorting-data.js` is built by `build/sorting.mjs` – see section 3a |
| `sw.js` | Service worker – shows push notifications. Does not cache anything |
| `manifest.json`, icons, `og.png` | App name/icon for "Add to Home Screen" and link previews |
| `privacy.html` | What we save. **Add your contact email.** |
| `vercel.json` | Daily backup run of the reminder job (20:00 JST) |
| `api/_lib.js` | Shared server code: garbage date rules, push encryption, Supabase helper |
| `api/subscribe.js`, `api/unsubscribe.js` | Save / delete a phone's garbage reminder |
| `api/remind.js` | The hourly job: sends garbage, deadline and rate reminders |
| `api/deadlines.js`, `api/fx.js`, `api/explain.js` | My deadlines, rate watch, letter explainer |
| `supabase-*.sql` | Database setup (run once in Supabase → SQL Editor) |
| `build/prerender.mjs`, `package.json` | Build step Vercel runs at each deploy: puts each page's text into its HTML and makes the Nepali pages and sitemap (see section 5) |
| `data-src/` | Sources and scripts that build `areas.js` and `garbage.html` (do not upload) |
| `.env.example` | List of the secret settings (example values only) |

**Never upload:** `sathi-secret-keys.txt`, `supabase-setup-READY.sql`, or any file with real keys.

---

## 2. Garbage calendar – how it works

**Where the dates come from.** `areas.js` → `window.SATHI_AREAS`. For Niigata City each town points to one of
the city's official calendars (`calendars[...].r` = rules such as "every Mon/Wed/Fri" or "2nd and 4th Saturday").
The rules were copied from each official calendar page (link and "last checked" date are shown in the page footer)
and tested against the published Oodori calendar for all 365 days.

**Special days (same code in `garbage.html` and `api/_lib.js`):**
- 1–3 January: no collection. 31 December: burnable garbage only.
- In January, the monthly items move one week later on calendars where the city says so.
- Public holidays: collected as normal (Niigata City official sorting sheet).
- Dates after `validUntil` (31 March 2027) are **not shown** – the page says the new calendar is not out yet.

**Area in the link.** `garbage.html?area=niigata.935` opens 大通西 (Ōdōri Nishi), Minami-ku.
The link is checked (`city.number`, the town must exist). It becomes the saved area, with an "Undo" if the phone
had a different one. The address bar always shows the current area, so it can be bookmarked or shared.

**Sorting rules** in the page come from Niigata City's official sheet
"ごみ・資源の分け方・出し方" (Dec 2024): https://www.city.niigata.lg.jp/kurashi/gomi/gomishigen/start.files/2024.12wakedashi_omote.pdf

**Yearly update (every April, and check before New Year):** update the calendar rules in `data-src/`,
run the build (section 6), upload `areas.js`.

**Fukuoka City** (`type: "wk"`). Each town points to a day pattern (`patterns[...]`, same rule format as Niigata).
- Tables in `build/fukuoka/` (copied from the city's 7 ward pages and the plastic day search – see the README
  there). `node build/fukuoka.mjs` rebuilds the Fukuoka part of `areas.js` and leaves the other cities alone.
- Garbage goes out **at night**: after dark until midnight on the collection day (`night: true`). So the page says
  "Tonight", and every reminder (morning or evening) is about the same day.
- 31 Dec – 3 Jan: no collection (`noCollection`). The city's rulebook gives no other days off.
- Plastic gets its own weekly day from 1 February 2027 (`from` on the category); before that it is not shown.
- `validUntil` is 31 March 2027: the ward pages give no end date, so check them again before April.

---

## 3. Phone reminders – how they work

A timer in the page would stop when the page is closed, so reminders use **Web Push**:

1. The phone allows notifications → the browser gives a *push address* → `POST /api/subscribe`
   saves it in Supabase table `push_subs` with area, language and hour (default **7:00 PM**, choices 18–22 or 6–7).
2. **Supabase pg_cron** calls `/api/remind` every hour (with `Authorization: Bearer CRON_SECRET`).
   Vercel Cron runs it once more each day at 20:00 JST as a backup (Hobby plan allows only daily jobs).
3. `/api/remind` works out tomorrow's (evening) or today's (morning) garbage in Japan time,
   sends the push, and writes `last_sent` – so **one phone never gets the same day's reminder twice**.
4. `sw.js` shows the notification; tapping it opens the garbage page.

iPhone: works only after "Add to Home Screen" (iOS 16.4+). The page explains this.
If notifications are blocked, the page shows how to allow them. "Add to calendar" works without any server.

---

## 3a. Item search ("Which bag?")

Type an item in English, Nepali or Japanese and see which bag it goes in, for
Niigata City or Shinjuku (each city's own rules). The item names, categories and notes are copied word for word from:
- Niigata City 分別早見表（50音順）: https://www.city.niigata.lg.jp/kurashi/gomi/gomishigen/gomidasi/niigata/chart/index.html (most pages updated 1 Nov 2024)
- Shinjuku 資源・ごみ分別辞典: https://www.city.shinjuku.lg.jp/seikatsu/seiso01_001025.html (updated 3 Dec 2026)

Both were copied on 19 Dec 2026. The English item names, the English/Nepali notes and the Nepali names of ~110 common
items are our translation (files in `build/sorting/`) and should be checked by a Nepali speaker. The page always
shows the Japanese original next to them. If the saved area is in the same city, each result also shows that
area's day and next date. `sorting-data.js` loads only when someone uses the search.
To update: replace `build/sorting/niigata.tsv` or `shinjuku.tsv`, add any new notes to `notes-tr.json` and new
items to `niigata-en.json` / `shinjuku-en.json` (the script stops and names anything missing), then run
`node build/sorting.mjs` and upload `sorting-data.js`. Check both lists every April.

## 4. Setup (first time)

1. **Supabase** (free): create a project in Tokyo. SQL Editor → run `supabase-setup.sql`
   (put your CRON_SECRET and site address in it first – keep that filled copy private),
   then `supabase-deadlines.sql`, `supabase-fx.sql`, `supabase-letter.sql`.
2. **Push keys:** create a VAPID key pair once (e.g. `npx web-push generate-vapid-keys` on your computer).
3. **Vercel** → Project → Settings → Environment Variables: add every name in `.env.example`
   with your real values → **Redeploy**.
4. Check: open `/api/subscribe?check=1` – every line should say `ok`.

## 4a. Keeping the driving guide correct

- Every source in `driving-data.js` → `SRC` has a `checked` date. The page shows "Review due" next to any source older than 180 days (`REVIEW_DAYS`). This is the only automatic part – the page does **not** fetch or update rules by itself.
- Review every April, every October, and whenever police announce a change: open each source link, compare, edit the fact, set `checked` to the new date, upload `driving-data.js`.
- Prefectures: only Niigata (full), Tokyo and Osaka (exchange page) are filled in. To add one, put it in `PREF_INFO` using only facts from that prefecture's police page.
- Not verified (left out on purpose): Niigata's exchange fee amounts, 取得時講習 fee, learner-permit validity period, which licence classes the country exemption covers, driving-school prices.

## 4c. Events: where dates come from

- **Japanese holidays – automatic.** `api/events.js` reads the Cabinet Office CSV (https://www8.cao.go.jp/chosei/shukujitsu/syukujitsu.csv) and caches it. The government adds the next year every February, so new holidays appear by themselves.
- **Nepali festivals – once a year, no code.** Nepal has no official data feed; dates are set each year in the Government of Nepal holiday list (Ministry of Home Affairs, usually around March). Open `events-admin.html`, add or correct the dates, and press "Mark verified" after checking them against the official list. Until then they show "Expected – awaiting official check". Missing dates show "Date not yet confirmed". The admin page warns you when dates are about to run out.
- **Community events – reviewed by you.** Anyone can submit one on `events.html`. It is saved as "pending" and is invisible until you approve it. Max 3 submissions per person per day; a hidden field blocks simple bots. The submitter's contact is never shown publicly.
- **Reminders** – the hourly job (`api/remind.js`) sends event reminders at the chosen time (7, 3, 1 days before or on the day). One row per phone per event; `last_sent` prevents duplicates; dates are read fresh each time, so corrections apply automatically.

## 4b. How the pages fit together

- New pages (`index`, `guides`, `about`) have `<header id="sxHead">` and `<footer id="sxFoot">`; `site.js` fills them and calls `Sathi.onLang(render)` when the language changes.
- Tool pages keep their own language buttons; `site.js` adds the logo and the shared footer and follows their language.
- `garbage.html` has its own header/footer (built from `data-src/garbage.tpl.html`).
- Language is stored in `localStorage` key `lang` (`en` / `ne`) – the same key on every page.

## 5. Deploy an update (GitHub web)

1. Clear your Downloads folder first (a Mac adds "(1)" to repeated downloads).
2. GitHub repo → **Add file → Upload files** → drop the changed root files → **Commit changes**.
3. Files in `api/`: open the file → pencil (Edit) → paste the new content → Commit.
   New api file: **Add file → Create new file**, name it `api/name.js`.
4. Vercel deploys by itself in about 1–2 minutes.

**What Vercel does at each deploy (automatic):** it runs `build/prerender.mjs`, which opens every page once in a simulated browser and saves the finished text into the HTML, in English and in Nepali (`ne.html`, `ne-garbage.html`, …). Search engines and AI tools can then read the pages without running JavaScript. You keep editing the normal files exactly as before; never upload `dist/` or `node_modules/`. If a deploy ever fails at the build step, the live site stays on the last good version – open the deploy log in Vercel to see why.

## 6. Run on your computer / rebuild data

```
python3 -m http.server 8000        # then open http://localhost:8000/garbage.html?area=niigata.935
```
Reminders need the Vercel functions, so test them on the live site (or `npx vercel dev` with your env vars).

Rebuild garbage data after editing `data-src/`:
```
cd data-src && python3 build_niigata.py && python3 build_areas.py     # writes ../areas.js
node build/fukuoka.mjs                                                 # adds Fukuoka City back into areas.js
cp data-src/garbage.tpl.html garbage.html                              # page source = template
```

---

## 7. Legal reminders

- JapanMates is not an official city service and never fills in or submits applications (行政書士 work).
- No money transfer, job matching or real-estate features without a licence.
- Before earning money: check your 在留資格 (資格外活動許可) and your company's side-job rules;
  Vercel Hobby is for non-commercial use (upgrade to Pro before charging); add a 特定商取引法 page;
  file a tax return if side income is over ¥200,000 a year.
