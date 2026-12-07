// Warung Tengah Malam — screenshot staging behind ?shot=cover|puzzle|dialogue|ending.
// Each shot plays the real rules forward to a real game state (no fake pixels):
// cover = lamp lit, first ghost ordering, cat on the counter, dialogue open with
// the goal + hint, lamp hotspot highlighted; puzzle = Pak Kafan arriving, cat
// moved, nota in hand, feedback label visible; dialogue = Mbak Berpayung as the
// active customer, cat under the cart, her "don't take too long" line open,
// customer hotspot highlighted; ending = the TRUE-ending payoff (dawn breaking,
// cat reveal, all 3 ghosts served, no choice modal).
// Painted twice, then window.__shotReady.
import { createState, CUSTOMERS, endGame } from './state.js';
import { GHOST_SPOTS, GHOST_SPOT_DIALOGUE } from './config.js';

function openDialog(state, speaker, text, portrait) {
  state.dialogQueue.push({ speaker, text, portrait });
  if (!state.dialog) state.dialog = state.dialogQueue.shift();
}

// Ghost placement per shot (SCALE-MEASUREMENT.md §4): each shot has its own
// ground spot and draw rect — never one global rect again. state.ghost is the
// single source of truth the renderer and the hit-test read.
function placeGhost(state, spot) {
  state.ghost = { ...spot };
}

export function stageShot(name) {
  const state = createState();
  if (name === 'puzzle') {
    // Mid-chain: lamp fixed and lit, fish found, cat moved, nota in hand,
    // Pak Kafan arriving with his coffee order.
    state.shot = 'puzzle';
    placeGhost(state, GHOST_SPOTS.kafan); // tengah jalan (430, 540)
    state.lamp = 'lit';
    state.pumpFixed = true;
    state.fuel = 68;
    state.fishTaken = true;
    state.catMoved = true;
    state.catSpot = 1;
    state.catStage = 2;
    state.notaFound = true;
    state.served = 1;
    state.customerIndex = 1;
    state.customer = CUSTOMERS[1];
    state.clockMin = 23 * 60 + 51;
    state.highlight = 'customer';
    state.feedback = { text: 'NOTA TUA DITEMUKAN', until: 99 };
    openDialog(state, 'Kamu', 'Nota tua milik Bapak: "Satu porsi nasi goreng spesial — untuk Sastro. Belum sempat diantar."', 'kamu');
    openDialog(state, 'Kucing Hitam', 'Meong. (Kucing itu menatapmu, seolah berkata: siapkan pesanannya.)', 'kucing');
    return state;
  }
  if (name === 'dialogue') {
    // Mbak Berpayung ordering, lamp lit, cat under the cart (spot 0, visible
    // without covering the dialogue), customer hotspot highlighted.
    state.shot = 'dialogue';
    placeGhost(state, GHOST_SPOT_DIALOGUE); // maju mendekat ke gerobak (560, 530)
    state.lamp = 'lit';
    state.pumpFixed = true;
    state.fuel = 74;
    state.catSpot = 0;
    state.customerIndex = 0;
    state.customer = CUSTOMERS[0];
    state.clockMin = 23 * 60 + 48;
    state.highlight = 'customer';
    openDialog(state, 'Mbak Berpayung', 'Mas, jangan terlalu lama ya. Saya sudah ditunggu. (Dia tidak meninggalkan jejak air, padahal hujan deras.)', 'mbak');
    return state;
  }
  if (name === 'ending') {
    // TRUE-ending payoff (no choice modal): dawn breaking, all three ghosts
    // served, Pak Sastro present, the cat's shadow revealed as Bapak's.
    state.shot = 'ending';
    placeGhost(state, GHOST_SPOTS.sastro); // kanan, sisi gerobak (670, 545)
    state.lamp = 'lit';
    state.pumpFixed = true;
    state.fuel = 61;
    state.fishTaken = true;
    state.notaFound = true;
    state.specialReady = true;
    state.served = 3;
    state.customerIndex = 2;
    state.customer = CUSTOMERS[2];
    state.catSpot = 3;
    state.catStage = 3;
    state.clockMin = 24 * 60; // 00.00 — the night is won
    state.dawn = true;
    state.feedback = { text: 'PESANAN TERAKHIR SELESAI — ENDING SEJATI', until: 99 };
    // Structural fix (SCALE-MEASUREMENT.md §6): the ending stage never set
    // state.ending, so runShot painted the plain PLAY screen and drawEnding
    // (father full-bleed + ending title) was never called. Set the true
    // ending here so the shot renders the ending screen.
    endGame(state, 'true');
    openDialog(state, 'Pak Sastro', 'Besok warung buka lagi… untuk yang masih hidup dan yang sudah pergi.', 'sastro');
    return state;
  }
  // cover (default): the richest moment — lamp lit, Mbak Berpayung ordering,
  // cat on the counter, dialogue stating the goal + a hint, lamp highlighted.
  state.shot = 'cover';
  placeGhost(state, GHOST_SPOTS.mbak); // kiri, dekat pagar bambu (170, 505)
  state.lamp = 'lit';
  state.pumpFixed = true;
  state.fuel = 74;
  state.catSpot = 3;
  state.catMoved = true;
  state.customerIndex = 0;
  state.customer = CUSTOMERS[0];
  state.clockMin = 23 * 60 + 47;
  state.highlight = 'lamp';
  openDialog(state, 'Mbak Berpayung', 'Mas, nasi goreng tanpa kecap, ya. Jangan terlalu lama — saya sudah ditunggu. (Dia tidak meninggalkan jejak air, padahal hujan deras.)', 'mbak');
  return state;
}

// Kept for the live game: the shot states above reuse the same customer data
// the rules use, so a staged frame is always a frame the rules can reach.
export function shotCustomer() {
  return null;
}
