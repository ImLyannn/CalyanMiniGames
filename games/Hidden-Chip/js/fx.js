globalThis.HC = globalThis.HC || {};
// Efek rasa-game: suara sintetis (WebAudio, tanpa file aset), getar, dan denyut tekanan di tepi layar.
// Tidak menyentuh state game. Semua fungsi aman dipanggil di lingkungan tanpa browser (tes Node).
(function (HC) {
  const g = globalThis;
  const FX = { muted: false, ctx: null, vig: null };
  try { FX.muted = g.localStorage && g.localStorage.getItem('hc.muted') === '1'; } catch (e) { /* penyimpanan tidak tersedia: abaikan */ }

  const reduced = () => !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);

  // ---------- Suara ----------
  // AudioContext hanya boleh dibuat setelah sentuhan/klik pertama, jadi dipanggil dari pointerdown.
  function unlock() {
    if (FX.ctx || !(g.AudioContext || g.webkitAudioContext)) { if (FX.ctx && FX.ctx.state === 'suspended') FX.ctx.resume(); return; }
    try { FX.ctx = new (g.AudioContext || g.webkitAudioContext)(); } catch (e) { FX.ctx = null; }
  }
  const live = () => FX.ctx && !FX.muted;

  // Satu nada: frekuensi (bisa meluncur ke freq2), durasi detik, bentuk gelombang, volume, jeda mulai.
  function tone(freq, dur, type, vol, freq2, delay) {
    if (!live()) return;
    const c = FX.ctx, t0 = c.currentTime + (delay || 0), o = c.createOscillator(), v = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (freq2) o.frequency.exponentialRampToValueAtTime(freq2, t0 + dur);
    v.gain.setValueAtTime(0.0001, t0);
    v.gain.exponentialRampToValueAtTime(vol || 0.1, t0 + 0.008);
    v.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(v); v.connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }
  // Ledakan derau pendek yang disaring: bunyi "klak" benda keras.
  function click(freq, dur, vol, delay) {
    if (!live()) return;
    const c = FX.ctx, t0 = c.currentTime + (delay || 0), n = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), v = c.createGain();
    s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
    v.gain.setValueAtTime(vol || 0.25, t0);
    s.connect(f); f.connect(v); v.connect(c.destination);
    s.start(t0);
  }

  const vibe = (p) => { if (!FX.muted && g.navigator && g.navigator.vibrate) { try { g.navigator.vibrate(p); } catch (e) { /* abaikan */ } } };

  // Chip mendarat di petak (up = tambah) atau diangkat (kurang).
  FX.drop = (up) => { if (up) { click(3200, 0.04, 0.28); tone(1500, 0.05, 'triangle', 0.05, 900, 0.005); vibe(8); } else { click(2200, 0.03, 0.14); tone(700, 0.05, 'triangle', 0.04, 500); vibe(4); } };
  // Satu denyut jantung (lub-dub).
  FX.beat = (power) => { const p = power == null ? 1 : power; tone(70, 0.16, 'sine', 0.35 * p, 42); tone(62, 0.18, 'sine', 0.28 * p, 38, 0.17); vibe([14, 60, 10]); };
  // Keputusan dikunci: segel menutup.
  FX.seal = () => { tone(110, 0.28, 'sine', 0.4, 45); click(1400, 0.05, 0.3, 0.02); click(2600, 0.03, 0.2, 0.09); vibe([30, 40, 18]); };
  // Angka di reveal naik satu tingkat (i = urutan, makin tinggi makin tegang).
  FX.tick = (i) => { tone(320 + (i || 0) * 38, 0.05, 'square', 0.04); };
  // Hasil: bertahan/menang naik, kalah turun.
  FX.win = () => { tone(523, 0.14, 'triangle', 0.12); tone(784, 0.26, 'triangle', 0.12, null, 0.1); vibe(24); };
  FX.lose = () => { tone(220, 0.34, 'sawtooth', 0.07, 130); vibe([40, 50, 40]); };
  FX.thud = () => { tone(90, 0.22, 'sine', 0.3, 50); click(900, 0.06, 0.2); vibe(18); };
  FX.pop = () => { tone(660, 0.07, 'triangle', 0.06, 880); };

  // ---------- Pengaturan ----------
  FX.unlock = unlock;
  FX.isMuted = () => !!FX.muted;
  FX.toggle = () => {
    FX.muted = !FX.muted;
    try { if (g.localStorage) g.localStorage.setItem('hc.muted', FX.muted ? '1' : '0'); } catch (e) { /* abaikan */ }
    if (!FX.muted) { unlock(); FX.pop(); }
    return FX.muted;
  };
  FX.reduced = reduced;

  // ---------- Denyut tekanan di tepi layar ----------
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return 'rgb(' + A.map((x, i) => Math.round(x + (B[i] - x) * t)).join(',') + ')'; };
  const heat = (t) => (t < 0.5 ? mix('#4d7fc4', '#e3a23a', t / 0.5) : mix('#e3a23a', '#e2523f', (t - 0.5) / 0.5));

  FX.bind = (el) => { FX.vig = el && el.style && el.style.setProperty ? el : null; if (FX.vig) FX.tension(0); };
  // t: 0 (tenang) sampai 1 (semua dipertaruhkan). Mengatur warna, kekuatan, dan kecepatan denyut.
  FX.level = 0;
  FX.tension = (t) => {
    const x = clamp(Number(t) || 0, 0, 1); FX.level = x;
    if (!FX.vig) return;
    const s = FX.vig.style;
    s.setProperty('--heat', heat(x));
    s.setProperty('--lo', (0.1 + 0.12 * x).toFixed(3));
    s.setProperty('--hi', (0.16 + 0.64 * x).toFixed(3));
    s.setProperty('--beat', (1.9 - 1.15 * x).toFixed(2) + 's');
  };

  HC.FX = FX;
})(globalThis.HC);
