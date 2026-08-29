# Managers of the retired clubs

All seventeen are in. Accounts created, profiles made, clubs linked.
They appear on `/managers` alongside everybody else, marked retired.

| # | Club | Manager | |
|---|---|---|---|
| 1 | Apex Aces | Shawn Abdullah | ✅ |
| 2 | Athletico Madrid | Natiqul Karim Naeem | ✅ |
| 3 | Chaos FC | Tahsin | ✅ |
| 4 | Chatgaiya FC | Tashil Tazim | ✅ recorded as history — see below |
| 5 | Dragonstone FC | Ainun Ferdaus Nibir | ✅ |
| 6 | Dynasty 3176 | Minhazul Alvi | ✅ |
| 7 | FC Narsingdi Blasters | Towhidul Islam | ✅ |
| 8 | Ginger FC | Sazzadul Islam | ✅ |
| 9 | Lieutenant FC | Mahmud Hasan Buiyan | ✅ |
| 10 | Lords FC | Saidur Seyam | ✅ |
| 11 | Matriskx FC | Muhammad Rayen | ✅ |
| 12 | Playmaker FC | Hasibul Islam | ✅ |
| 13 | Reybon'$ XI | Taif Tanjil Srabon | ✅ |
| 14 | Tatakae FC | Afzal Hossain Miraz | ✅ |
| 15 | Urban Warriors | Samhan Hossain | ✅ |
| 16 | Vampire FC | Almas | ✅ |
| 17 | VAR Team | Ahmed Reja | ✅ |

Logins are `<club-slug>@vfa.com`, matching the twelve active managers. One shared
password, written once to `retired-manager-logins.secret.txt` in the project
root — gitignored, and the only copy. Move it somewhere safe and delete it.

No invitation or password was sent to anybody.

Re-run: `node scripts/retired-club-managers.mjs --domain vfa.com --password=<the one issued>`.
Without `--password` every run issues a new one and invalidates the old.

---

## Chatgaiya FC, and manager history

Done, the way option **গ** asked for — a manager can now be recorded against
more than one club, without `teams.manager_id` having to hold more than one.

That column stays unique on purpose. It is not a label: four RLS and storage
rules read `manager_id = current_manager_id()` to decide who may edit a club,
upload its crest and name its captain. Letting one manager row sit on two clubs
would have handed whoever runs the live club write access to the retired one as
well. So it keeps meaning **who runs this club now**, and the history went into
`season_team_snapshots` — a table that has been in the schema since the first
migration, with `manager_id` and `manager_name` per club per season, and was
empty because it is only written when a season closes.

Tashil Tazim now has The Hate Central FC as his club and Chatgaiya FC in
Seasons 1, 3 and 4, and neither record fights the other.

**Every manager is credited with every season their club played** — what you
asked for, and worth stating because it is an assumption: if somebody took a
club over halfway through its life, this credits them with the seasons before
they arrived. Correcting one is deleting a row.

31 rows, 17 clubs. `node scripts/backfill-manager-history.mjs --dry` shows them;
re-running writes nothing it has already written.

The twelve clubs still playing were left alone. They have a manager on record,
but nothing says that person held the club through its earlier seasons, and
guessing would put invented history on a live page. **If you know who ran them
in past seasons, tell me and I'll add those too.**

---

## The managers already on record

| Club | Manager |
|---|---|
| Astral Warriors | Shahriyar Saikot |
| Beast Era FC | Md Mainul Hasan |
| Blaze Dominion FC | HM Sanaullah |
| Dream Fail Team | Joy Antar Das |
| Invincible Gunners | Mahabubur Rahman Akash |
| Mystic Spyder | Mohammed Asif Khan |
| NR Elite | RI F AT |
| Scarlet Shield XI | Shahriar Ayon |
| Star Vipers CF | Sheikh Sajid |
| The Destroyers FC | Shahidul Islam Munna |
| The Hate Central FC | Tashil Tazim |
| Wretchedly Terrible FC | Jawadur Rafid |

---

## The clubs, for reference

| Club | Seasons | Record | Honours |
|---|---|---|---|
| Athletico Madrid | 4, 5 | P53 W39 D10 L4 | S4 VCL 🏆 · S5 VCL 🏆 · S4 VPL 2nd · S4 VSS 2nd · S5 VPL 2nd |
| VAR Team | 5, 6, 7 | P77 W25 D14 L38 | S7 VPL 🏆 · S7 VCL 🏆 |
| Apex Aces | 4, 5 | P47 W22 D3 L22 | S5 VPL 🏆 · S5 VCL 2nd |
| Ginger FC | 1, 3 | P18 W12 D3 L3 | S3 VPL 🏆 · S3 VCL 🏆 |
| FC Narsingdi Blasters | 1, 5 | P37 W11 D5 L21 | S1 VPL 🏆 |
| Lords FC | 1, 3, 5 | P44 W13 D4 L27 | S3 VCL 2nd |
| Chatgaiya FC | 1, 3, 4 | P36 W14 D5 L17 | S1 VPL 2nd |
| Lieutenant FC | 6 | P33 W23 D3 L7 | S6 VPL 2nd |
| Reybon'$ XI | 3, 4, 5, 6 | P86 W33 D11 L42 | — |
| Chaos FC | 6 | P33 W16 D0 L17 | — |
| Dragonstone FC | 6 | P32 W19 D1 L12 | — |
| Tatakae FC | 6 | P32 W10 D4 L18 | — |
| Dynasty 3176 | 6 | P30 W5 D4 L21 | — |
| Vampire FC | 6 | P30 W1 D6 L23 | — |
| Urban Warriors | 5 | P28 W9 D1 L18 | — |
| Playmaker FC | 1, 3 | P14 W3 D1 L10 | — |
| Matriskx FC | 1 | P8 W0 D0 L8 | — |
