// Warung Tengah Malam — pointer + keyboard input in logical 1280x720 space.
// Click: use the selected inventory item, or inspect the hotspot. Right-click (or
// the P key) toggles inspect mode. Number keys 1/2 select korek/obeng.
import { HOTSPOTS, VIEW_H, VIEW_W } from './config.js';

export function createInput(canvas, onEvent) {
  let scale = 1;
  let ox = 0;
  let oy = 0;

  function syncTransform() {
    const rect = canvas.getBoundingClientRect();
    scale = Math.min(rect.width / VIEW_W, rect.height / VIEW_H);
    ox = (rect.width - VIEW_W * scale) / 2;
    oy = (rect.height - VIEW_H * scale) / 2;
  }

  function toLogical(event) {
    syncTransform();
    return {
      x: (event.clientX - canvas.getBoundingClientRect().left - ox) / scale,
      y: (event.clientY - canvas.getBoundingClientRect().top - oy) / scale,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event);
    onEvent({ type: 'move', x: p.x, y: p.y });
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    if (event.button === 2) onEvent({ type: 'inspect-toggle', x: p.x, y: p.y });
    else onEvent({ type: 'click', x: p.x, y: p.y });
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Digit1') onEvent({ type: 'select', item: 'korek' });
    else if (event.code === 'Digit2') onEvent({ type: 'select', item: 'obeng' });
    else if (event.code === 'KeyP') onEvent({ type: 'inspect-toggle' });
    else if (event.code === 'Space' || event.code === 'Enter') onEvent({ type: 'advance' });
    else return;
    event.preventDefault();
  });

  return {
    // The choice buttons drawn by render.js, in logical space.
    choiceRect(kind) {
      if (kind === 'serve') return { x: 390, y: 350, w: 500, h: 48 };
      return { x: 390, y: 410, w: 500, h: 48 };
    },
    // Inventory slots drawn by render.js, in logical space.
    inventoryRect(item) {
      return item === 'korek' ? { x: 130, y: 658, w: 180, h: 52 } : { x: 330, y: 658, w: 180, h: 52 };
    },
    inRect(p, r) {
      return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    },
    hotspotLabel() {
      return HOTSPOTS;
    },
  };
}
