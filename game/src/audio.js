// Warung Tengah Malam — procedural WebAudio only: crickets, rain, lamp hiss,
// wok sizzle and the customer bell. No audio files, no network.
export function createAudio() {
  let ctx = null;
  let master = null;
  let rainGain = null;
  let started = false;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return ctx;
  }

  function noiseBuffer(seconds) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function startRain() {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(2);
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    rainGain = ctx.createGain();
    rainGain.gain.value = 0.05;
    src.connect(filter).connect(rainGain).connect(master);
    src.start();
  }

  function cricketChirp(at) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 4200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    for (let i = 0; i < 3; i += 1) {
      g.gain.linearRampToValueAtTime(0.035, at + i * 0.07);
      g.gain.linearRampToValueAtTime(0, at + i * 0.07 + 0.05);
    }
    osc.connect(g).connect(master);
    osc.start(at);
    osc.stop(at + 0.25);
  }

  function scheduleCrickets() {
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 4; i += 1) cricketChirp(now + 0.4 + i * 0.9 + Math.random() * 0.4);
    setTimeout(scheduleCrickets, 4200);
  }

  return {
    // Call on the first user gesture; browsers require a gesture to start audio.
    unlock() {
      if (started) return;
      if (!ensure()) return;
      started = true;
      if (ctx.state === 'suspended') ctx.resume();
      startRain();
      scheduleCrickets();
    },
    bell() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      [880, 1318].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.12, t + i * 0.12);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.12 + 1.2);
        osc.connect(g).connect(master);
        osc.start(t + i * 0.12);
        osc.stop(t + i * 0.12 + 1.3);
      });
    },
    sizzle(seconds) {
      if (!ensure()) return;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(seconds);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 3200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
      src.connect(filter).connect(g).connect(master);
      src.start();
      src.stop(ctx.currentTime + seconds);
    },
    meow() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620, t);
      osc.frequency.linearRampToValueAtTime(880, t + 0.18);
      osc.frequency.linearRampToValueAtTime(520, t + 0.4);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g).connect(master);
      osc.start(t);
      osc.stop(t + 0.5);
    },
    lampLit() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 90;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.05, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
      osc.connect(g).connect(master);
      osc.start(t);
      osc.stop(t + 0.9);
    },
  };
}
