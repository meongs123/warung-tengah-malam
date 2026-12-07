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
export const HOTSPOTS = {
  lamp: { x: 600, y: 118, w: 84, h: 118, label: 'PETROMAKS', hint: 'Lihat / Perbaiki' },
  cart: { x: 330, y: 330, w: 560, h: 210, label: 'GEROBAK NASI GORENG', hint: 'Masak / Laci' },
  wajan: { x: 520, y: 330, w: 150, h: 80, label: 'WAJAN', hint: 'Masak pesanan' },
  cat: { x: 880, y: 560, w: 130, h: 70, label: 'KUCING HITAM', hint: 'Periksa / Beri ikan' },
  road: { x: 60, y: 180, w: 220, h: 330, label: 'JALAN GELAP', hint: 'Periksa / Panggil' },
  fish: { x: 180, y: 545, w: 130, h: 60, label: 'SISA IKAN', hint: 'Ambil' },
  thermos: { x: 1010, y: 420, w: 110, h: 110, label: 'TERMOS KOPI', hint: 'Seduh kopi' },
  drawer: { x: 700, y: 430, w: 110, h: 70, label: 'LACI GEROBAK', hint: 'Buka pakai obeng' },
  customer: { x: 120, y: 300, w: 170, h: 240, label: 'PELANGGAN', hint: 'Layani / Bicara' },
};

// Cat perches: the cat moves every time the lamp flickers.
export const CAT_SPOTS = [
  { x: 870, y: 505, w: 130, h: 70, note: 'di bawah gerobak' },
  { x: 930, y: 480, w: 120, h: 64, note: 'di samping meja kecil' },
  { x: 290, y: 490, w: 120, h: 64, note: 'di atas peti kayu' },
  { x: 700, y: 345, w: 120, h: 60, note: 'di atas gerobak' },
];

export const ITEMS = [
  { id: 'korek', name: 'KOREK API', desc: 'Menyalakan petromaks dan kompor.' },
  { id: 'obeng', name: 'OBENG', desc: 'Mengencangkan baut dan membuka laci.' },
];

export const FONT = 'Georgia, "Times New Roman", serif';
export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", sans-serif';
