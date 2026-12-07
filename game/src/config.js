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
export const HOTSPOTS = {
  lamp: { x: 726, y: 197, w: 84, h: 131, label: 'PETROMAKS', hint: 'Lihat / Perbaiki' },
  cart: { x: 744, y: 122, w: 475, h: 497, label: 'GEROBAK NASI GORENG', hint: 'Masak / Laci' },
  wajan: { x: 986, y: 366, w: 102, h: 61, label: 'WAJAN', hint: 'Masak pesanan' },
  cat: { x: 930, y: 555, w: 95, h: 90, label: 'KUCING HITAM', hint: 'Periksa / Beri ikan' },
  road: { x: 40, y: 380, w: 460, h: 200, label: 'JALAN GELAP', hint: 'Periksa / Panggil' },
  fish: { x: 837, y: 600, w: 56, h: 37, label: 'SISA IKAN', hint: 'Ambil' },
  thermos: { x: 1120, y: 520, w: 40, h: 45, label: 'TERMOS KOPI', hint: 'Seduh kopi' },
  drawer: { x: 935, y: 430, w: 110, h: 105, label: 'LACI GEROBAK', hint: 'Buka pakai obeng' },
  customer: { x: 300, y: 360, w: 200, h: 240, label: 'PELANGGAN', hint: 'Layani / Bicara' },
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
