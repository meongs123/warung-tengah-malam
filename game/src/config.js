// Warung Tengah Malam — shared constants: canvas size, clock, lamp, hotspots.
// One screen, 1280x720 logical, scaled to the window by the renderer.
export const VIEW_W = 1280;
export const VIEW_H = 720;

// Game clock: one game minute every 6 real seconds while playing — slow enough
// to finish the chain, fast enough that a neglected lamp dies before midnight.
export const CLOCK_START_MIN = 23 * 60 + 42; // 23:42
export const CLOCK_FINAL_MIN = 23 * 60 + 59; // 23:59 — the last customer speaks
export const CLOCK_END_MIN = 24 * 60; // 00:00 — survive the night
export const SECONDS_PER_MINUTE = 6;

// Petromaks fuel: drains while the lamp burns; korek on a fixed lamp refills it.
export const FUEL_START = 58;
export const FUEL_FULL = 100;
export const FUEL_DRAIN_LIT = 1.0; // percent per second, lamp lit
export const FUEL_DRAIN_DIM = 0.6; // percent per second, lamp dying — a neglected lamp dies before 00.00
export const FUEL_FLICKER_BELOW = 40;
export const FUEL_WARN_BELOW = 25;

// Hotspot rectangles in logical 1280x720 space. Labels are drawn on the scene.
// R3: remapped to the image-based bg (bg_warung.png 1376x768, ~0.93 scale).
// Ghost home spots — perspective-correct scale per SCALE-MEASUREMENT.md §4
// (S_REF = 229 px/m at y=600, horizon y=340). draw rects are the single source
// of truth: state.ghost, the customer hotspot, labels, slip, shadow, halo and
// reflection all derive from these. HOTSPOTS.customer below is only the
// fallback rect for when no ghost is placed; hotspotAt prefers state.ghost.
// bodyH = visible body height (head to feet) inside the draw rect.
export const GHOST_SPOTS = {
  mbak: { cx: 170, groundY: 505, drawX: 47, drawTop: 227, drawW: 245, drawH: 294, bodyH: 224, shadowRx: 60 },
  kafan: { cx: 430, groundY: 540, drawX: 295, drawTop: 232, drawW: 270, drawH: 324, bodyH: 291, shadowRx: 65 },
  sastro: { cx: 670, groundY: 545, drawX: 531, drawTop: 230, drawW: 277, drawH: 333, bodyH: 298, shadowRx: 80 },
};
// Dialogue staging variant (staging-only): Mbak steps closer to the cart.
// The live game always uses the home spot above.
export const GHOST_SPOT_DIALOGUE = { cx: 560, groundY: 530, drawX: 419, drawTop: 210, drawW: 282, drawH: 339, bodyH: 258, shadowRx: 65 };

// Order-slip centres per staged shot (SCALE-MEASUREMENT.md §4.1).
export const SLIP_CENTERS = {
  cover: { x: 300, y: 350 },
  puzzle: { x: 545, y: 357 },
  dialogue: { x: 445, y: 335 },
  ending: { x: 490, y: 350 },
};

// JALAN GELAP label per staged shot (SCALE-MEASUREMENT.md §4.1).
export const ROAD_LABELS = {
  cover: { x: 600, y: 360 },
  puzzle: { x: 180, y: 400 },
  dialogue: { x: 300, y: 360 },
  ending: { x: 300, y: 360 },
};

export const HOTSPOTS = {
  lamp: { x: 726, y: 197, w: 84, h: 131, label: 'PETROMAKS', hint: 'Lihat / Perbaiki' },
  cart: { x: 744, y: 122, w: 475, h: 497, label: 'GEROBAK NASI GORENG', hint: 'Masak / Laci' },
  wajan: { x: 986, y: 366, w: 102, h: 61, label: 'WAJAN', hint: 'Masak pesanan' },
  cat: { x: 930, y: 555, w: 95, h: 90, label: 'KUCING HITAM', hint: 'Periksa / Beri ikan' },
  road: { x: 40, y: 380, w: 460, h: 200, label: 'JALAN GELAP', hint: 'Periksa / Panggil' },
  fish: { x: 837, y: 600, w: 56, h: 37, label: 'SISA IKAN', hint: 'Ambil' },
  thermos: { x: 1120, y: 520, w: 40, h: 45, label: 'TERMOS KOPI', hint: 'Seduh kopi' },
  drawer: { x: 935, y: 430, w: 110, h: 105, label: 'LACI GEROBAK', hint: 'Buka pakai obeng' },
  customer: { x: 300, y: 360, w: 200, h: 240, label: 'PELANGGAN', hint: 'Layani / Bicara' }, // fallback only — hotspotAt uses state.ghost (GHOST_SPOTS) when a customer is active
};

// Cat perches: the cat moves every time the lamp flickers.
// R3: spot 0 under the cart (by the wheel), 1 on the small stool, 2 at the
// roadside by the bamboo fence, 3 on the cart counter. The small table at
// (1080,540,135,135) is visual only, not a hotspot.
export const CAT_SPOTS = [
  { x: 930, y: 555, w: 95, h: 90, note: 'di bawah gerobak' },
  { x: 1090, y: 535, w: 110, h: 75, note: 'di atas bangku kecil' },
  { x: 150, y: 555, w: 120, h: 70, note: 'di tepi jalan, dekat pagar bambu' },
  { x: 960, y: 350, w: 110, h: 80, note: 'di atas meja gerobak' },
];

export const ITEMS = [
  { id: 'korek', name: 'KOREK API', desc: 'Menyalakan petromaks dan kompor.' },
  { id: 'obeng', name: 'OBENG', desc: 'Mengencangkan baut dan membuka laci.' },
];

export const FONT = 'Georgia, "Times New Roman", serif';
export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", sans-serif';
