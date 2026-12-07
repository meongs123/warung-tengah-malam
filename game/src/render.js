// Warung Tengah Malam — drawing only: one dense painted night scene.
// Sky, moon, rooftops, string lights, the cart, the petromaks glow, the vendor,
// the black cat, the ghost customers, rain, mist, and every UI band carry
// information. No game rules here; state.js owns those.
import { CAT_SPOTS, GHOST_SPOTS, HOTSPOTS, ROAD_LABELS, SLIP_CENTERS, VIEW_H, VIEW_W } from './config.js';
import { catSpotRect, clockText, ghostRect, lampGlow, objectiveText } from './state.js';
import { FONT, FONT_UI } from './config.js';

export const SCREEN_PLAY = 'play';
export const SCREEN_ENDING = 'ending';

// ---- image assets (R3: image-based render) ---------------------------------
// Preloaded before the first frame (main.js gates on preloadAssets). Any image
// that fails to load falls back to the procedural painter for that element —
// never a black screen. URLs resolve against this module, so they work from
// any page that imports the game.
const ASSET_DEFS = [
  ['bg', '../assets/bg_nocat.jpg'],
  ['cat', '../assets/cat3d.png'],
  ['mbak', '../assets/mbak.png'],
  ['kafan', '../assets/kafan.png'],
  ['sastro', '../assets/sastro.png'],
  ['father', '../assets/father.jpg'],
  ['fatherChip', '../assets/father_chip.png'],
  ['fish', '../assets/fish.png'],
  ['thermos', '../assets/thermos.png'],
];
const images = {};
let preloadPromise = null;

export function preloadAssets() {
  if (preloadPromise) return preloadPromise;
  preloadPromise = Promise.all(ASSET_DEFS.map(([key, rel]) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { images[key] = { img, ok: true }; resolve(); };
    img.onerror = () => { images[key] = { img, ok: false }; resolve(); };
    img.src = new URL(rel, import.meta.url).href;
  }))).then(() => assetStatus());
  return preloadPromise;
}

export function assetStatus() {
  const out = {};
  for (const [key] of ASSET_DEFS) out[key] = !!(images[key] && images[key].ok);
  return out;
}

function asset(key) {
  const entry = images[key];
  return entry && entry.ok ? entry.img : null;
}

// Deterministic speckles so the painted texture is the same every frame.
function mulberry(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry(20261206);
const STARS = Array.from({ length: 90 }, () => ({ x: rand() * VIEW_W, y: rand() * 190, r: 0.5 + rand() * 1.4, a: 0.3 + rand() * 0.7 }));
const GRAIN = Array.from({ length: 420 }, () => ({ x: rand() * VIEW_W, y: rand() * VIEW_H, a: rand() * 0.05 }));
const RAIN = Array.from({ length: 110 }, () => ({ x: rand() * VIEW_W, y: rand() * VIEW_H, l: 8 + rand() * 14, s: 420 + rand() * 260 }));
// Near rain: longer, slightly brighter streaks that fall IN FRONT of the
// characters (drawWeather runs after the ghost and the cat).
const FRONT_RAIN = Array.from({ length: 18 }, () => ({ x: rand() * VIEW_W, y: rand() * VIEW_H, l: 20 + rand() * 14, s: 500 + rand() * 300 }));

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();
  function font(size, serif) {
    const key = `${size}|${serif ? 's' : 'u'}`;
    if (!fonts.has(key)) fonts.set(key, `${serif ? 'italic ' : ''}${size}px ${serif ? FONT : FONT_UI}`);
    return fonts.get(key);
  }
  function text(value, x, y, size, color, align, serif) {
    ctx.font = font(size, serif);
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function pill(x, y, w, h, fill, stroke) {
    rr(x, y, w, h, h / 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
  }
  function labelTag(x, y, title, sub, hot) {
    ctx.font = font(13, false);
    const w = Math.max(ctx.measureText(title).width, sub ? ctx.measureText(sub).width : 0) + 22;
    const h = sub ? 44 : 24;
    ctx.save();
    if (hot) { ctx.shadowColor = '#ffb347'; ctx.shadowBlur = 14; }
    pill(x - w / 2, y, w, h, hot ? 'rgba(46,26,8,0.92)' : 'rgba(10,14,30,0.82)', hot ? '#ffb347' : 'rgba(255,179,71,0.55)');
    ctx.restore();
    text(title, x, y + 17, 13, hot ? '#ffd9a0' : '#ffe9c4', 'center');
    if (sub) text(sub, x, y + 35, 10, '#c9b48a', 'center');
  }

  // ---- 2.5D grounding: contact shadows, wet-road reflections, foreground --
  // Light source: the petromaks hangs at the cart (right, x ~768). Shadows
  // fall LEFT, away from the lamp, soft-edged (radial gradient, never a hard
  // black disc). Ghosts are pale/translucent, so a ghost's shadow is fainter
  // than a solid object's (the cat's). Strength follows lampGlow — a dying
  // lamp throws almost no shadow.
  function softShadow(cx, cy, rx, ry, alpha, lean) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.translate(cx + lean, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(0,0,0,${alpha})`);
    g.addColorStop(0.65, `rgba(0,0,0,${alpha * 0.5})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Shadow strength for this frame: 1 with the lamp lit, ~0.45 when dim.
  function shadowStrength(state) {
    return 0.45 + 0.55 * lampGlow(state);
  }

  // Flipped-sprite reflection, cached per sprite+size: the sprite mirrored
  // vertically and squashed (feet at the top of the reflection, head at the
  // bottom), faded to transparent with depth. Drawn in slices with a gentle
  // sine offset so the wet road ripples. Only ever drawn on the wet road —
  // never over grass or the cart.
  const reflectionCache = new Map();
  function reflectionImage(img, w, h, squash) {
    const key = `${img.src}|${w}|${h}|${squash}`;
    let off = reflectionCache.get(key);
    if (off) return off;
    const H = Math.max(2, Math.round(h * squash));
    off = document.createElement('canvas');
    off.width = Math.max(2, Math.round(w));
    off.height = H;
    const o = off.getContext('2d');
    o.save();
    o.translate(0, H);
    o.scale(1, -squash);
    o.drawImage(img, 0, 0, w, h);
    o.restore();
    o.globalCompositeOperation = 'destination-in';
    const fade = o.createLinearGradient(0, 0, 0, H);
    fade.addColorStop(0, 'rgba(255,255,255,1)');
    fade.addColorStop(0.55, 'rgba(255,255,255,0.45)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    o.fillStyle = fade;
    o.fillRect(0, 0, off.width, H);
    reflectionCache.set(key, off);
    return off;
  }
  function drawReflection(img, cx, groundY, w, h, alpha, squash, time) {
    if (!img || alpha <= 0.01) return;
    const off = reflectionImage(img, w, h, squash);
    const slices = 12;
    const sliceH = off.height / slices;
    ctx.save();
    ctx.globalAlpha = alpha;
    for (let i = 0; i < slices; i += 1) {
      const depth = i / slices;
      const dx = Math.sin(i * 0.9 + time * 1.6) * 1.6 * depth;
      ctx.drawImage(off, 0, i * sliceH, off.width, sliceH, cx - off.width / 2 + dx, groundY + i * sliceH, off.width, sliceH);
    }
    ctx.restore();
  }

  // Foreground occlusion: the near run of the bamboo fence (left) and tufts
  // of roadside grass, drawn AFTER the characters so the ghosts and the cat
  // sit INSIDE the scene, not pasted on top of it. All procedural (no new
  // asset files). Positions match the photo bg: the fence runs x 0–135 with
  // rails at y ~390 and ~450; the grass grows at the road edge. Labels,
  // dialogue and the inventory are drawn later, so no pill or text is ever
  // covered by this layer.
  function drawForeground(state) {
    // Bamboo fence, near run: full-height slats from the fence top (y ~362)
    // to the grass (y ~528), slightly thicker and warmer than the far run
    // behind them — they are closer to the camera. In the cover shot they
    // cross Mbak's lower body (she stands behind the fence corner); in the
    // other shots they stand on empty roadside.
    const slatX = [6, 32, 58, 84, 110];
    for (const x of slatX) {
      const g = ctx.createLinearGradient(0, 362, 0, 528);
      g.addColorStop(0, '#6e5f3e');
      g.addColorStop(1, '#453a26');
      ctx.fillStyle = g;
      rr(x, 362, 12, 166, 3); ctx.fill();
      // Warm rim on the lamp side of each slat.
      ctx.fillStyle = 'rgba(185,138,74,0.30)';
      ctx.fillRect(x + 9, 366, 2, 158);
    }
    // Rails, aligned with the far fence's rails (y ~390 and ~450).
    ctx.fillStyle = '#54452c';
    ctx.fillRect(0, 390, 136, 7);
    ctx.fillRect(0, 448, 136, 7);
    ctx.fillStyle = 'rgba(185,138,74,0.18)';
    ctx.fillRect(0, 390, 136, 2);
    ctx.fillRect(0, 448, 136, 2);
    // Grass tufts at the road edge, in front of the ghosts' feet.
    drawGrassTuft(8, 558, 120, 11);
    drawGrassTuft(330, 560, 140, 23);
    drawGrassTuft(500, 558, 140, 37);
  }

  function drawGrassTuft(x0, baseY, w, seed) {
    const r = mulberry(seed);
    const greens = ['#0d1f14', '#122619', '#0a1810', '#1d3a24'];
    for (let i = 0; i < 9; i += 1) {
      const bx = x0 + r() * w;
      const h = 22 + r() * 26;
      const lean = -4 - r() * 9;
      ctx.strokeStyle = greens[i % greens.length];
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx, baseY);
      ctx.quadraticCurveTo(bx + lean * 0.4, baseY - h * 0.6, bx + lean, baseY - h);
      ctx.stroke();
    }
    // One warm-rimmed blade per tuft, catching the lamp.
    const bx = x0 + w * 0.7;
    ctx.strokeStyle = 'rgba(122,106,69,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx, baseY);
    ctx.quadraticCurveTo(bx - 3, baseY - 22, bx - 8, baseY - 40);
    ctx.stroke();
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
    view.x = (canvas.width - VIEW_W * view.scale) / 2;
    view.y = (canvas.height - VIEW_H * view.scale) / 2;
  }

  // ---- background ------------------------------------------------------------
  function drawSky(state) {
    const g = ctx.createLinearGradient(0, 0, 0, 300);
    g.addColorStop(0, '#070b1d');
    g.addColorStop(0.55, '#101a3a');
    g.addColorStop(1, '#1d2a4d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, 320);
    for (const s of STARS) {
      ctx.globalAlpha = s.a * (0.7 + 0.3 * Math.sin(state.time * 0.8 + s.x));
      ctx.fillStyle = '#dfe8ff';
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;
    // Moon with halo.
    const mg = ctx.createRadialGradient(1090, 70, 8, 1090, 70, 90);
    mg.addColorStop(0, 'rgba(255,244,200,0.85)');
    mg.addColorStop(0.35, 'rgba(255,244,200,0.25)');
    mg.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(990, -20, 200, 200);
    ctx.fillStyle = '#ffedb8';
    ctx.beginPath(); ctx.arc(1090, 70, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(210,190,140,0.5)';
    ctx.beginPath(); ctx.arc(1080, 62, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(1100, 80, 4, 0, Math.PI * 2); ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(24,34,66,0.85)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 340 + state.time * 6) % 1500) - 120;
      ctx.beginPath();
      ctx.ellipse(cx, 52 + i * 26, 110, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 60, 58 + i * 26, 80, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant rooftops + a mosque dome silhouette.
    ctx.fillStyle = '#0b1126';
    ctx.beginPath();
    ctx.moveTo(0, 300);
    ctx.lineTo(0, 235); ctx.lineTo(70, 235); ctx.lineTo(90, 210); ctx.lineTo(110, 235); ctx.lineTo(180, 235);
    ctx.lineTo(180, 250); ctx.lineTo(260, 250); ctx.lineTo(260, 220); ctx.lineTo(330, 220); ctx.lineTo(330, 250);
    ctx.lineTo(430, 250); ctx.lineTo(430, 228); ctx.lineTo(520, 228); ctx.lineTo(520, 252);
    ctx.lineTo(700, 252); ctx.lineTo(700, 238); ctx.lineTo(780, 238); ctx.lineTo(780, 252);
    ctx.lineTo(900, 252); ctx.lineTo(900, 232); ctx.lineTo(980, 232); ctx.lineTo(980, 252);
    ctx.lineTo(1080, 252); ctx.lineTo(1080, 240); ctx.lineTo(1180, 240); ctx.lineTo(1180, 252);
    ctx.lineTo(1280, 252); ctx.lineTo(1280, 300);
    ctx.closePath(); ctx.fill();
    // Lit windows in the distance.
    ctx.fillStyle = 'rgba(255,190,90,0.75)';
    [[60, 245], [280, 232], [460, 238], [730, 246], [930, 242], [1120, 248]].forEach(([x, y]) => ctx.fillRect(x, y, 7, 9));
    // True-ending dawn: a warm band breaks over the rooftops.
    if (state.dawn) {
      const dg = ctx.createLinearGradient(0, 230, 0, 320);
      dg.addColorStop(0, 'rgba(255,140,60,0)');
      dg.addColorStop(1, 'rgba(255,140,60,0.38)');
      ctx.fillStyle = dg;
      ctx.fillRect(0, 230, VIEW_W, 90);
    }
    // String lights across the top of the stall.
    ctx.strokeStyle = 'rgba(20,16,10,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(300, 96); ctx.quadraticCurveTo(640, 150, 980, 96); ctx.stroke();
    for (let i = 0; i <= 12; i += 1) {
      const t = i / 12;
      const x = 300 + t * 680;
      const y = 96 + Math.sin(t * Math.PI) * 42;
      const colors = ['#ffb347', '#ff7a5c', '#ffe9a8', '#9fd8ff'];
      ctx.fillStyle = colors[i % 4];
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(state.time * 2 + i);
      ctx.beginPath(); ctx.arc(x, y + 8, 4.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawRoad(state) {
    const g = ctx.createLinearGradient(0, 300, 0, VIEW_H);
    g.addColorStop(0, '#232c47');
    g.addColorStop(0.5, '#1a2138');
    g.addColorStop(1, '#12172a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 300, VIEW_W, VIEW_H - 300);
    // Wet road sheen + puddle reflections of the lamp.
    const glow = lampGlow(state);
    const pg = ctx.createRadialGradient(640, 560, 10, 640, 560, 260);
    pg.addColorStop(0, `rgba(255,150,50,${0.35 * glow})`);
    pg.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = pg;
    ctx.fillRect(340, 380, 600, 240);
    ctx.fillStyle = 'rgba(160,190,255,0.10)';
    ctx.beginPath(); ctx.ellipse(180, 585, 120, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(1080, 600, 150, 18, 0, 0, Math.PI * 2); ctx.fill();
    // Cobble hints + leaves.
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let i = 0; i < 40; i += 1) ctx.fillRect(20 + (i * 97) % 1240, 520 + (i * 53) % 110, 26, 4);
    ctx.fillStyle = 'rgba(120,90,40,0.5)';
    for (let i = 0; i < 12; i += 1) {
      ctx.beginPath(); ctx.ellipse(60 + (i * 113) % 1180, 610 + (i * 37) % 60, 7, 3, 0.5, 0, Math.PI * 2); ctx.fill();
    }
    // A tree at the dark road's edge, where the ghosts wait.
    ctx.strokeStyle = '#0a0e1e';
    ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(120, 330); ctx.quadraticCurveTo(110, 240, 130, 180); ctx.stroke();
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(122, 250); ctx.quadraticCurveTo(80, 210, 60, 180); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(124, 230); ctx.quadraticCurveTo(170, 200, 190, 170); ctx.stroke();
    ctx.fillStyle = 'rgba(10,20,14,0.9)';
    ctx.beginPath(); ctx.ellipse(120, 165, 90, 42, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(70, 185, 50, 26, 0, 0, Math.PI * 2); ctx.fill();
  }

  // ---- the stall ---------------------------------------------------------------
  function drawCart(state) {
    const glow = lampGlow(state);
    // Canopy: red-and-cream striped awning with scalloped edge.
    for (let i = 0; i < 10; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#a33327' : '#e8d9b0';
      ctx.fillRect(300 + i * 68, 100, 68, 46);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(300, 132, 680, 14);
    for (let i = 0; i < 10; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#a33327' : '#e8d9b0';
      ctx.beginPath(); ctx.arc(334 + i * 68, 146, 16, 0, Math.PI); ctx.fill();
    }
    ctx.fillStyle = '#7a2d22';
    ctx.fillRect(300, 100, 10, 250);
    ctx.fillRect(970, 100, 10, 250);
    // Chalk menu board in Bahasa.
    ctx.save();
    ctx.translate(950, 170);
    ctx.rotate(0.02);
    ctx.fillStyle = '#20242e';
    rr(-78, -58, 156, 116, 6); ctx.fill();
    ctx.strokeStyle = '#8a6b3a'; ctx.lineWidth = 5; ctx.stroke();
    text('MENU', 0, -34, 15, '#ffe9a8', 'center');
    text('NASI GORENG 15K', 0, -14, 11, '#f2ead0', 'center');
    text('MIE GORENG 12K', 0, 2, 11, '#f2ead0', 'center');
    text('KOPI TUBRUK 5K', 0, 18, 11, '#f2ead0', 'center');
    text('BUKA S/D 00.00', 0, 40, 10, '#ffb347', 'center');
    ctx.restore();
    // Cart body: warm wood planks, big wheel, crates, jars, banana leaves.
    ctx.fillStyle = '#6b4423';
    rr(330, 400, 560, 130, 10); ctx.fill();
    ctx.fillStyle = '#7d5230';
    for (let y = 412; y < 520; y += 22) ctx.fillRect(340, y, 540, 3);
    ctx.fillStyle = '#5a3a1e';
    ctx.fillRect(330, 400, 560, 12);
    // Big cart wheel.
    ctx.fillStyle = '#3d2712';
    ctx.beginPath(); ctx.arc(400, 545, 42, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(400, 545, 30, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(400, 545); ctx.lineTo(400 + Math.cos(a) * 38, 545 + Math.sin(a) * 38); ctx.stroke();
    }
    ctx.fillStyle = '#2a1a0c';
    ctx.beginPath(); ctx.arc(400, 545, 8, 0, Math.PI * 2); ctx.fill();
    // Wok on the stove, steaming.
    ctx.fillStyle = '#1c1c22';
    ctx.beginPath(); ctx.ellipse(595, 372, 78, 26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c96a2e';
    ctx.beginPath(); ctx.ellipse(595, 366, 62, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a4a1e';
    ctx.beginPath(); ctx.ellipse(595, 364, 46, 10, 0, 0, Math.PI * 2); ctx.fill();
    if (state.cooking) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      for (let i = 0; i < 5; i += 1) {
        const sy = 350 - ((state.time * 40 + i * 22) % 60);
        ctx.beginPath(); ctx.ellipse(570 + i * 12 + Math.sin(state.time * 2 + i) * 6, sy, 8, 14, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Stove flame under the wok.
    ctx.fillStyle = `rgba(255,${140 + Math.floor(40 * Math.sin(state.time * 9))},40,0.85)`;
    ctx.beginPath(); ctx.ellipse(595, 392, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
    // Jars, bottles, banana leaves, kerupuk jar.
    const jarColors = ['#d8a24a', '#7a9a5a', '#b05a3a', '#c9b48a'];
    jarColors.forEach((c, i) => {
      ctx.fillStyle = c;
      rr(340 + i * 34, 356, 26, 44, 6); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(344 + i * 34, 360, 5, 34);
    });
    ctx.fillStyle = '#3f7a34';
    ctx.beginPath(); ctx.ellipse(830, 385, 52, 12, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(845, 378, 44, 10, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(240,220,170,0.9)';
    rr(880, 352, 46, 48, 6); ctx.fill();
    ctx.fillStyle = '#d8b96a';
    for (let i = 0; i < 3; i += 1) ctx.fillRect(884, 358 + i * 14, 38, 8);
    // Drawer (laci) with the old nota inside once opened.
    ctx.fillStyle = state.notaFound ? '#8a5a2b' : '#4a2f16';
    rr(700, 430, 110, 70, 6); ctx.fill();
    ctx.strokeStyle = '#2a1a0c'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#d8b96a';
    ctx.beginPath(); ctx.arc(755, 465, 6, 0, Math.PI * 2); ctx.fill();
    if (state.notaFound) {
      ctx.fillStyle = '#f2ead0';
      ctx.save(); ctx.translate(755, 452); ctx.rotate(-0.08);
      ctx.fillRect(-26, -14, 52, 28);
      ctx.fillStyle = '#5a4a2a';
      ctx.fillRect(-20, -8, 40, 2); ctx.fillRect(-20, -2, 40, 2); ctx.fillRect(-20, 4, 28, 2);
      ctx.restore();
    }
    // Small table: thermos, lilin, toples kerupuk.
    ctx.fillStyle = '#5a3a1e';
    ctx.fillRect(1000, 470, 130, 12);
    ctx.fillRect(1010, 482, 10, 60);
    ctx.fillRect(1110, 482, 10, 60);
    ctx.fillStyle = '#c94f3d';
    rr(1024, 420, 34, 52, 8); ctx.fill();
    ctx.fillStyle = '#e8e0c8';
    rr(1028, 412, 26, 12, 4); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,150,0.9)';
    ctx.beginPath(); ctx.arc(1090, 448, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2ead0';
    ctx.fillRect(1086, 452, 8, 18);
    ctx.fillStyle = 'rgba(240,220,170,0.9)';
    rr(1108, 432, 30, 40, 6); ctx.fill();
    // Crates + fish scraps + sandals + mat on the ground.
    ctx.fillStyle = '#6b4a26';
    ctx.fillRect(180, 520, 120, 60);
    ctx.fillRect(200, 500, 80, 60);
    ctx.strokeStyle = '#3d2712'; ctx.lineWidth = 2;
    ctx.strokeRect(180, 520, 120, 60);
    ctx.strokeRect(200, 500, 80, 60);
    if (!state.fishTaken) {
      ctx.fillStyle = '#c9c9c9';
      ctx.beginPath(); ctx.ellipse(240, 545, 26, 9, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(264, 542); ctx.lineTo(278, 534); ctx.lineTo(278, 552); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#222';
      ctx.beginPath(); ctx.arc(228, 543, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath(); ctx.ellipse(330, 600, 26, 8, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(368, 604, 26, 8, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a4a3a';
    ctx.fillRect(480, 596, 260, 10);
    // Petromaks lamp hanging from the canopy — the single orange heart.
    const lampX = 642; const lampY = 176;
    const lg = ctx.createRadialGradient(lampX, lampY, 6, lampX, lampY, 190);
    lg.addColorStop(0, `rgba(255,170,60,${0.55 * glow})`);
    lg.addColorStop(0.4, `rgba(255,140,40,${0.22 * glow})`);
    lg.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(lampX - 200, lampY - 200, 400, 400);
    ctx.strokeStyle = '#2a1a0c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(lampX, 146); ctx.lineTo(lampX, lampY - 34); ctx.stroke();
    ctx.fillStyle = '#3a3a42';
    rr(lampX - 16, lampY - 38, 32, 12, 4); ctx.fill();
    ctx.fillStyle = state.lamp === 'dead' ? '#3a3f4a' : `rgba(255,${190 + Math.floor(30 * glow)},90,${0.55 + 0.45 * glow})`;
    ctx.beginPath(); ctx.ellipse(lampX, lampY - 6, 20, 26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#22242e'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(lampX, lampY - 6, 20, 26, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(lampX - 20, lampY - 6); ctx.lineTo(lampX + 20, lampY - 6); ctx.stroke();
    ctx.fillStyle = '#3a3a42';
    rr(lampX - 24, lampY + 18, 48, 10, 4); ctx.fill();
    ctx.fillStyle = '#2a2a32';
    ctx.beginPath(); ctx.ellipse(lampX, lampY + 30, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
    // Moths circling the lamp.
    ctx.fillStyle = 'rgba(255,230,170,0.8)';
    for (let i = 0; i < 4; i += 1) {
      const a = state.time * 1.4 + (i * Math.PI) / 2;
      ctx.beginPath(); ctx.arc(lampX + Math.cos(a) * 42, lampY - 4 + Math.sin(a * 1.3) * 26, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawVendor(state) {
    // The player: vendor behind the cart, apron, cap, hand on the wok.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(595, 430, 70, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3d5a80';
    rr(545, 300, 100, 110, 18); ctx.fill();
    ctx.fillStyle = '#e8d9b0';
    rr(560, 320, 70, 90, 10); ctx.fill();
    ctx.fillStyle = '#a33327';
    ctx.fillRect(560, 320, 70, 10);
    // Head + cap + face.
    ctx.fillStyle = '#c98d5f';
    ctx.beginPath(); ctx.arc(595, 272, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a4a6a';
    ctx.beginPath(); ctx.arc(595, 262, 27, Math.PI, 0); ctx.fill();
    ctx.fillRect(566, 258, 58, 8);
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(586, 272, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(604, 272, 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7a4a2a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(595, 282, 8, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    // Arm reaching to the wok, spatula in hand.
    ctx.strokeStyle = '#3d5a80'; ctx.lineWidth = 13; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(640, 330); ctx.quadraticCurveTo(680, 350, 668, 372); ctx.stroke();
    ctx.strokeStyle = '#c9b48a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(668, 372); ctx.lineTo(640, 356); ctx.stroke();
    ctx.fillStyle = '#8a8a92';
    ctx.beginPath(); ctx.ellipse(636, 354, 10, 5, -0.5, 0, Math.PI * 2); ctx.fill();
  }

  function drawCat(state) {
    const spot = catSpotRect(state);
    const sprite = asset('cat');
    if (sprite) {
      // Fit the sprite inside its perch rect, anchored at the bottom.
      const scale = Math.min(spot.w / sprite.naturalWidth, spot.h / sprite.naturalHeight);
      const dw = sprite.naturalWidth * scale;
      const dh = sprite.naturalHeight * scale;
      const dx = spot.x + (spot.w - dw) / 2;
      const dy = spot.y + spot.h - dh;
      // Solid object, so a firmer shadow than a ghost's — still soft-edged,
      // falling left away from the lamp. Reflection only on the wet road
      // (spots 0 and 2); on the counter or the stool there is no puddle.
      softShadow(spot.x + spot.w / 2, spot.y + spot.h - 4, (spot.w / 2) * 1.1, 7, 0.35 * shadowStrength(state), -spot.w * 0.12);
      if (state.catSpot === 0 || state.catSpot === 2) {
        drawReflection(sprite, dx + dw / 2, spot.y + spot.h, dw, dh, 0.14, 0.35, state.time);
      }
      ctx.drawImage(sprite, dx, dy, dw, dh);
      // The cat's shadow is not a cat's shadow — stage 3 of the inspection.
      if (state.catStage >= 3) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.beginPath(); ctx.ellipse(dx + dw / 2, dy + dh * 0.72, dw * 0.2, dh * 0.28, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(dx + dw / 2, dy + dh * 0.3, dw * 0.1, 0, Math.PI * 2); ctx.fill();
      }
      return;
    }
    drawCatProcedural(state, spot);
  }

  // Fallback when cat3d.png fails to load: the old painted cat, unchanged.
  function drawCatProcedural(state, spot) {
    const x = spot.x; const y = spot.y;
    softShadow(x + spot.w / 2, y + spot.h - 4, (spot.w / 2) * 1.1, 7, 0.35 * shadowStrength(state), -spot.w * 0.12);
    // Black cat, orange rim light from the lamp, glowing eyes.
    const glow = lampGlow(state);
    ctx.fillStyle = '#0d0d12';
    ctx.beginPath(); ctx.ellipse(x + 62, y + 42, 52, 24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 102, y + 26, 20, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 88, y + 14); ctx.lineTo(x + 92, y - 8); ctx.lineTo(x + 100, y + 10); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 104, y + 10); ctx.lineTo(x + 112, y - 8); ctx.lineTo(x + 116, y + 14); ctx.closePath(); ctx.fill();
    // Tail curled up.
    ctx.strokeStyle = '#0d0d12'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + 14, y + 44); ctx.quadraticCurveTo(x - 6, y + 20, x + 12, y + 2); ctx.stroke();
    // Orange rim light along the back.
    ctx.strokeStyle = `rgba(255,150,50,${0.35 + 0.5 * glow})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x + 62, y + 40, 50, 22, 0, Math.PI, Math.PI * 2); ctx.stroke();
    // Glowing eyes.
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.ellipse(x + 96, y + 24, 4, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 108, y + 24, 4, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111';
    ctx.fillRect(x + 95, y + 22, 2, 4);
    ctx.fillRect(x + 107, y + 22, 2, 4);
    // Whiskers.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 118, y + 30); ctx.lineTo(x + 134, y + 26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 118, y + 33); ctx.lineTo(x + 134, y + 36); ctx.stroke();
    // The cat's shadow is not a cat's shadow — stage 3 of the inspection.
    if (state.catStage >= 3) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.beginPath(); ctx.ellipse(x + 62, y + 62, 26, 30, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 62, y + 26, 13, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Order slip floating beside the ghost (shared by sprite + procedural).
  function drawOrderSlip(x, y, bob) {
    ctx.fillStyle = '#f2ead0';
    ctx.save(); ctx.translate(x + 130, y + 120 + bob); ctx.rotate(0.06);
    ctx.fillRect(-34, -22, 68, 44);
    ctx.fillStyle = '#5a4a2a';
    ctx.fillRect(-26, -14, 52, 2); ctx.fillRect(-26, -6, 52, 2); ctx.fillRect(-26, 2, 36, 2);
    ctx.restore();
    text('PESANAN', x + 130, y + 88 + bob, 11, '#ffd9a0', 'center');
  }

  function drawGhost(state, cust) {
    // Ghost placement comes from state.ghost (per-shot preset in shots.js,
    // home spot in live play) — SCALE-MEASUREMENT.md §4. Never a global rect.
    // Sprites are 400x480 (5:6); the draw rects are sized so the visible body
    // (head to feet) matches the perspective scale at the ghost's ground-y.
    const g = state.ghost || GHOST_SPOTS[cust.id]
      || { cx: 400, groundY: 600, drawX: 300, drawTop: 360, drawW: 200, drawH: 240, bodyH: 215, shadowRx: 72 };
    const sprite = asset(cust.id);
    const bob = Math.sin(state.time * 1.2) * 5;
    if (sprite) {
      const glow = lampGlow(state);
      // Cold mist halo behind the sprite, centred on the body.
      const haloX = g.cx;
      const haloY = g.drawTop + 0.5 * g.bodyH;
      const haloR = 170 * g.drawH / 240;
      const mg = ctx.createRadialGradient(haloX, haloY, 10, haloX, haloY, haloR);
      mg.addColorStop(0, `rgba(190,210,245,${0.16 + 0.14 * glow})`);
      mg.addColorStop(1, 'rgba(190,210,245,0)');
      ctx.fillStyle = mg;
      ctx.fillRect(haloX - haloR, haloY - haloR, haloR * 2, haloR * 2);
      // Contact shadow first (lamp to the right, so it falls LEFT — faint,
      // because the ghost is pale/translucent), then the wet-road reflection
      // over its lower edge: the mirrored sprite, feet at the top, fading
      // with depth. Reflection over shadow reads as light on wet asphalt.
      softShadow(g.cx, g.groundY - 2, g.shadowRx * 1.35, 8, 0.24 * shadowStrength(state), -g.shadowRx * 0.45);
      ctx.fillStyle = 'rgba(223,230,242,0.10)';
      ctx.beginPath(); ctx.ellipse(g.cx, g.groundY + 2, g.shadowRx * 1.2, 7, 0, 0, Math.PI * 2); ctx.fill();
      drawReflection(sprite, g.cx, g.groundY + 2, g.drawW, g.drawH, 0.20, 0.38, state.time);
      // Lamp-lit alpha: floor 0.55 so the sprite stays readable even when
      // the lamp is dim (the old procedural floor, 0.25+0.45*glow, nearly
      // vanished in the dark).
      ctx.save();
      ctx.globalAlpha = 0.55 + 0.45 * glow;
      ctx.shadowColor = 'rgba(190,210,245,0.5)';
      ctx.shadowBlur = 18;
      ctx.drawImage(sprite, g.drawX, g.drawTop + bob, g.drawW, g.drawH);
      ctx.restore();
      drawOrderSlipFor(state, g, bob);
      return;
    }
    drawGhostProcedural(state, cust, g);
  }

  // Order-slip centre: the staged table per shot, else just right of the ghost.
  function slipCenter(state, g) {
    const staged = state.shot && SLIP_CENTERS[state.shot];
    if (staged) return staged;
    return { x: g.drawX + g.drawW + 49, y: g.drawTop + 120 };
  }
  function drawOrderSlipFor(state, g, bob) {
    const c = slipCenter(state, g);
    drawOrderSlip(c.x - 130, c.y - 120, bob);
  }

  // Fallback when a ghost sprite fails to load: the old painted ghost,
  // scaled into the same placement rect as the sprite path.
  function drawGhostProcedural(state, cust, g) {
    const bob = Math.sin(state.time * 1.2) * 5;
    const glow = lampGlow(state);
    // Cold mist halo behind the ghost, centred on the body.
    const haloX = g.cx;
    const haloY = g.drawTop + 0.5 * g.bodyH;
    const haloR = 170 * g.drawH / 240;
    const mg = ctx.createRadialGradient(haloX, haloY, 10, haloX, haloY, haloR);
    mg.addColorStop(0, `rgba(190,210,245,${0.16 + 0.14 * glow})`);
    mg.addColorStop(1, 'rgba(190,210,245,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(haloX - haloR, haloY - haloR, haloR * 2, haloR * 2);
    // Soft contact shadow, falling left away from the lamp (procedural
    // fallback keeps the old puddle ellipse — no sprite to flip).
    softShadow(g.cx, g.groundY - 2, g.shadowRx * 1.35, 8, 0.24 * shadowStrength(state), -g.shadowRx * 0.45);
    // Draw the 200x240 procedural ghost scaled into the placement rect.
    ctx.save();
    ctx.translate(g.drawX, g.drawTop + bob);
    ctx.scale(g.drawW / 200, g.drawH / 240);
    const x = 0; const y = 0;
    // Ghosts are only fully visible in lamplight — softer than before.
    ctx.globalAlpha = 0.25 + 0.45 * glow;
    ctx.shadowColor = 'rgba(190,210,245,0.55)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#dfe6f2';
    // Shroud body.
    ctx.beginPath();
    ctx.moveTo(x + 20, y + 210);
    ctx.quadraticCurveTo(x + 10, y + 90, x + 55, y + 60);
    ctx.quadraticCurveTo(x + 100, y + 90, x + 92, y + 210);
    ctx.quadraticCurveTo(x + 70, y + 196, x + 55, y + 210);
    ctx.quadraticCurveTo(x + 40, y + 196, x + 20, y + 210);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(180,200,235,0.5)';
    ctx.beginPath(); ctx.ellipse(x + 55, y + 150, 34, 46, 0, 0, Math.PI * 2); ctx.fill();
    // Head.
    ctx.fillStyle = '#e8edf7';
    ctx.beginPath(); ctx.arc(x + 55, y + 52 + bob, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1a26';
    ctx.beginPath(); ctx.ellipse(x + 46, y + 50 + bob, 4, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 64, y + 50 + bob, 4, 6, 0, 0, Math.PI * 2); ctx.fill();
    if (cust.id === 'mbak') {
      // Long dark hair framing the face, umbrella held just above her head.
      ctx.fillStyle = '#2a2018';
      ctx.beginPath(); ctx.ellipse(x + 55, y + 56 + bob, 30, 30, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8edf7';
      ctx.beginPath(); ctx.arc(x + 55, y + 52 + bob, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7a2d3d';
      ctx.beginPath(); ctx.moveTo(x - 10, y + 26 + bob); ctx.quadraticCurveTo(x + 55, y - 34 + bob, x + 120, y + 26 + bob); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#5a1f2c'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + 55, y - 28 + bob); ctx.lineTo(x + 55, y + 24 + bob); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 55, y + 24 + bob); ctx.lineTo(x + 82, y + 60 + bob); ctx.stroke();
      ctx.fillStyle = '#c9a24a';
      ctx.beginPath(); ctx.ellipse(x + 30, y + 16 + bob, 8, 4, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3d5a80';
      ctx.beginPath(); ctx.ellipse(x + 55, y + 44 + bob, 14, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1a1a26';
      ctx.beginPath(); ctx.ellipse(x + 46, y + 50 + bob, 4, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + 64, y + 50 + bob, 4, 6, 0, 0, Math.PI * 2); ctx.fill();
    } else if (cust.id === 'kafan') {
      // Kafan cloth over the face, tied at the top.
      ctx.fillStyle = '#e8e2d0';
      ctx.beginPath(); ctx.arc(x + 55, y + 52 + bob, 28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c9bfa4';
      ctx.beginPath(); ctx.moveTo(x + 40, y + 32 + bob); ctx.lineTo(x + 55, y + 18 + bob); ctx.lineTo(x + 70, y + 32 + bob); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x + 34, y + 52 + bob); ctx.lineTo(x + 76, y + 52 + bob); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 34, y + 62 + bob); ctx.lineTo(x + 76, y + 62 + bob); ctx.stroke();
    } else {
      // Pak Sastro: old, kind, a peci and a batik sash; he knows the small name.
      ctx.fillStyle = '#2a2a32';
      ctx.beginPath(); ctx.arc(x + 55, y + 34 + bob, 26, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#8a5a2b';
      ctx.beginPath(); ctx.ellipse(x + 55, y + 58 + bob, 10, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a33327';
      ctx.fillRect(x + 22, y + 120, 66, 14);
      ctx.fillStyle = '#e8d9b0';
      for (let i = 0; i < 4; i += 1) { ctx.beginPath(); ctx.arc(x + 30 + i * 18, y + 127, 3, 0, Math.PI * 2); ctx.fill(); }
    }
    // Pale arms reaching from the shroud toward the warm cart.
    ctx.fillStyle = '#dfe6f2';
    ctx.beginPath(); ctx.ellipse(x + 16, y + 150 + bob, 10, 34, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 94, y + 150 + bob, 10, 34, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
    // Faint reflection in the puddle below the ghost.
    ctx.globalAlpha = 0.10 + 0.08 * glow;
    ctx.fillStyle = '#dfe6f2';
    ctx.beginPath(); ctx.ellipse(g.cx, g.groundY + 2, 42 * g.drawH / 240, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    drawOrderSlipFor(state, g, bob);
  }

  // ---- weather + texture ---------------------------------------------------------
  function drawWeather(state, light) {
    // The bg already carries rain: in image mode draw far fewer, fainter
    // streaks; the full fall stays for the procedural fallback.
    const streaks = light ? RAIN.slice(0, 42) : RAIN;
    ctx.strokeStyle = light ? 'rgba(180,200,255,0.15)' : 'rgba(180,200,255,0.28)';
    ctx.lineWidth = 1;
    for (const r of streaks) {
      const y = (r.y + state.time * r.s) % VIEW_H;
      ctx.beginPath();
      ctx.moveTo(r.x, y);
      ctx.lineTo(r.x - 3, y + r.l);
      ctx.stroke();
    }
    // Near rain, in FRONT of the characters: longer, slightly brighter
    // streaks. drawWeather already runs after the ghost and the cat, so both
    // rain passes fall in front of them.
    ctx.strokeStyle = 'rgba(190,210,255,0.20)';
    ctx.lineWidth = 1.2;
    for (const r of FRONT_RAIN) {
      const y = (r.y + state.time * r.s) % VIEW_H;
      ctx.beginPath();
      ctx.moveTo(r.x, y);
      ctx.lineTo(r.x - 4, y + r.l);
      ctx.stroke();
    }
    // Low mist over the road.
    const mg = ctx.createLinearGradient(0, 480, 0, 620);
    mg.addColorStop(0, 'rgba(160,180,220,0)');
    mg.addColorStop(1, 'rgba(160,180,220,0.10)');
    ctx.fillStyle = mg;
    ctx.fillRect(0, 480, VIEW_W, 140);
    for (const g of GRAIN) {
      ctx.fillStyle = `rgba(255,255,255,${g.a})`;
      ctx.fillRect(g.x, g.y, 1.5, 1.5);
    }
    // Vignette.
    const vg = ctx.createRadialGradient(640, 360, 260, 640, 360, 760);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,10,0.5)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // ---- UI ------------------------------------------------------------------------
  function drawTopBar(state) {
    ctx.fillStyle = 'rgba(8,10,24,0.88)';
    ctx.fillRect(0, 0, VIEW_W, 46);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(0, 46, VIEW_W, 2);
    text('WARUNG TENGAH MALAM', 18, 30, 19, '#ffd9a0', 'left', true);
    text(`${clockText(state)}  ·  MALAM KE-1`, 300, 30, 17, '#eef1f5');
    const obj = objectiveText(state);
    ctx.font = font(14, false);
    const ow = ctx.measureText(obj).width + 28;
    pill(560, 10, ow, 26, 'rgba(255,179,71,0.16)', '#ffb347');
    text(obj, 574, 28, 14, '#ffe9c4');
    // Lamp gauge.
    const gx = 1010;
    text('PETROMAKS', gx, 18, 11, '#c9b48a');
    ctx.fillStyle = '#22283a';
    rr(gx, 22, 150, 12, 6); ctx.fill();
    const frac = Math.max(0, state.fuel / 100);
    ctx.fillStyle = state.fuel < 25 ? '#e5534b' : state.fuel < 40 ? '#ffb347' : '#ff8c2e';
    if (frac > 0) { rr(gx, 22, 150 * frac, 12, 6); ctx.fill(); }
    text(`${Math.round(state.fuel)}%`, gx + 158, 33, 12, '#eef1f5');
    text(`HANTU ${state.served}/3`, 880, 30, 14, '#9fd8ff');
  }

  function drawLabels(state) {
    const hot = state.highlight || state.hover;
    // Highlight ring first, so it never crosses the label pills. The
    // customer ring follows the active ghost's draw rect, not the old
    // static HOTSPOTS.customer rect.
    const hotRaw = hot === 'cat' ? catSpotRect(state) : hot === 'customer' ? ghostRect(state) : (hot && HOTSPOTS[hot]);
    if (hot && hotRaw) {
      const h = hot === 'customer'
        ? { x: hotRaw.drawX, y: hotRaw.drawTop, w: hotRaw.drawW, h: hotRaw.drawH }
        : hotRaw;
      const pulse = 3 + Math.sin(state.time * 4) * 1.5;
      ctx.strokeStyle = '#ffb347';
      ctx.lineWidth = pulse;
      ctx.setLineDash([10, 6]);
      rr(h.x - 6, h.y - 6, h.w + 12, h.h + 12, 10);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // R3 label positions, matched to the image bg (logical 1280x720).
    const lamp = HOTSPOTS.lamp;
    labelTag(lamp.x + lamp.w / 2, lamp.y - 40, 'PETROMAKS', state.lamp === 'lit' ? 'menyala · minyak ' + Math.round(state.fuel) + '%' : 'redup — pompa longgar', hot === 'lamp');
    const cart = HOTSPOTS.cart;
    labelTag(cart.x + cart.w / 2, cart.y - 40, 'GEROBAK NASI GORENG', 'wajan · laci · menu kapur', hot === 'cart' || hot === 'wajan');
    const spot = catSpotRect(state);
    // Spot 1 (on the small stool) would collide with the thermos label, so
    // the cat label rides higher there.
    const catLabelY = state.catSpot === 1 ? spot.y - 95 : spot.y - 52;
    labelTag(spot.x + spot.w / 2, catLabelY, 'KUCING HITAM', 'penjaga warung', hot === 'cat');
    // JALAN GELAP rides per shot so it never sits under the ghost
    // (SCALE-MEASUREMENT.md §4.1): cover (600,360), puzzle (180,400).
    const roadLabel = (state.shot && ROAD_LABELS[state.shot]) || { x: 300, y: 360 };
    labelTag(roadLabel.x, roadLabel.y, 'JALAN GELAP', 'pelanggan datang dari sini', hot === 'road');
    // Above the fish, one row higher than the drawer label: the two pills
    // are too wide to share the y 548 row (fish pill ends ~941, drawer pill
    // starts ~894). y 500 clears the drawer label, the dialog, and cat spot 0.
    // x 800 (not 875): centred on the fish the pill ran into the cat pill at
    // spot 0 (cat pill starts ~916, fish pill ended ~943) and clipped its "K".
    if (!state.fishTaken) labelTag(800, 500, 'SISA IKAN', 'ambil untuk kucing', hot === 'fish');
    labelTag(1140, 500, 'TERMOS KOPI', 'kopi tubruk Bapak', hot === 'thermos');
    if (state.notaFound) labelTag(990, 548, 'NOTA: PESANAN SASTRO', 'nasi goreng spesial', hot === 'drawer');
    else labelTag(990, 548, 'LACI GEROBAK', 'macet — buka pakai obeng', hot === 'drawer');
    const cust = state.customer;
    // Customer pill rides above the ghost's head (draw_top − 48); ending
    // shifts left to x 560 so it never collides with the PETROMAKS label.
    if (cust) {
      const g = ghostRect(state);
      const lx = state.shot === 'ending' ? 560 : (g ? g.cx : 400);
      const ly = g ? g.drawTop - 48 : 312;
      labelTag(lx, ly, cust.name.toUpperCase(), cust.order, hot === 'customer');
    }
    // Dish-ready pill + cooking bar sit on the cart body left of the drawer —
    // near the wok, clear of the cat spots and the dialog.
    if (state.dishReady) {
      pill(805, 440, 190, 30, 'rgba(20,40,20,0.92)', '#7ac74f');
      text(`✓ ${state.dishReady.toUpperCase()} SIAP`, 900, 460, 13, '#c9f2a8', 'center');
    }
    if (state.cooking) {
      const c = state.cooking;
      const frac = 1 - c.left / c.total;
      ctx.fillStyle = 'rgba(8,10,24,0.85)';
      rr(805, 440, 240, 30, 8); ctx.fill();
      ctx.fillStyle = '#ff8c2e';
      rr(813, 448, 224 * frac, 14, 6); ctx.fill();
      text(`MEMASAK ${c.dish.toUpperCase()}…`, 925, 462, 12, '#ffe9c4', 'center');
    }
  }

  function drawDialog(state) {
    if (!state.dialog) return;
    const d = state.dialog;
    // R3: narrowed, shifted left — clear of cat spot 0 (930,555) AND of the
    // fish (837,600): right edge 820, fish label starts ~825.
    ctx.fillStyle = 'rgba(8,10,24,0.92)';
    rr(100, 556, 720, 84, 10); ctx.fill();
    ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2; ctx.stroke();
    // Portrait chip: 'bapak' uses the father portrait; 'kamu' stays procedural.
    const chip = d.portrait === 'bapak' ? asset('fatherChip') : null;
    if (chip) {
      ctx.save();
      rr(116, 570, 56, 56, 8); ctx.clip();
      ctx.drawImage(chip, 116, 570, 56, 56);
      ctx.restore();
      ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 1.5;
      rr(116, 570, 56, 56, 8); ctx.stroke();
    } else {
      ctx.fillStyle = d.portrait === 'kucing' ? '#0d0d12' : d.portrait === 'kamu' ? '#3d5a80' : '#dfe6f2';
      rr(116, 570, 56, 56, 8); ctx.fill();
      if (d.portrait === 'kucing') {
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath(); ctx.ellipse(136, 594, 4, 2.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(152, 594, 4, 2.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0d0d12';
        ctx.beginPath(); ctx.moveTo(128, 580); ctx.lineTo(132, 568); ctx.lineTo(138, 578); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(150, 578); ctx.lineTo(156, 568); ctx.lineTo(160, 580); ctx.closePath(); ctx.fill();
      } else if (d.portrait === 'kamu') {
        ctx.fillStyle = '#c98d5f';
        ctx.beginPath(); ctx.arc(144, 598, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2a4a6a';
        ctx.beginPath(); ctx.arc(144, 590, 16, Math.PI, 0); ctx.fill();
      } else if (d.portrait === 'bapak') {
        // Fallback if father_chip.png fails: older face, grey hair, moustache.
        ctx.fillStyle = '#c98d5f';
        ctx.beginPath(); ctx.arc(144, 598, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#cfcfcf';
        ctx.beginPath(); ctx.arc(144, 588, 15, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#8a8a8a';
        ctx.fillRect(134, 600, 20, 4);
      } else {
        ctx.fillStyle = '#e8edf7';
        ctx.beginPath(); ctx.arc(144, 598, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1a1a26';
        ctx.beginPath(); ctx.ellipse(138, 596, 3, 4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(150, 596, 3, 4, 0, 0, Math.PI * 2); ctx.fill();
        if (d.portrait === 'mbak') {
          ctx.fillStyle = '#7a2d3d';
          ctx.beginPath(); ctx.moveTo(124, 586); ctx.quadraticCurveTo(144, 568, 164, 586); ctx.closePath(); ctx.fill();
        } else if (d.portrait === 'sastro') {
          ctx.fillStyle = '#2a2a32';
          ctx.beginPath(); ctx.arc(144, 588, 15, Math.PI, 0); ctx.fill();
        } else if (d.portrait === 'kafan') {
          ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(130, 596); ctx.lineTo(158, 596); ctx.stroke();
        }
      }
    }
    text(d.speaker, 188, 584, 15, '#ffd9a0', 'left', true);
    // Wrap the line to two rows.
    ctx.font = font(16, false);
    const words = d.text.split(' ');
    let line = '';
    let y = 606;
    for (const w of words) {
      if (ctx.measureText(line + w).width > 600 && line) {
        text(line.trim(), 188, y, 16, '#f2ead0');
        line = '';
        y += 20;
      }
      line += w + ' ';
    }
    if (line.trim()) text(line.trim(), 188, y, 16, '#f2ead0');
    // Top-right, so it can never collide with a wrapped second line.
    text('KLIK UNTUK LANJUT ▸', 804, 580, 11, '#c9b48a', 'right');
  }

  function drawInventory(state) {
    ctx.fillStyle = 'rgba(8,10,24,0.94)';
    ctx.fillRect(0, 648, VIEW_W, 72);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(0, 648, VIEW_W, 2);
    text('INVENTARIS', 18, 676, 13, '#c9b48a');
    const slots = [
      { id: 'korek', x: 130 },
      { id: 'obeng', x: 330 },
    ];
    for (const slot of slots) {
      const item = slot.id === 'korek'
        ? { name: 'KOREK API', sub: 'nyalakan petromaks' }
        : { name: 'OBENG', sub: 'kencangkan · buka laci' };
      const sel = state.selected === slot.id;
      ctx.save();
      if (sel) { ctx.shadowColor = '#ffb347'; ctx.shadowBlur = 12; }
      rr(slot.x, 658, 180, 52, 8);
      ctx.fillStyle = sel ? 'rgba(80,50,10,0.95)' : 'rgba(32,36,52,0.95)';
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = sel ? '#ffb347' : 'rgba(255,179,71,0.4)';
      ctx.lineWidth = sel ? 2.5 : 1.5;
      ctx.stroke();
      // Icons drawn, not images.
      if (slot.id === 'korek') {
        ctx.fillStyle = '#c94f3d';
        rr(slot.x + 14, 676, 10, 26, 3); ctx.fill();
        ctx.fillStyle = '#ffb347';
        ctx.beginPath(); ctx.ellipse(slot.x + 19, 668, 6, 9, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.strokeStyle = '#c9c9c9'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(slot.x + 16, 700); ctx.lineTo(slot.x + 26, 668); ctx.stroke();
        ctx.fillStyle = '#a33327';
        ctx.fillRect(slot.x + 10, 694, 14, 12);
      }
      text(item.name, slot.x + 40, 680, 15, sel ? '#ffd9a0' : '#f2ead0');
      text(item.sub, slot.x + 40, 700, 11, '#c9b48a');
      if (sel) text('DIPILIH', slot.x + 168, 680, 11, '#ffb347', 'right');
    }
    text('Tidak semua pelanggan datang untuk makan. Ada yang datang untuk berpamitan.', 560, 680, 14, '#9fb0d8', 'left', true);
    text('Klik item lalu klik hotspot · Klik kanan = periksa', 560, 702, 11, '#6a7694');
    if (state.feedback && state.time < state.feedback.until) {
      ctx.font = font(15, false);
      const w = ctx.measureText(state.feedback.text).width + 30;
      pill(20, 56, w, 30, 'rgba(20,40,20,0.92)', '#7ac74f');
      text(state.feedback.text, 35, 76, 15, '#c9f2a8', 'left');
    }
  }

  function drawChoice(state) {
    if (!state.choice) return;
    ctx.fillStyle = 'rgba(4,6,16,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = 'rgba(8,10,24,0.97)';
    rr(340, 220, 600, 260, 12); ctx.fill();
    ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2; ctx.stroke();
    text(`${clockText(state)} — PILIHAN TERAKHIR`, 640, 262, 18, '#ffd9a0', 'center', true);
    text('Pak Sastro menunggumu di ujung jalan. Bapakmu sudah menunggumu di rumah.', 640, 296, 15, '#f2ead0', 'center');
    text('Apa yang kamu lakukan sebelum tengah malam?', 640, 320, 14, '#c9b48a', 'center');
    // Buttons are drawn; main.js hit-tests the same rectangles.
    pill(390, 350, 500, 48, 'rgba(255,140,46,0.2)', '#ffb347');
    text('LAYANI PESANAN TERAKHIR — selesaikan pesanan Bapak', 640, 380, 15, '#ffe9c4', 'center');
    pill(390, 410, 500, 48, 'rgba(120,140,200,0.14)', '#9fb0d8');
    text('TUTUP WARUNG — matikan petromaks, pulang', 640, 440, 15, '#eef1f5', 'center');
  }

  function drawEnding(state) {
    if (state.ending === 'true') {
      const father = asset('father');
      if (father) {
        // TRUE ending: father full-bleed, dawn tint over everything, warm
        // gradient breaking from the left sky — no roof band.
        ctx.drawImage(father, 0, 0, VIEW_W, VIEW_H);
        const tint = ctx.createLinearGradient(0, 0, VIEW_W, 0);
        tint.addColorStop(0, 'rgba(255,170,90,0.45)');
        tint.addColorStop(0.55, 'rgba(255,150,70,0.18)');
        tint.addColorStop(1, 'rgba(255,140,60,0.08)');
        ctx.fillStyle = tint;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        const sky = ctx.createLinearGradient(0, 0, 560, 320);
        sky.addColorStop(0, 'rgba(255,190,110,0.45)');
        sky.addColorStop(1, 'rgba(255,190,110,0)');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, VIEW_W, 320);
        // Dawn horizon band (y ~280–380): a warm glow breaking over the
        // horizon so the sunrise reads clearly over the photo's black
        // background. Side-weighted — strong at the frame edges, faint
        // across the centre so it never washes out Bapak's face.
        const band = ctx.createLinearGradient(0, 280, 0, 380);
        band.addColorStop(0, 'rgba(255,150,60,0)');
        band.addColorStop(0.5, 'rgba(255,150,60,0.55)');
        band.addColorStop(1, 'rgba(255,120,50,0)');
        ctx.fillStyle = band;
        ctx.fillRect(0, 280, 380, 100);
        ctx.fillRect(900, 280, 380, 100);
        const bandMid = ctx.createLinearGradient(0, 280, 0, 380);
        bandMid.addColorStop(0, 'rgba(255,150,60,0)');
        bandMid.addColorStop(0.5, 'rgba(255,150,60,0.14)');
        bandMid.addColorStop(1, 'rgba(255,120,50,0)');
        ctx.fillStyle = bandMid;
        ctx.fillRect(380, 280, 520, 100);
        // Scrims keep the ending text readable over the photo.
        const top = ctx.createLinearGradient(0, 0, 0, 280);
        top.addColorStop(0, 'rgba(5,7,18,0.62)');
        top.addColorStop(1, 'rgba(5,7,18,0)');
        ctx.fillStyle = top;
        ctx.fillRect(0, 0, VIEW_W, 280);
        const scrim = ctx.createLinearGradient(0, 380, 0, VIEW_H);
        scrim.addColorStop(0, 'rgba(5,7,18,0)');
        scrim.addColorStop(1, 'rgba(5,7,18,0.78)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 380, VIEW_W, 340);
      } else {
        // Fallback: the flat dark ending, warmed for the dawn.
        ctx.fillStyle = '#070b1d';
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        const dg = ctx.createLinearGradient(0, 0, 0, 320);
        dg.addColorStop(0, 'rgba(255,140,60,0)');
        dg.addColorStop(1, 'rgba(255,140,60,0.45)');
        ctx.fillStyle = dg;
        ctx.fillRect(0, 0, VIEW_W, 320);
      }
    } else {
      // Normal / bad endings stay flat, as before.
      ctx.fillStyle = '#070b1d';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      if (state.ending === 'bad') {
        // The bad-ending text promises glowing cat eyes in the dark — draw them.
        ctx.save();
        ctx.fillStyle = '#ffd94d';
        ctx.shadowColor = '#ffd94d';
        ctx.shadowBlur = 18;
        ctx.beginPath(); ctx.ellipse(605, 540, 17, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(675, 540, 17, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    const titles = {
      true: 'ENDING — PESANAN TERAKHIR SELESAI',
      normal: 'ENDING — WARUNG TUTUP',
      bad: 'ENDING — PETROMAKS PADAM',
    };
    const colors = { true: '#ffb347', normal: '#9fd8ff', bad: '#e5534b' };
    text('WARUNG TENGAH MALAM', 640, 150, 22, '#c9b48a', 'center', true);
    text(titles[state.ending] || '', 640, 210, 30, colors[state.ending] || '#fff', 'center', true);
    ctx.font = font(17, false);
    const words = state.endingText.split(' ');
    let line = '';
    let y = 270;
    for (const w of words) {
      if (ctx.measureText(line + w).width > 760 && line) {
        text(line.trim(), 640, y, 17, '#f2ead0', 'center');
        line = '';
        y += 28;
      }
      line += w + ' ';
    }
    if (line.trim()) text(line.trim(), 640, y, 17, '#f2ead0', 'center');
    text(`Pelanggan dilayani: ${state.served}/3  ·  Jam: ${clockText(state)}`, 640, y + 60, 15, '#9fb0d8', 'center');
    text('Klik untuk bermain lagi', 640, y + 110, 15, '#ffb347', 'center');
  }

  // ---- image-based scene (R3) --------------------------------------------------
  // Dynamic petromaks glow over the photo: halo at the lantern + its orange
  // reflection in the wet road. lampGlow() is 0 when the lamp is dead, so the
  // glow (and the puddle reflection) vanish with it.
  function drawLampGlow(state) {
    const glow = lampGlow(state);
    if (glow <= 0) return;
    const lampX = 768; const lampY = 262;
    const lg = ctx.createRadialGradient(lampX, lampY, 6, lampX, lampY, 210);
    lg.addColorStop(0, `rgba(255,170,60,${0.5 * glow})`);
    lg.addColorStop(0.4, `rgba(255,140,40,${0.2 * glow})`);
    lg.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(lampX - 220, lampY - 220, 440, 440);
    const pg = ctx.createRadialGradient(860, 625, 10, 860, 625, 220);
    pg.addColorStop(0, `rgba(255,150,50,${0.28 * glow})`);
    pg.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = pg;
    ctx.fillRect(620, 480, 480, 240);
    // Moths circling the lamp.
    ctx.fillStyle = 'rgba(255,230,170,0.8)';
    for (let i = 0; i < 4; i += 1) {
      const a = state.time * 1.4 + (i * Math.PI) / 2;
      ctx.beginPath(); ctx.arc(lampX + Math.cos(a) * 42, lampY - 4 + Math.sin(a * 1.3) * 26, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Sprites + small state overlays that sit on the photo: fish, thermos, the
  // old nota in the drawer, wok steam while cooking. Each has a procedural
  // fallback when its image failed to load.
  function drawImageOverlays(state) {
    const fish = asset('fish');
    if (!state.fishTaken) {
      if (fish) ctx.drawImage(fish, HOTSPOTS.fish.x, HOTSPOTS.fish.y, HOTSPOTS.fish.w, HOTSPOTS.fish.h);
      else {
        ctx.fillStyle = '#c9c9c9';
        ctx.beginPath(); ctx.ellipse(865, 618, 20, 8, -0.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(883, 616); ctx.lineTo(895, 610); ctx.lineTo(895, 624); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#222';
        ctx.beginPath(); ctx.arc(855, 616, 2, 0, Math.PI * 2); ctx.fill();
      }
    }
    const thermos = asset('thermos');
    if (thermos) ctx.drawImage(thermos, HOTSPOTS.thermos.x, HOTSPOTS.thermos.y, HOTSPOTS.thermos.w, HOTSPOTS.thermos.h);
    else {
      ctx.fillStyle = '#c94f3d';
      rr(1124, 520, 32, 45, 8); ctx.fill();
      ctx.fillStyle = '#e8e0c8';
      rr(1128, 513, 24, 10, 4); ctx.fill();
    }
    if (state.notaFound) {
      ctx.fillStyle = '#f2ead0';
      ctx.save(); ctx.translate(990, 452); ctx.rotate(-0.08);
      ctx.fillRect(-26, -14, 52, 28);
      ctx.fillStyle = '#5a4a2a';
      ctx.fillRect(-20, -8, 40, 2); ctx.fillRect(-20, -2, 40, 2); ctx.fillRect(-20, 4, 28, 2);
      ctx.restore();
    }
    if (state.cooking) {
      ctx.fillStyle = 'rgba(255,255,255,0.30)';
      for (let i = 0; i < 5; i += 1) {
        const sy = 352 - ((state.time * 40 + i * 22) % 60);
        ctx.beginPath(); ctx.ellipse(1012 + i * 12 + Math.sin(state.time * 2 + i) * 6, sy, 8, 14, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  // Lamp dead: darkness takes the scene, and the lamp itself goes black.
  function drawDeadMask(state) {
    ctx.fillStyle = 'rgba(2,4,12,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.beginPath(); ctx.ellipse(768, 262, 78, 105, 0, 0, Math.PI * 2); ctx.fill();
  }

  function draw(state, screen) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#070b1d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_ENDING) { drawEnding(state); return; }
    const bg = asset('bg');
    if (bg) {
      // Main path: the photo, then light, sprites, ghost, cat, weather.
      ctx.drawImage(bg, 0, 0, VIEW_W, VIEW_H);
      drawLampGlow(state);
      // Dawn breaking (only ever true in the staged ending shot): a warm
      // wash from the left sky, not a roof band.
      if (state.dawn) {
        const dg = ctx.createLinearGradient(0, 0, 640, 0);
        dg.addColorStop(0, 'rgba(255,170,90,0.30)');
        dg.addColorStop(1, 'rgba(255,170,90,0)');
        ctx.fillStyle = dg;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      }
      if (state.customer) drawGhost(state, state.customer);
      drawImageOverlays(state);
      drawCat(state);
      drawForeground(state);
      if (state.lamp === 'dead') drawDeadMask(state);
      drawWeather(state, true);
    } else {
      // Fallback: the old procedural scene, unchanged. The vendor is only
      // painted here — never stacked on top of the photo.
      drawSky(state);
      drawRoad(state);
      if (state.customer) drawGhost(state, state.customer);
      drawCart(state);
      drawVendor(state);
      drawCat(state);
      drawForeground(state);
      drawWeather(state, false);
    }
    drawTopBar(state);
    drawLabels(state);
    drawDialog(state);
    drawInventory(state);
    drawChoice(state);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
