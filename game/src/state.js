// Warung Tengah Malam — game state and rules: the lamp timer, the three chained
// puzzles (petromaks -> kucing/nota -> pesanan terakhir), the three ghost customers,
// and the three endings. No drawing here; render.js paints this state.
import {
  CAT_SPOTS, CLOCK_END_MIN, CLOCK_FINAL_MIN, CLOCK_START_MIN,
  FUEL_DRAIN_DIM, FUEL_DRAIN_LIT, FUEL_FLICKER_BELOW, FUEL_FULL, FUEL_START,
  GHOST_SPOTS, HOTSPOTS, SECONDS_PER_MINUTE,
} from './config.js';

export const CUSTOMERS = [
  {
    id: 'mbak', name: 'Mbak Berpayung', order: 'Nasi goreng tanpa kecap',
    line: 'Mas, jangan terlalu lama ya. Saya sudah ditunggu.',
    hint: 'Dia tidak meninggalkan jejak air, padahal hujan deras.',
    cook: 'wajan', dish: 'Nasi Goreng Tanpa Kecap', cookTime: 2.5,
  },
  {
    id: 'kafan', name: 'Pak Kafan', order: 'Kopi hitam pahit',
    line: 'Dulu bapakmu selalu kasih saya kopi gratis.',
    hint: 'Wajahnya tertutup kain kafan. Dia tahu masa lalu keluargamu.',
    cook: 'thermos', dish: 'Kopi Hitam Pahit', cookTime: 2.0,
  },
  {
    id: 'sastro', name: 'Pak Sastro', order: 'Nasi goreng spesial',
    line: 'Adek… kamu sudah besar sekarang. Bapakmu pasti bangga.',
    hint: 'Dia memanggilmu dengan nama kecil yang hanya diketahui bapakmu.',
    cook: 'wajan', dish: 'Nasi Goreng Spesial', cookTime: 3.0,
  },
];

export function createState() {
  return {
    time: 0, // real seconds since start
    clockMin: CLOCK_START_MIN,
    clockAcc: 0,
    fuel: FUEL_START,
    fuelWarned: false,
    lamp: 'dim', // dim | fixed | lit | dead
    pumpFixed: false,
    flicker: 0, // 0..1 lamp flicker phase
    catSpot: 0,
    catStage: 0, // inspection stage 0..3
    catMoved: false,
    hasFish: false,
    fishTaken: false,
    notaFound: false,
    notaRead: false,
    specialReady: false,
    served: 0,
    customerIndex: -1, // -1 none, 0..2 active customer
    customer: null,
    pendingArrival: null, // index of the next customer, summoned on the next click
    dishReady: null, // dish name waiting to be served
    cooking: null, // { dish, left, total }
    dialog: null, // { speaker, text, portrait }
    dialogQueue: [],
    selected: null, // 'korek' | 'obeng' | null
    inspectMode: false,
    hover: null, // hotspot id under cursor
    feedback: null, // { text, until }
    choice: null, // 'final' when the last customer asks
    ending: null, // 'true' | 'normal' | 'bad'
    endingText: '',
    dawn: false,
    rainSeed: 7,
    bell: false,
    highlight: null, // hotspot id the staged shot highlights (cover/puzzle/ending)
    shot: null, // staged shot name ('cover'|'puzzle'|'dialogue'|'ending') or null in live play
    ghost: null, // active ghost placement { cx, groundY, drawX, drawTop, drawW, drawH, bodyH, shadowRx } — single source of truth for the ghost rect (SCALE-MEASUREMENT.md §4); null = derive from GHOST_SPOTS[customer.id]
  };
}

// The draw rect of the active ghost: the staged placement when set, else the
// customer's home spot. Null when no customer is active.
export function ghostRect(state) {
  if (state.ghost) return state.ghost;
  if (state.customer && GHOST_SPOTS[state.customer.id]) return GHOST_SPOTS[state.customer.id];
  return null;
}

export function clockText(state) {
  const m = state.clockMin % (24 * 60);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, '0')}.${String(mm).padStart(2, '0')}`;
}

export function objectiveText(state) {
  if (state.ending) return 'Malam selesai.';
  if (state.lamp === 'dim' && !state.pumpFixed) return 'Perbaiki petromaks — pompa longgar';
  if (state.lamp === 'dim' || state.lamp === 'fixed') return 'Nyalakan petromaks dengan korek';
  if (!state.notaFound) return 'Beri kucing ikan, buka laci gerobak';
  if (!state.specialReady) return 'Siapkan pesanan terakhir di nota';
  if (state.served < 3) return `Layani pelanggan — ${state.served}/3 dilayani`;
  return 'Bertahan sampai 00.00';
}

export function lampGlow(state) {
  if (state.lamp === 'dead') return 0;
  if (state.lamp === 'lit') return 0.85 + 0.15 * Math.sin(state.time * 7);
  if (state.lamp === 'fixed') return 0.45;
  return 0.3 + 0.25 * Math.abs(Math.sin(state.time * 3)); // dim: flickering
}

function say(state, speaker, text, portrait) {
  state.dialogQueue.push({ speaker, text, portrait: portrait || speaker });
  if (!state.dialog) state.dialog = state.dialogQueue.shift();
}

export function advanceDialog(state) {
  state.dialog = state.dialogQueue.length > 0 ? state.dialogQueue.shift() : null;
}

function flash(state, text) {
  state.feedback = { text, until: state.time + 2.6 };
}

export function currentCustomer(state) {
  if (state.pendingArrival != null) return null;
  return state.customerIndex >= 0 ? CUSTOMERS[state.customerIndex] : null;
}

// ---- clock + fuel tick -------------------------------------------------------
export function tick(state, dt) {
  if (state.ending) return;
  state.time += dt;
  state.clockAcc += dt;
  while (state.clockAcc >= SECONDS_PER_MINUTE) {
    state.clockAcc -= SECONDS_PER_MINUTE;
    state.clockMin += 1;
  }
  // Lamp fuel drains; a dying lamp flickers and moves the cat.
  const drain = state.lamp === 'lit' ? FUEL_DRAIN_LIT : FUEL_DRAIN_DIM;
  if (state.lamp !== 'dead') {
    state.fuel -= drain * dt;
    if (state.fuel <= FUEL_FLICKER_BELOW && Math.random() < dt * 0.5) {
      state.catSpot = (state.catSpot + 1) % CAT_SPOTS.length;
      state.catMoved = true;
    }
    if (state.fuel <= 0) {
      state.fuel = 0;
      state.lamp = 'dead';
      endGame(state, 'bad');
      return;
    }
  }
  if (state.lamp === 'lit' && state.fuel < 40 && !state.fuelWarned) {
    state.fuelWarned = true;
    flash(state, 'MINYAK MENIPIS — oles korek lagi ke petromaks');
  }
  if (state.cooking) {
    state.cooking.left -= dt;
    if (state.cooking.left <= 0) {
      state.dishReady = state.cooking.dish;
      flash(state, `${state.cooking.dish} SIAP — antar ke pelanggan`);
      state.cooking = null;
    }
  }
  if (state.clockMin >= CLOCK_FINAL_MIN && state.customerIndex === 2 && !state.choice && !state.customer) {
    arriveCustomer(state, 2);
  }
  if (state.clockMin >= CLOCK_END_MIN && !state.ending) {
    // Survived to midnight with the lamp alive: the night is won by the last choice.
    if (state.served >= 3) endGame(state, 'true');
    else endGame(state, 'normal');
  }
}

function arriveCustomer(state, index) {
  state.customerIndex = index;
  state.customer = CUSTOMERS[index];
  state.ghost = { ...GHOST_SPOTS[CUSTOMERS[index].id] }; // home spot for this ghost
  state.bell = true;
  say(state, state.customer.name, state.customer.line, state.customer.id);
  flash(state, `PELANGGAN DATANG — ${state.customer.name.toUpperCase()}`);
}

export function endGame(state, kind) {
  state.ending = kind;
  state.choice = null;
  state.cooking = null;
  if (kind === 'true') {
    state.endingText = 'Pesanan terakhir selesai. Kucing hitam itu menatapmu — bayangannya berbentuk Bapak. Ternyata penjaga warung selama ini adalah kucing Bapak. Besok, warung buka lagi… untuk yang masih hidup dan yang sudah pergi.';
  } else if (kind === 'normal') {
    state.endingText = 'Kamu mematikan petromaks. Para hantu menghilang satu per satu, membungkuk sopan. Warung tutup sebelum tengah malam — seperti pesan Bapak. Malam pertama selesai.';
  } else {
    state.endingText = 'Petromaks padam. Kegelapan mengambil alih warung. Hanya mata kucing yang masih menyala di gelap — ia menunggu penjaga berikutnya.';
  }
}

// ---- interactions ------------------------------------------------------------
function hotspotAt(state, x, y) {
  const order = ['customer', 'lamp', 'cat', 'fish', 'thermos', 'drawer', 'wajan', 'cart', 'road'];
  for (const id of order) {
    if (id === 'customer') {
      // Dynamic: the hotspot follows the active ghost's draw rect.
      if (!state.customer) continue;
      const g = ghostRect(state);
      if (!g) continue;
      if (x >= g.drawX && x <= g.drawX + g.drawW && y >= g.drawTop && y <= g.drawTop + g.drawH) return 'customer';
      continue;
    }
    const h = HOTSPOTS[id];
    if (!h) continue;
    if (id === 'fish' && (state.fishTaken || state.hasFish)) continue;
    if (id === 'cat') {
      const spot = CAT_SPOTS[state.catSpot];
      if (x >= spot.x && x <= spot.x + spot.w && y >= spot.y && y <= spot.y + spot.h) return 'cat';
      continue;
    }
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return id;
  }
  return null;
}

export function hoverAt(state, x, y) {
  state.hover = hotspotAt(state, x, y);
  return state.hover;
}

export function clickAt(state, x, y) {
  if (state.ending) return 'ending';
  // Dialog advances first.
  if (state.dialog) { advanceDialog(state); return 'dialog'; }
  if (state.choice) return 'choice';
  if (state.pendingArrival != null && !state.dialog) {
    const next = state.pendingArrival;
    state.pendingArrival = null;
    arriveCustomer(state, next);
    return 'arrive';
  }
  const id = hotspotAt(state, x, y);
  if (!id) {
    state.selected = null;
    return 'none';
  }
  // Item use takes priority over inspection.
  if (state.selected) return useItem(state, id);
  return inspect(state, id);
}

function useItem(state, id) {
  const item = state.selected;
  state.selected = null;
  if (id === 'lamp') {
    if (item === 'obeng') {
      if (state.pumpFixed) { say(state, 'Kamu', 'Baut pompa sudah kencang.', 'kamu'); return 'item'; }
      state.pumpFixed = true;
      state.lamp = 'fixed';
      flash(state, 'POMPA DIKENCANGKAN — sekarang nyalakan dengan korek');
      say(state, 'Kamu', 'Baut pompa sudah kencang. Sekarang petromaks bisa dinyalakan.', 'kamu');
      return 'item';
    }
    if (item === 'korek') {
      if (!state.pumpFixed) { say(state, 'Kamu', 'Apinya langsung mati lagi — pompanya masih longgar. Kencangkan dulu dengan obeng.', 'kamu'); return 'item'; }
      state.lamp = 'lit';
      state.fuel = FUEL_FULL;
      state.fuelWarned = false;
      flash(state, 'PETROMAKS MENYALA — CAHAYA KEMBALI');
      say(state, 'Kamu', 'Cahaya oranye membanjiri warung. Di ujung jalan, sesosok mulai mendekat…', 'kamu');
      if (state.customerIndex === -1) arriveCustomer(state, 0);
      return 'item';
    }
  }
  if (id === 'drawer' && item === 'obeng') {
    if (!state.catMoved && state.catSpot === 0) {
      say(state, 'Kucing Hitam', 'Meong. (Kucing itu tidak bergeming dari depan laci.)', 'kucing');
      return 'item';
    }
    if (state.notaFound) { say(state, 'Kamu', 'Laci sudah terbuka. Notanya sudah di tanganmu.', 'kamu'); return 'item'; }
    state.notaFound = true;
    flash(state, 'NOTA TUA DITEMUKAN');
    say(state, 'Kamu', 'Nota tua milik Bapak: "Satu porsi nasi goreng spesial — untuk Sastro. Belum sempat diantar."', 'kamu');
    say(state, 'Kucing Hitam', 'Meong. (Kucing itu menatapmu, seolah berkata: siapkan pesanannya.)', 'kucing');
    return 'item';
  }
  if (id === 'cat' && item === 'korek') {
    say(state, 'Kucing Hitam', 'Meong! (Kucing itu menjauh dari api. Jangan main api dekat kucing.)', 'kucing');
    return 'item';
  }
  say(state, 'Kamu', 'Tidak ada gunanya di sini.', 'kamu');
  return 'item';
}

function inspect(state, id) {
  const cust = currentCustomer(state);
  if (id === 'lamp') {
    if (state.lamp === 'dead') say(state, 'Kamu', 'Petromaks sudah padam. Terlambat.', 'kamu');
    else if (!state.pumpFixed) say(state, 'Kamu', 'Cahayanya berkedip-kedip. Tekanannya mulai turun — pompanya longgar. Obeng bisa mengencangkannya.', 'kamu');
    else if (state.lamp === 'fixed') say(state, 'Kamu', 'Pompa sudah kencang. Nyalakan dengan korek.', 'kamu');
    else say(state, 'Kamu', `Petromaks menyala hangat. Minyak ${Math.round(state.fuel)}%. Kalau menipis, oles korek lagi ke petromaks.`, 'kamu');
    return 'inspect';
  }
  if (id === 'cat') {
    const lines = [
      'Kucing liar. Sepertinya lapar.',
      'Kenapa dia melihat ke belakangku?',
      'Tunggu… bayangannya bukan bayangan kucing.',
    ];
    const stage = Math.min(state.catStage, 2);
    say(state, 'Kucing Hitam', lines[stage], 'kucing');
    state.catStage = Math.min(state.catStage + 1, 3);
    if (state.hasFish) {
      state.hasFish = false;
      state.catMoved = true;
      state.catSpot = 1;
      flash(state, 'KUCING PINDAH — LACI TERBUKA JALANNYA');
      say(state, 'Kucing Hitam', 'Meong… (Kucing itu melompat ke meja kecil. Laci gerobak kini tidak dijaga.)', 'kucing');
    }
    return 'inspect';
  }
  if (id === 'fish') {
    state.fishTaken = true;
    state.hasFish = true;
    flash(state, 'SISA IKAN DIDAPAT — berikan ke kucing');
    say(state, 'Kamu', 'Sisa ikan goreng semalam. Kucing itu pasti mau.', 'kamu');
    return 'inspect';
  }
  if (id === 'thermos') {
    if (cust && cust.id === 'kafan' && !state.cooking && !state.dishReady) {
      state.cooking = { dish: cust.dish, left: cust.cookTime, total: cust.cookTime };
      say(state, 'Kamu', 'Kopi tubruk diseduh — hitam, pahit, mengepul.', 'kamu');
      return 'cook';
    }
    say(state, 'Kamu', 'Termos kopi Bapak. Masih hangat, entah bagaimana.', 'kamu');
    return 'inspect';
  }
  if (id === 'wajan' || id === 'cart') {
    if (cust && !state.cooking && !state.dishReady) {
      if (cust.id === 'sastro' && !state.notaFound) {
        say(state, 'Kamu', 'Pesanan terakhir belum jelas — baca dulu nota di laci.', 'kamu');
        return 'inspect';
      }
      if (cust.id === 'sastro' && !state.specialReady) {
        state.cooking = { dish: cust.dish, left: cust.cookTime, total: cust.cookTime };
        state.specialReady = true;
        say(state, 'Kamu', 'Nasi goreng spesial — resep Bapak, satu porsi terakhir.', 'kamu');
        return 'cook';
      }
      state.cooking = { dish: cust.dish, left: cust.cookTime, total: cust.cookTime };
      say(state, 'Kamu', `Wajan berdesis. ${cust.dish} sedang dimasak…`, 'kamu');
      return 'cook';
    }
    if (state.cooking) { say(state, 'Kamu', 'Sabar — wajan masih berdesis.', 'kamu'); return 'inspect'; }
    say(state, 'Kamu', 'Gerobak tua ini sudah menemani Bapak puluhan tahun. Wajan, kompor, dan laci berisi nota-nota lama.', 'kamu');
    return 'inspect';
  }
  if (id === 'drawer') {
    if (state.notaFound) say(state, 'Kamu', 'Nota Sastro sudah kau baca. "Satu porsi nasi goreng spesial — belum sempat diantar."', 'kamu');
    else say(state, 'Kamu', 'Laci gerobak macet — dan kucing itu duduk tepat di depannya. Perlu obeng, setelah kucing pindah.', 'kamu');
    return 'inspect';
  }
  if (id === 'road') {
    if (state.customerIndex === 2 && !state.customer && state.served >= 2 && state.notaFound) {
      arriveCustomer(state, 2);
      return 'inspect';
    }
    if (state.customer) say(state, 'Kamu', 'Jalan gelap, hujan, dan sesosok yang menunggu.', 'kamu');
    else say(state, 'Kamu', 'Sepertinya ada seseorang berdiri di bawah pohon. Tapi saat petromaks redup, tak ada yang berani mendekat.', 'kamu');
    return 'inspect';
  }
  if (id === 'customer' && cust) {
    if (state.dishReady) {
      const dish = state.dishReady;
      state.dishReady = null;
      state.served += 1;
      flash(state, `+1 PELANGGAN DILAYANI — ${state.served}/3`);
      say(state, cust.name, cust.id === 'mbak' ? 'Terima kasih, Mas. Akhirnya… hangat.' : cust.id === 'kafan' ? 'Rasanya sama seperti dulu. Bapakmu memang yang terbaik.' : 'Ini dia… pesanan yang kutunggu bertahun-tahun.', cust.id);
      state.customer = null;
      if (state.served === 1) {
        state.customerIndex = 1;
        state.pendingArrival = 1; // next ghost arrives on the player's next click, not mid-queue
      } else if (state.served === 2) {
        state.customerIndex = 2;
        // The last customer waits for 23:59 or a call from the dark road.
        say(state, 'Kucing Hitam', 'Meong. (Kucing itu menatap jalan gelap. Seseorang akan datang sebelum tengah malam.)', 'kucing');
      } else if (state.served === 3) {
        state.choice = 'final';
        say(state, 'Pak Sastro', 'Besok kamu nggak perlu buka warung lagi. Bapakmu sudah menunggumu di rumah… kecuali kamu memilih lain.', 'sastro');
      }
      return 'serve';
    }
    say(state, cust.name, cust.line, cust.id);
    return 'inspect';
  }
  return 'inspect';
}

// Final choice, made at 23:59 by the last customer.
export function chooseEnding(state, kind) {
  if (!state.choice) return;
  if (kind === 'serve') {
    if (state.served >= 3) endGame(state, 'true');
    else say(state, 'Pak Sastro', 'Pesanannya belum siap, Nak. Masak dulu nasi goreng spesialnya.', 'sastro');
    return;
  }
  if (kind === 'close') endGame(state, 'normal');
}

export function selectItem(state, itemId) {
  state.selected = state.selected === itemId ? null : itemId;
}

export function catSpotRect(state) {
  return CAT_SPOTS[state.catSpot];
}
