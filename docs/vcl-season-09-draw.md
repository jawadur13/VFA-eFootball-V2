# VCL Season 09: Swiss League draw, 1 Dec 2026

The owner asked for this draw. A script made it once, at 4:04 pm BD time on 1 Dec 2026, from a fresh random seed. The site replays its record at `/competitions/vfa-champions-league/draw`.

The draw is called random, as rulebook 4.4 does, because opponents are drawn at random. Clubs are seeded first, so every club gets a balanced schedule.

## Seeding
Clubs were seeded by the Season 08 VPL final table. RAVENIX did not play in Season 08, so it was seeded last.

| Pot | Seeds | Clubs |
|---|---|---|
| 1 | 1–4 | Blaze Dominion FC, NR Elite, Astral Warriors, Invincible Gunners |
| 2 | 5–8 | FC Vengeance, Mystic Spyder, Scarlet Shield XI, Wretchedly Terrible FC |
| 3 | 9–11 | Beast Era FC, The Destroyers FC, RAVENIX |

## How the draw works
Every club plays six different opponents: three at home and three away.

**Tickets.** A ticket sets how many opponents a club draws from each pot. In Pots 1 and 2, each club drew one ticket at random, in seed order:

| Ticket | Pot 1 club | Pot 2 club |
|---|---|---|
| 2·2·2 (two clubs per pot take this) | 2 from Pot 1, 2 from Pot 2, 2 from Pot 3 | the same |
| Pot 3 match at home | 2·3·1: one more Pot 2 opponent, one fewer from Pot 3 | 3·2·1: one more Pot 1 opponent, one fewer from Pot 3 |
| Pot 3 match away | 2·3·1, the same counts | 3·2·1, the same counts |

Pot 3 clubs all play 2·2·2.

Every 2·2·2 club plays one home and one away match against each pot. A club on a 2·3·1 or 3·2·1 ticket plays three opponents from one top pot, split 2–1 between home and away; its single Pot 3 match is at the venue its ticket names, which keeps it at three home and three away.

This plan is needed because a strict 2·2·2 for all eleven clubs is impossible. Pot 3 holds three clubs, and they have room for only 12 matches against Pots 1 and 2, while 16 would be needed.

**Balls.** The club balls were drawn one at a time: all of Pot 1, then Pot 2, then Pot 3. For each open slot of a drawn club, such as "Pot 2, home", a club was picked at random from those still able to take it. Any club that would have made the rest of the draw impossible to finish was left out first. Slots already filled by an earlier pick were simply shown.

**Checks.** The engine was tested on 1,500 test seeds before the official run, and every result was valid. Over those runs:
- two Pot 1 clubs met 67% of the time (2 in 3 is the expected rate);
- a Pot 1 club met a given Pot 2 club 62% of the time;
- a Pot 1 club met a given Pot 3 club 50% of the time.

## The record
- **Seed:** `0c6f202b90d2aa2905c5843b23db0907`
- **Tickets:**
  - Astral Warriors: 2·3·1, Pot 3 match away
  - Invincible Gunners: 2·3·1, Pot 3 match at home
  - Mystic Spyder: 3·2·1, Pot 3 match at home
  - Wretchedly Terrible FC: 3·2·1, Pot 3 match away
  - every other club: 2·2·2
- **Ball order:** Astral Warriors → Blaze Dominion FC → Invincible Gunners → NR Elite → Mystic Spyder → Wretchedly Terrible FC → FC Vengeance → Scarlet Shield XI → The Destroyers FC → RAVENIX → Beast Era FC

| Club | Home | Away |
|---|---|---|
| Blaze Dominion FC | NR Elite, Scarlet Shield XI, RAVENIX | Invincible Gunners, Mystic Spyder, The Destroyers FC |
| NR Elite | Astral Warriors, Wretchedly Terrible FC, Beast Era FC | Blaze Dominion FC, FC Vengeance, RAVENIX |
| Astral Warriors | Invincible Gunners, FC Vengeance, Mystic Spyder | NR Elite, Wretchedly Terrible FC, Beast Era FC |
| Invincible Gunners | Blaze Dominion FC, Mystic Spyder, The Destroyers FC | Astral Warriors, Scarlet Shield XI, Wretchedly Terrible FC |
| FC Vengeance | NR Elite, Wretchedly Terrible FC, RAVENIX | Astral Warriors, Scarlet Shield XI, Beast Era FC |
| Mystic Spyder | Blaze Dominion FC, Scarlet Shield XI, The Destroyers FC | Astral Warriors, Invincible Gunners, Wretchedly Terrible FC |
| Scarlet Shield XI | Invincible Gunners, FC Vengeance, Beast Era FC | Blaze Dominion FC, Mystic Spyder, The Destroyers FC |
| Wretchedly Terrible FC | Astral Warriors, Invincible Gunners, Mystic Spyder | NR Elite, FC Vengeance, RAVENIX |
| Beast Era FC | Astral Warriors, FC Vengeance, The Destroyers FC | NR Elite, Scarlet Shield XI, RAVENIX |
| The Destroyers FC | Blaze Dominion FC, Scarlet Shield XI, RAVENIX | Invincible Gunners, Mystic Spyder, Beast Era FC |
| RAVENIX | NR Elite, Wretchedly Terrible FC, Beast Era FC | Blaze Dominion FC, FC Vengeance, The Destroyers FC |

Each step of the draw, including the clubs in the bowl for each slot and the club picked, is in `src/features/draw/data/season-09-vcl.json`. Tests in `src/features/draw/record.test.ts` check the record against every rule above, so a damaged or hand-edited record fails the build.

## The page
`/competitions/vfa-champions-league/draw` replays the record step by step: the pots, the tickets, then each ball and each pick. It is marked "Record of the draw".
- **Controls:** play and pause, restart, one step back or forward, a timeline to drag or click, 1× or 2× speed, and Space and the arrow keys.
- **Club by club:** each club's six opponents are listed below the replay. The list stays folded until the replay ends or a visitor asks for it, so it does not spoil the replay.
- **Link:** the VCL page links to the replay ("Watch the draw").

Matchdays and Gameweeks are scheduled separately, after the draw.
