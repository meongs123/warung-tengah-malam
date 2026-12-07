// Warung Tengah Malam — boot and the one loop. The game runs on a fixed clock
// (one game minute every 4 real seconds); the renderer paints the state every
// frame. ?shot=cover|puzzle|dialogue|ending (with &seed=N ignored, the shots are staged
// from the real rules) paints that scene twice and sets window.__shotReady.
//
// Click a hotspot to inspect it; select korek/obeng in the inventory strip,
// then click a hotspot to use the item. Right-click or P toggles inspect mode.
// 1/2 select items, Space advances dialogue.
import { createState, tick, clickAt, hoverAt, selectItem, chooseEnding, advanceDialog } from './state.js';
import { createRenderer, preloadAssets, assetStatus, SCREEN_PLAY, SCREEN_ENDING } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const state = stageShot(name);
  state.time = 3.2; // steady rain + glow, not the first frame
  let painted = 0;
  function paint() {
    renderer.draw(state, state.ending ? SCREEN_ENDING : SCREEN_PLAY);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const state = createState();
  const input = createInput(canvas, (event) => {
    audio.unlock();
    if (event.type === 'move') {
      hoverAt(state, event.x, event.y);
      return;
    }
    if (event.type === 'select') { selectItem(state, event.item); return; }
    if (event.type === 'advance') { advanceDialog(state); return; }
    if (event.type === 'inspect-toggle') {
      state.inspectMode = !state.inspectMode;
      announce(state.inspectMode ? 'Mode periksa: klik hotspot untuk membaca deskripsinya.' : 'Mode normal.');
      return;
    }
    if (event.type !== 'click') return;
    // Ending screen: any click restarts the night.
    if (state.ending) {
      const fresh = createState();
      Object.assign(state, fresh);
      announce('Malam baru. Petromaks redup — perbaiki sebelum tengah malam.');
      return;
    }
    // Final choice buttons.
    if (state.choice) {
      if (input.inRect(event, input.choiceRect('serve'))) { chooseEnding(state, 'serve'); return; }
      if (input.inRect(event, input.choiceRect('close'))) { chooseEnding(state, 'close'); return; }
      return;
    }
    // Inventory strip.
    if (input.inRect(event, input.inventoryRect('korek'))) { selectItem(state, 'korek'); return; }
    if (input.inRect(event, input.inventoryRect('obeng'))) { selectItem(state, 'obeng'); return; }
    const before = state.dialog;
    const result = clickAt(state, event.x, event.y);
    if (result === 'serve') audio.bell();
    else if (result === 'cook') audio.sizzle(2.2);
    else if (state.customer && state.bell) { state.bell = false; audio.bell(); }
    if (state.dialog && state.dialog !== before) announce(`${state.dialog.speaker}: ${state.dialog.text}`);
    else if (result === 'none') announce('Jalan gelap dan hujan. Warungmu di tengah.');
  });

  // Opening: Bapak's three messages, then the lamp starts dying.
  state.dialogQueue.push(
    { speaker: 'Pesan Bapak', text: 'Jangan biarkan petromaks mati. Layani pelanggan seperti biasa. Tutup warung sebelum jam 12 malam.', portrait: 'bapak' },
    { speaker: 'Kamu', text: 'Malam pertamaku menjaga warung sendirian. Petromaksnya berkedip — pompanya longgar. Obeng dulu, baru korek.', portrait: 'kamu' },
  );
  state.dialog = state.dialogQueue.shift();

  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    if (!state.ending && !state.choice) tick(state, dt);
    else if (state.choice) state.time += dt;
    if (state.ending) renderer.draw(state, SCREEN_ENDING);
    else renderer.draw(state, SCREEN_PLAY);
  }
  announce('Warung Tengah Malam. Perbaiki petromaks, layani tiga pelanggan hantu sebelum tengah malam.');
  requestAnimationFrame(frame);
}

// R3: wait for the image preload before the first paint — both ?shot and the
// normal game. A failed image resolves too (fallback paint), so this never
// hangs on a missing asset.
preloadAssets().then(() => {
  window.__assetsReady = true;
  window.__assetStatus = assetStatus();
  if (shot) runShot(shot);
  else runGame();
});
