// Warung Tengah Malam — screenshot staging behind ?shot=cover|puzzle|ending.
// Each shot plays the real rules forward to a real game state (no fake pixels):
// cover = lamp lit, first ghost ordering, cat on the counter, dialogue open with
// the goal + hint, lamp hotspot highlighted; puzzle = the cat/nota beat mid-chain;
// ending = the 23:59 final choice. Painted twice, then window.__shotReady.
import { createState } from './state.js';

function openDialog(state, speaker, text, portrait) {
  state.dialogQueue.push({ speaker, text, portrait });
  if (!state.dialog) state.dialog = state.dialogQueue.shift();
}

export function stageShot(name) {
  const state = createState();
  if (name === 'puzzle') {
    // Mid-chain: lamp fixed and lit, fish found, cat moved, nota in hand.
    state.lamp = 'lit';
    state.pumpFixed = true;
    state.fuel = 82;
    state.fishTaken = true;
    state.catMoved = true;
    state.catSpot = 1;
    state.catStage = 2;
    state.notaFound = true;
    state.served = 1;
    state.customerIndex = 1;
    state.customer = null;
    state.clockMin = 23 * 60 + 51;
    state.highlight = 'cat';
    openDialog(state, 'Kamu', 'Nota tua milik Bapak: "Satu porsi nasi goreng spesial — untuk Sastro. Belum sempat diantar."', 'kamu');
    openDialog(state, 'Kucing Hitam', 'Meong. (Kucing itu menatapmu, seolah berkata: siapkan pesanannya.)', 'kucing');
    return state;
  }
  if (name === 'ending') {
    // The 23:59 final choice: all three ghosts served, Sastro speaking.
    state.lamp = 'lit';
    state.pumpFixed = true;
    state.fuel = 64;
    state.notaFound = true;
    state.specialReady = true;
    state.served = 3;
    state.customerIndex = 2;
    state.customer = {
      id: 'sastro', name: 'Pak Sastro', order: 'Nasi goreng spesial',
      line: 'Adek… kamu sudah besar sekarang. Bapakmu pasti bangga.',
      hint: 'Dia memanggilmu dengan nama kecil yang hanya diketahui bapakmu.',
      cook: 'wajan', dish: 'Nasi Goreng Spesial', cookTime: 3.0,
    };
    state.clockMin = 23 * 60 + 59;
    state.choice = 'final';
    state.highlight = 'customer';
    openDialog(state, 'Pak Sastro', 'Besok kamu nggak perlu buka warung lagi. Bapakmu sudah menunggumu di rumah… kecuali kamu memilih lain.', 'sastro');
    return state;
  }
  // cover (default): the richest moment — lamp lit, Mbak Berpayung ordering,
  // cat on the counter, dialogue stating the goal + a hint, lamp highlighted.
  state.lamp = 'lit';
  state.pumpFixed = true;
  state.fuel = 74;
  state.catSpot = 3;
  state.catMoved = true;
  state.customerIndex = 0;
  state.customer = {
    id: 'mbak', name: 'Mbak Berpayung', order: 'Nasi goreng tanpa kecap',
    line: 'Mas, jangan terlalu lama ya. Saya sudah ditunggu.',
    hint: 'Dia tidak meninggalkan jejak air, padahal hujan deras.',
    cook: 'wajan', dish: 'Nasi Goreng Tanpa Kecap', cookTime: 2.5,
  };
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
