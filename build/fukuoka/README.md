# Fukuoka City garbage tables

`node build/fukuoka.mjs` turns these tables into the `fukuoka` city in `areas.js`.
All tables were copied by hand from the city's own pages on 2026-12-19 and checked row by row.

## Ward tables: `higashi.tsv`, `hakata.tsv`, `chuo.tsv`, `minami.tsv`, `jonan.tsv`, `sawara.tsv`, `nishi.tsv`

Source: Fukuoka City "ごみの持ち出し日-○○区" pages, https://www.city.fukuoka.lg.jp/kankyo/kateigomi/life/
(005higashi, 007hakata, 004chuo, 006minami, jonan, 003sawara, 002nishi).
The date each page was last updated is in `WARDS` in `build/fukuoka.mjs`.

One row per line, tab-separated:

| column | meaning | example |
|---|---|---|
| 町名 | town, as on the page | `愛宕2～4丁目` |
| 番地 | address split, empty if none | `上記以外` |
| 燃えるごみ | burnable: the two weekdays | `火金` (one weekday, e.g. `水`, = once a week) |
| 燃えないごみ | non-burnable: nth weekday of the month | `3金` = 3rd Friday |
| 空きびん・ペットボトル | bottles & PET: nth weekday | `1金` = 1st Friday |

## Plastic table: `plastic.tsv`

Plastic gets its own weekly day from 1 February 2027 (令和9年2月1日).
Source: the city's plastic day search, https://plastics-bunbetsu-fukuoka-city.jp/search-plastic-collection-schedule.html
(linked from https://www.city.fukuoka.lg.jp/kankyo/keikaku/hp/pura_bunnbetsu_kaishi.html).

Columns: 区, 町名, 番地 (empty if none), weekday (`月`).

The plastic table splits some towns differently from the ward tables (e.g. 中央区 港1～3丁目 vs 港1、2丁目 / 港3丁目),
so the build joins the two per 丁目. Three areas are in a ward table but not in the plastic table
(博多区 大字堅粕, 南区 大字桧原, 西区 大字西入部): the page tells people there to check the plastic search.

## Rules that are not in the tables (in `build/fukuoka.mjs`)

- Put out after dark (sunset) until midnight on the collection day (city rulebook R9, Dec 2026).
- No collection 31 Dec – 3 Jan (rulebook; the city's year-end page of 2026-11-10 says the same).
- Bag sizes and prices and what goes where: rulebook R9,
  https://www.city.fukuoka.lg.jp/kankyo/jigyokeigomi/life/katei-bunbetsu/documents/R9EnglishRulebook.pdf
