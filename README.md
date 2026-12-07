# WARUNG TENGAH MALAM — satu porsi terakhir sebelum tengah malam

[![make.fun · best-point-and-click-game-20261206-2000](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/meongs123/warung-tengah-malam/rank.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/meongs123/warung-tengah-malam/reward.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)

**Tidak semua pelanggan datang untuk makan. Ada yang datang untuk berpamitan.**

Entry for the make.fun bounty [best-point-and-click-game-20261206-2000](https://make.fun/bounty/best-point-and-click-game-20261206-2000) — "Make the best point-and-click game". A one-screen point-and-click cozy horror game, vanilla JavaScript, zero dependencies, no network requests, all art procedural in code.

## The premise

You inherited your father's street nasi goreng cart. Tonight is your first night running it alone. He left three messages:

- Don't let the petromaks die.
- Serve customers as usual.
- Close before midnight, no matter what.

Survive until 00:00, keep the petromaks lit, and serve whoever comes. The first customer arrives without footsteps. The second asks for coffee with a face covered in burial shroud. The last one calls you by a childhood nickname only your father knew.

## The hook: the petromaks

The petromaks is the light source and the main timer. It dims over the night and loses pressure: a loose pump bolt must be tightened with the obeng, then relit with the korek. If it dies, the bad ending follows. Fuel runs 74% → 68% → 74% → 61% across the four staged shots; the clock runs 23:47 → 23:51 → 23:48 → 00:00.

## The three chained puzzles

- **P1 — Petromaks yang Sekarat (tutorial).** The lamp dims → the pump is loose → tighten it with the obeng → relight it with the korek.
- **P2 — Kucing Penjaga.** The black cat blocks the drawer → find leftover fish → feed the cat → it moves → your father's old note is inside the drawer.
- **P3 — Pesanan Terakhir.** The note shows an order in the name of someone dead for years → prepare the last order.

P1 → P2 → P3; the petromaks is the light and the timer throughout. The black cat sleeps under the cart, and every petromaks flicker changes its position; inspect its eyes and they reflect a figure that isn't behind you.

## The three ghost customers

- **Mbak Berpayung** — nasi goreng tanpa kecap. "Mas, jangan terlalu lama ya. Saya sudah ditunggu." No water footprints despite heavy rain, no shadow, no footsteps.
- **Pak Kafan** — kopi hitam pahit. "Dulu bapakmu selalu kasih saya kopi gratis." Face covered in burial shroud; the coffee comes from the termos on the small table.
- **Pak Sastro, the last customer** — nasi goreng spesial, the P3 last order. "Kamu sudah besar sekarang. Bapakmu pasti bangga."

The twist: your father used to stay open until midnight to serve people who had already died — they were his regulars. Tonight the last customer comes for the order your father never finished.

## The three endings

- **Tutup warung** (normal) — close the stall before midnight.
- **Layani pesanan terakhir** (true ending) — serve the last order. At 23:59 the last customer says: "Besok kamu nggak perlu buka warung lagi. Bapakmu sudah menunggumu di rumah."
- **Biarkan petromaks mati** (bad) — let the lamp die.

## Controls

- **Click** a hotspot to inspect it (gerobak, petromaks, kucing hitam, jalan gelap, meja kecil). Glowing outlines mark what is interactive.
- **Click** an inventory item (korek, obeng), then click a target in the world to use it. **ESC** / right-click cancels.
- **Click** the dialogue box to continue.

## Screenshots

All 1280×720 JPEG, ≤256 KiB, real renders from staged runs (`?shot=N`, frozen with `window.__shotReady`):

- `screenshots/1-cover.jpg` (181,794 B, sha `0c89130b…`) — the warung at night, petromaks lit, cat on the counter, Mbak Berpayung at the bamboo fence.
- `screenshots/2-puzzle.jpg` (184,364 B, sha `09417a02…`) — Pak Kafan standing in the middle of the road, "NOTA TUA DITEMUKAN", fuel 68%.
- `screenshots/3-dialogue.jpg` (186,069 B, sha `2602a82f…`) — Mbak Berpayung ordering, "Mas, jangan terlalu lama ya. Saya sudah ditunggu.", cat under the cart, fuel 74%.
- `screenshots/4-ending.jpg` (98,257 B, sha `e23f579c…`) — the true-ending payoff: Bapak full-bleed with the dawn breaking, "ENDING — PESANAN TERAKHIR SELESAI", 00:00. (The ending screen shows no fuel gauge.)

## Tests and determinism

- Tests: **21 passed / 0 failed** (`tests/test-warung.mjs`, run at the R3 scale fix; serve clicks follow the new ghost rects).
- Dossier: `out/dossier.json` (558,385 B, sha `1f095a80…`), two runs byte-identical.
- Audio is procedural WebAudio (crickets, flame, wok, bell) — no sound files. Mute with the speaker button.

## Play

Serve `game/` with any static server (`node serve.ts`, then open http://localhost:8080) and play in desktop Chrome. Hand-in check: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` writes `out/dossier.json`.

## Files

- `game/src/main.js` — game loop and wiring
- `game/src/state.js` — game state (clock, fuel, puzzles, customers, endings)
- `game/src/render.js` — canvas rendering (warung scene, petromaks glow, customers, cat)
- `game/src/config.js` — hotspots, customers, dialogue, puzzles
- `game/src/input.js` — click / inventory / dialogue input
- `game/src/shots.js` — shot scenes (`?shot=N`)
- `game/src/audio.js` — procedural WebAudio (rain, flame, wok, bell)
- `shots.json` — the four submission shots
- `screenshots/` — the four submission screenshots

## Known gaps (honest)

- The scene is a painted photo background with 2.5D layered character sprites (R3): soft contact shadows falling left away from the petromaks, flipped-sprite reflections on the wet road, and foreground occlusion (near bamboo fence, roadside grass, front rain) — all drawn in code, no new asset files. The ghost figures stay stylised renders, not live photography.
- The cover carries 8 label pills and reads crowded at thumbnail size.
- `game/src/render.js` is a 1,278-line monolith.
- The cat's father-shaped shadow in shot 4 reads as a dark lump at 768 px thumbnail (clearer at full size).
- The fuel margin is thin by design (signposted in-game, drain unchanged).
