const $ = s => document.querySelector(s),
  rp = n => 'Rp ' + Math.round(n).toLocaleString('id-ID'),
  pick = a => a[Math.floor(Math.random() * a.length)],
  rnd = (a, b) => a + Math.random() * (b - a),
  clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  fx = n => Number.isInteger(n) ? n : n.toFixed(1);

const ITEMS = [
  { k: 'lemon', n: 'Lemon', e: '🍋', p: 1600, u: 'buah', step: .5, max: 3 },
  { k: 'gula', n: 'Gula', e: '🥄', p: 200, u: 'sdm', step: 1, max: 8 },
  { k: 'es', n: 'Es batu', e: '🧊', p: 100, u: 'kubus', step: 1, max: 8 },
  { k: 'air', n: 'Air', e: '💧', p: 20, u: '×50 ml', step: 1, max: 8 },
  { k: 'gelas', n: 'Gelas', e: '🥤', p: 150, u: 'buah' }
];

const SI = .172, WI = .69, DUR = 70000, WAGE = 12000, LAND = [120000, 200000];

const WX = [
  { n: 'Terik musim panas', e: '🌞', m: 1.5, want: 6, bonus: 1000, qs: 1.1, qa: 1.15, t: 'Semua haus. Siapkan banyak es dan rasa yang segar.' },
  { n: 'Cerah berawan', e: '⛅', m: 1, want: 4, bonus: 0, qs: 1, qa: 1, t: 'Cuaca normal.' },
  { n: 'Hujan', e: '🌧️', m: .5, want: 2, bonus: -500, qs: 1.1, qa: .9, t: 'Sepi. Es tidak perlu banyak, orang cari yang lebih manis.' },
  { n: 'Salju', e: '❄️', m: .4, want: 1, bonus: -800, qs: 1.2, qa: .85, t: 'Sangat sepi. Hampir tanpa es, orang cari yang manis.' }
];

const AV = ['🧑', '👩', '👨', '🧒', '👵', '👴', '🧕', '🧑‍🦱'];

const LABEL = {
  pas: 'Pas banget, segar!',
  kemanisan: 'Kemanisan, bikin eneg.',
  kurangmanis: 'Kurang manis.',
  kecut: 'Kecut banget!',
  kurangasem: 'Kurang asem, hambar.',
  tawar: 'Tawar, kebanyakan air.',
  hangat: 'Kurang dingin.',
  kedinginan: 'Kedinginan, kebanyakan es saat cuaca dingin!',
  porsi: 'Porsinya dikit, nggak sebanding harganya.'
};

const ADV = {
  kemanisan: 'Kurangi gula atau tambah lemon.',
  kurangmanis: 'Tambah gula sedikit.',
  kecut: 'Kurangi lemon atau tambah gula.',
  kurangasem: 'Tambah lemon.',
  tawar: 'Kurangi air dan es, atau tambah lemon dan gula.',
  hangat: 'Tambah es batu, apalagi saat panas.',
  kedinginan: 'Kurangi atau hilangkan es batu saat hujan atau salju.',
  porsi: 'Tambah air atau lemon per gelas, atau turunkan harga.',
  pricey: 'Harga terlalu tinggi, turunkan sedikit.'
};

const QK = [
  { n: 'biasa', label: 'Pembeli Biasa', qs: 1, qa: 1, tol: 1, w: 20 },
  { n: 'manis', label: 'Suka Manis', qs: 1.3, qa: .9, tol: 1, dim: 's', a: '👩', hint: 1, h: 'Aku suka yang manis banget.', w: 12 },
  { n: 'asem', label: 'Suka Asem', qs: .85, qa: 1.4, tol: 1, dim: 'a', a: '👨', hint: 1, h: 'Aku suka yang asem, ya.', w: 12 },
  { n: 'diet', label: 'Lagi Diet', qs: .6, qa: 1, tol: 1, dim: 's', a: '🧕', hint: 1, h: 'Gulanya dikit aja, lagi diet.', w: 9 },
  { n: 'anak', label: 'Anak-anak', qs: 1.4, qa: .7, tol: .8, dim: 's', a: '🧒', max: -1500, hint: 1, h: 'Mau yang manis, jangan asem!', w: 10 },
  { n: 'sporty', label: 'Pelari', qs: .8, qa: 1.2, tol: 1, dim: 'a', a: '🏃', cold: 1, hint: 1, h: 'Habis lari, mau yang dingin dan asem!', w: 10 },
  { n: 'rewel', label: 'Lidah Sensitif', qs: 1, qa: 1, tol: 1.6, a: '🧐', hint: 1, h: 'Lidahku sensitif, yang pas ya.', w: 8 },
  { n: 'dermawan', label: 'Dermawan', qs: 1, qa: 1, tol: .8, tip: 1.3, a: '🤠', w: 9 },
  { n: 'hemat', label: 'Cari Hemat', qs: 1, qa: 1, tol: 1, max: -1500, a: '👵', hint: 1, h: 'Ada harga yang murah?', w: 9 },
  { n: 'orangkaya', label: 'Orang Kaya', vip: 1, rich: 1, qs: 1, qa: 1, tol: 1.15, max: 9000, tip: 1.35, bulk: [2, 4], ambBulk: [3, 6], a: '🤵', hint: 1, h: 'Saya borong buat keluarga & kolega!', w: 6 },
  { n: 'sultan', label: 'Sultan', vip: 1, rich: 1, qs: 1.05, qa: 1.05, tol: 1.2, max: 16000, tip: 1.5, bulk: [3, 6], ambBulk: [5, 8], a: '👑', hint: 1, h: 'Semua rombongan saya traktir es lemon!', w: 2 },
  { n: 'influencer', label: 'Food Vlogger', vip: 1, qs: 1, qa: 1, tol: 1.35, max: 3500, repMult: 2.5, a: '🤳', hint: 1, h: 'Lagi bikin konten review nih, bikin yang mantap!', w: 5 },
  { n: 'ojol', label: 'Driver Ojol', qs: .95, qa: 1.15, tol: .9, max: -500, cold: 1, a: '🛵', hint: 1, h: 'Lagi narik di jalan, butuh yang dingin!', w: 10 },
  { n: 'kantoran', label: 'Karyawan Kantor', qs: 1.05, qa: 1, tol: 1.05, max: 3000, bulk: [1, 2], ambBulk: [2, 4], a: '👩‍💼', hint: 1, h: 'Bawa balik buat teman sekantor!', w: 8 },
  { n: 'turis', label: 'Turis', vip: 1, qs: 1, qa: 1.1, tol: .95, max: 5500, tip: 1.25, cold: 1, bulk: [1, 2], ambBulk: [2, 3], a: '🧳', hint: 1, h: 'Fresh iced lemonade, please!', w: 6 },
  { n: 'lansia', label: 'Kakek/Nenek', qs: 1.15, qa: .8, tol: 1, cold: -2, a: '👴', hint: 1, h: 'Jangan terlalu kecut dan dingin ya, Nak.', w: 7 },
  { n: 'mahasiswa', label: 'Mahasiswa', qs: 1.2, qa: 1.25, tol: .95, max: -1000, a: '🎓', hint: 1, h: 'Biar melek nugas semalaman!', w: 9 }
];

const DIM = { s: ['kurangmanis', 'kemanisan'], a: ['kurangasem', 'kecut'] };

const EVENTS = [
  { n: 'Rombongan turis lewat', e: '🚌', d: 'Pembeli lebih banyak hari ini & banyak turis.', cm: 1.5, richBoost: 1.4 },
  { n: 'Viral di medsos', e: '📱', d: 'Reputasi naik 3 dan pembeli bertambah.', rep: 3, cm: 1.3 },
  { n: 'Diskon pasar', e: '🏷️', d: 'Semua bahan 30% lebih murah.', mp: { lemon: .7, gula: .7, es: .7, air: .7, gelas: .7 } },
  { n: 'Harga lemon naik', e: '📈', d: 'Lemon 50% lebih mahal hari ini.', mp: { lemon: 1.5 } },
  { n: 'Pesaing buka di sebelah', e: '🏪', d: 'Pembeli berkurang 30%.', cm: .7 },
  { n: 'Listrik padam', e: '🔌', d: 'Separuh stok es meleleh pagi ini (terlindungi separuh jika punya kulkas mini).', lose: { es: .5 } },
  { n: 'Anak sekolah bubar', e: '🎒', d: 'Ramai, tapi mereka irit dan harga maksimal turun.', cm: 1.4, maxd: -1500 },
  { n: 'Tikus masuk gudang', e: '🐀', d: 'Sebagian gula & gelas hilang — kecuali ada Security!', lose: { gula: .4, gelas: .3 }, guard: 'security', liveHazard: 'tikus' },
  { n: 'Maling incar lapak!', e: '🥷', d: 'Maling mencoba mencuri uang kasir — dicegah jika toko punya Security!', stealCash: .2, guard: 'security', liveHazard: 'maling' },
  { n: 'Serangan hama tikus', e: '🐭', d: 'Tikus mengincar gula, lemon, dan gelas — Security bisa menghalaunya.', lose: { gula: .45, lemon: .25, gelas: .35 }, guard: 'security', liveHazard: 'tikus' },
  { n: 'Festival kuliner jalanan', e: '🎉', d: 'Pengunjung membludak (+65%) dan banyak Orang Kaya!', cm: 1.65, richBoost: 1.8 },
  { n: 'Hari gajian', e: '💸', d: 'Pembeli lebih royal dan peluang Orang Kaya naik tajam!', maxd: 2500, richBoost: 2.2 },
  { n: 'Gula langka', e: '🥄', d: 'Harga gula naik 2× lipat hari ini.', mp: { gula: 2 } },
  { n: 'Food vlogger mampir', e: '📸', d: 'Pembeli bertambah dan efek reputasi hari ini 2× lebih besar.', cm: 1.25, repMult: 2 },
  { n: 'Promo ojek online', e: '🛵', d: 'Ramai pesanan ojol, harga maksimal turun tipis.', cm: 1.45, maxd: -1000 }
];

const VENUE_TIERS = [
  { lv: 0, n: 'Lapak Tenda', e: '⛱️', p: 0, qMax: 5, patMs: 16000, cm: 1, weatherM: 1, maxBonus: 0, richBoost: 1, d: 'Lapak kaki lima sederhana.' },
  { lv: 1, n: 'Tenda Besar', e: '⛺', p: 40000, qMax: 5, patMs: 24000, cm: 1, weatherM: 1.25, maxBonus: 0, richBoost: 1, d: 'Pembeli lebih sabar, dan hujan/salju tidak terlalu sepi.' },
  { lv: 2, n: 'Toko Kecil', e: '🏪', p: 95000, qMax: 6, patMs: 28000, cm: 1.2, weatherM: 1.4, maxBonus: 500, richBoost: 1.15, d: 'Muat 6 antrean, pembeli +20%, dan lebih tahan cuaca buruk.' },
  { lv: 3, n: 'Kafe Lemon', e: '☕', p: 180000, qMax: 7, patMs: 32000, cm: 1.4, weatherM: 1.6, maxBonus: 1200, richBoost: 1.35, d: 'Muat 7 antrean, pembeli +40%, lebih nyaman & menarik pelanggan royal.' },
  { lv: 4, n: 'Restoran Lemon', e: '🏛️', p: 320000, qMax: 8, patMs: 36000, cm: 1.65, weatherM: 1.85, maxBonus: 2000, richBoost: 1.65, d: 'Tahap akhir! Muat 8 antrean, pembeli +65%, tahan hujan/salju, & menarik Sultan/Orang Kaya.' }
];

const UPG = [
  { k: 'termos', n: 'Kulkas mini', e: '🧊', p: 25000, d: 'Es tidak mencair semalam di toko ini.' },
  { k: 'termoshangat', n: 'Termos air hangat', e: '♨️', p: 20000, d: 'Saat hujan/salju: lemon hangat tidak butuh es & berpeluang besar mendapat tip ekstra.' },
  { k: 'pemeras', n: 'Pemeras lemon', e: '🍋', p: 30000, d: 'Lemon 25% lebih murah di toko ini karena jusnya keluar maksimal.' },
  { k: 'tenda', n: 'Upgrade Bangunan', e: '⛺', p: 40000, progressive: true, d: 'Tingkatkan dari Tenda Besar → Toko Kecil → Kafe Lemon → Restoran Lemon.' },
  { k: 'spanduk', n: 'Spanduk lapak', e: '🪧', p: 20000, d: 'Pembeli toko ini bertambah 15%.' }
];

const EMP = [
  { k: 'security', n: 'Security', e: '👮', hire: 45000, wage: 5000, d: 'Menjaga pencurian maling dan serangan tikus secara otomatis.' },
  { k: 'restocker', n: 'Restocker', e: '📦', hire: 60000, wage: 7000, d: 'Menghitung & belanja stok otomatis di pasar, serta mengantar stok baru jika habis saat berjualan.' },
  { k: 'drinkmaker', n: 'Drink Maker', e: '🥤', hire: 80000, wage: 9000, d: 'Meracik minuman sesuai cuaca & selera tiap pembeli, serta mengatur harga agar sesuai kantong pembeli.' },
  { k: 'ambassador', n: 'Brand Ambassador', e: '🌟', hire: 100000, wage: 12000, d: 'Mengiklankan produk (+35% pembeli), meningkatkan peluang Orang Kaya & Sultan memborong banyak gelas.' }
];

/* ==================== WEB AUDIO ENGINE ==================== */
const SND = (() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master = null, bgmGain = null, ambGain = null, sfxGain = null;
  let muted = false, unlocked = false, step = 0, seqTimer = null, ambNodes = null, lastAmbKey = '';
  let noiseBuf = null;

  function init() {
    if (ctx || !AC) return;
    try {
      ctx = new AC();
      master = ctx.createGain();
      bgmGain = ctx.createGain();
      ambGain = ctx.createGain();
      sfxGain = ctx.createGain();
      master.gain.value = muted ? 0 : 1;
      bgmGain.gain.value = 0.16;
      ambGain.gain.value = 0.13;
      sfxGain.gain.value = 0.36;
      bgmGain.connect(master);
      ambGain.connect(master);
      sfxGain.connect(master);
      master.connect(ctx.destination);

      // 2s pink-ish noise buffer
      const sr = ctx.sampleRate, len = sr * 2;
      noiseBuf = ctx.createBuffer(1, len, sr);
      const d = noiseBuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        d[i] = (b0 + b1 + b2 + w * 0.12) * 0.45;
      }
    } catch (_) { ctx = null; }
  }

  function unlock() {
    init();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (!unlocked) {
      unlocked = true;
      startLoops();
    }
    syncAmbience();
  }

  function toggleMute() {
    muted = !muted;
    if (!unlocked) unlock();
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.04);
    updateButton();
  }

  function mood() {
    if (typeof S === 'undefined' || !S) return 'buy';
    const ph = document.body.dataset.phase;
    if (ph === 'buy') return 'buy';
    if (ph === 'recap') return 'recap';
    if (typeof X !== 'undefined' && X) {
      if (X.q.length >= 2 || (X.arr && X.arr.length >= 18)) return 'sell_busy';
      return 'sell_quiet';
    }
    return 'sell_quiet';
  }

  function updateButton() {
    const b = document.getElementById('sndBtn');
    if (!b) return;
    const m = mood();
    const mLbl = { buy: 'Sore', sell_quiet: 'Sepi', sell_busy: 'Rame', recap: 'Malam' }[m];
    const wLbl = typeof S !== 'undefined' && S && S.w ? (S.w.n === 'Hujan' ? ' · 🌧️' : S.w.n === 'Salju' ? ' · ❄️' : '') : '';
    b.textContent = muted ? '🔇 Bisu' : '🔊 ' + mLbl + wLbl;
    b.setAttribute('aria-pressed', String(!muted));
    b.classList.toggle('ghost', muted);
  }

  function note(freq, dur, vol = 0.25, type = 'triangle', dest = bgmGain, delay = 0, slideTo = null) {
    if (!ctx || muted || !freq) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function hat(vol = 0.06, delay = 0) {
    if (!ctx || muted || !noiseBuf) return;
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 5000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    s.connect(f); f.connect(g); g.connect(bgmGain);
    s.start(t, Math.random() * 1.2, 0.06);
  }

  // Frequencies (Hz)
  const N = {
    C3: 130.8, D3: 146.8, E3: 164.8, F3: 174.6, G3: 196.0, A3: 220.0, B3: 246.9,
    C4: 261.6, D4: 293.7, E4: 329.6, F4: 349.2, G4: 392.0, A4: 440.0, B4: 493.9,
    C5: 523.3, D5: 587.3, E5: 659.3, F5: 698.5, G5: 784.0, A5: 880.0, C6: 1046.5
  };

  const PROG = {
    buy: {
      ms: 280,
      bass: [N.F3, 0, N.C3, 0, N.G3, 0, N.D3, 0, N.E3, 0, N.B3, 0, N.A3, 0, N.E3, 0],
      lead: [N.A4, N.C5, N.E5, 0, N.D5, N.B4, N.G4, 0, N.G4, N.B4, N.D5, 0, N.C5, N.A4, N.E4, 0],
      wave: 'sine'
    },
    sell_quiet: {
      ms: 340,
      bass: [N.C3, 0, 0, N.G3, N.A3, 0, 0, N.E3, N.F3, 0, 0, N.C3, N.G3, 0, 0, N.D3],
      lead: [N.E5, 0, N.G4, 0, N.C5, 0, N.A4, 0, N.A4, 0, N.F4, 0, N.G4, 0, N.D5, 0],
      wave: 'sine'
    },
    sell_busy: {
      ms: 175,
      bass: [N.C3, 0, N.G3, N.C3, N.F3, 0, N.C3, N.F3, N.G3, 0, N.D3, N.G3, N.C3, N.E3, N.G3, 0],
      lead: [N.C5, N.E5, N.G5, N.E5, N.A5, N.G5, N.E5, N.C5, N.D5, N.F5, N.G5, N.D5, N.E5, N.C5, N.G4, N.C5],
      wave: 'triangle'
    },
    recap: {
      ms: 420,
      bass: [N.A3, 0, N.E3, 0, N.F3, 0, N.C3, 0, N.C3, 0, N.G3, 0, N.G3, 0, N.D3, 0],
      lead: [N.E4, N.A4, N.C5, 0, N.A4, N.F4, N.C4, 0, N.G4, N.C5, N.E5, 0, N.D5, N.B4, N.G4, 0],
      wave: 'sine'
    }
  };

  let lastTickAt = 0;
  function startLoops() {
    if (seqTimer) return;
    seqTimer = setInterval(() => {
      if (!ctx || muted || !unlocked) return;
      const m = mood(), p = PROG[m], now = performance.now();
      if (now - lastTickAt < p.ms - 12) return;
      lastTickAt = now;
      const i = step % 16;
      const b = p.bass[i], l = p.lead[i];
      const dur = p.ms / 1000 * 1.1;
      if (b) note(b, dur * 1.3, m === 'sell_busy' ? 0.24 : 0.18, 'sine', bgmGain);
      if (l) note(l, dur * 0.9, m === 'sell_busy' ? 0.18 : 0.14, p.wave, bgmGain);
      if (m === 'sell_busy' && i % 2 === 1) hat(0.055);
      if (m === 'sell_busy' && i % 4 === 0) note(95, 0.06, 0.22, 'sine', bgmGain, 0, 42);
      // Raindrop micro-pings when raining
      if (typeof S !== 'undefined' && S && S.w && S.w.n === 'Hujan' && Math.random() < 0.35) {
        note(900 + Math.random() * 900, 0.06, 0.04, 'sine', ambGain);
      }
      step++;
      updateButton();
    }, 55);
  }

  function stopAmbience() {
    if (ambNodes) {
      try { ambNodes.src.stop(); } catch (_) {}
      ambNodes = null;
    }
    lastAmbKey = '';
  }

  function syncAmbience() {
    updateButton();
    if (!ctx || !noiseBuf || !unlocked) return;
    const ph = document.body.dataset.phase;
    const wn = typeof S !== 'undefined' && S && S.w ? S.w.n : '';
    const key = ph + ':' + wn;
    if (key === lastAmbKey) return;
    stopAmbience();
    lastAmbKey = key;

    let freq = 0, q = 0.7, vol = 0;
    if (wn === 'Hujan') { freq = 950; q = 0.7; vol = ph === 'sell' ? 0.42 : 0.18; }
    else if (wn === 'Salju') { freq = 340; q = 1.4; vol = ph === 'sell' ? 0.32 : 0.14; }
    else if (wn === 'Terik musim panas' && ph === 'sell') { freq = 1600; q = 0.5; vol = 0.08; }
    if (!vol) return;

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const flt = ctx.createBiquadFilter();
    flt.type = wn === 'Salju' ? 'lowpass' : 'bandpass';
    flt.frequency.value = freq;
    flt.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(flt); flt.connect(g); g.connect(ambGain);
    src.start();
    ambNodes = { src, flt, g };
  }

  function play(kind) {
    if (!ctx || muted || !unlocked) return;
    const t = ctx.currentTime;
    if (kind === 'click') {
      note(580, 0.035, 0.18, 'triangle', sfxGain, 0, 820);
    } else if (kind === 'buy') {
      note(440, 0.07, 0.22, 'triangle', sfxGain, 0, 620);
    } else if (kind === 'juice') {
      // Ice clink + liquid pour noise + citrus pop
      note(2400, 0.09, 0.18, 'sine', sfxGain, 0);
      note(3150, 0.08, 0.14, 'sine', sfxGain, 0.05);
      if (noiseBuf) {
        const s = ctx.createBufferSource(); s.buffer = noiseBuf;
        const f = ctx.createBiquadFilter(); f.type = 'bandpass';
        f.frequency.setValueAtTime(1700, t);
        f.frequency.exponentialRampToValueAtTime(620, t + 0.22);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.01, t);
        g.gain.linearRampToValueAtTime(0.28, t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        s.connect(f); f.connect(g); g.connect(sfxGain);
        s.start(t, 0.2, 0.25);
      }
      note(520, 0.06, 0.18, 'sine', sfxGain, 0.18, 860);
    } else if (kind === 'cash') {
      note(1318.5, 0.08, 0.24, 'triangle', sfxGain, 0.06);
      note(1760, 0.18, 0.26, 'triangle', sfxGain, 0.13);
    } else if (kind === 'bulk') {
      [N.C5, N.E5, N.G5, N.C6, 1318.5].forEach((f, i) => note(f, 0.15, 0.24, 'triangle', sfxGain, i * 0.06));
    } else if (kind === 'spawn') {
      note(784, 0.07, 0.12, 'sine', sfxGain, 0);
      note(1046.5, 0.11, 0.14, 'sine', sfxGain, 0.06);
    } else if (kind === 'vip') {
      [659.3, 830.6, 987.8, 1318.5].forEach((f, i) => note(f, 0.18, 0.18, 'sine', sfxGain, i * 0.055));
    } else if (kind === 'angry') {
      note(330, 0.12, 0.25, 'sawtooth', sfxGain, 0, 210);
    } else if (kind === 'alert') {
      note(880, 0.09, 0.28, 'square', sfxGain, 0);
      note(660, 0.09, 0.28, 'square', sfxGain, 0.11);
      note(880, 0.12, 0.28, 'square', sfxGain, 0.22);
    } else if (kind === 'catch') {
      // Security whistle + thud
      note(2500, 0.11, 0.22, 'sine', sfxGain, 0, 2850);
      note(2850, 0.12, 0.22, 'sine', sfxGain, 0.11, 2400);
      note(140, 0.12, 0.3, 'triangle', sfxGain, 0.04, 65);
    } else if (kind === 'restock') {
      note(150, 0.09, 0.25, 'triangle', sfxGain, 0, 90);
      [N.C5, N.E5, N.G5].forEach((f, i) => note(f, 0.13, 0.22, 'triangle', sfxGain, 0.06 + i * 0.07));
    } else if (kind === 'hire') {
      [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => note(f, 0.18, 0.24, 'triangle', sfxGain, i * 0.075));
    } else if (kind === 'fire') {
      note(440, 0.12, 0.22, 'triangle', sfxGain, 0, 290);
    } else if (kind === 'recap') {
      note(784, 0.18, 0.2, 'sine', sfxGain, 0);
      note(523.3, 0.32, 0.22, 'sine', sfxGain, 0.14);
    }
  }

  return {
    unlock,
    toggleMute,
    syncAmbience,
    play,
    updateButton,
    isMuted: () => muted,
    setMuted: v => {
      muted = !!v;
      if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.04);
      updateButton();
    }
  };
})();

/* ==================== AUTOSAVE (LOCAL STORAGE) ==================== */
const SAVE_KEY = 'lemon_lapak_save_v1';

function saveGame() {
  if (typeof S === 'undefined' || !S) return;
  try {
    const phase = document.body.dataset.phase || 'buy';
    const payload = {
      v: 1,
      t: Date.now(),
      phase,
      tab,
      muted: SND.isMuted(),
      S,
      recapHTML: phase === 'recap' ? $('#recap').innerHTML : '',
      X: phase === 'sell' && X ? {
        t: X.t,
        arr: X.arr,
        ai: X.ai,
        hazards: X.hazards,
        hi: X.hi,
        rev: X.rev,
        served: X.served,
        missed: X.missed,
        pricey: X.pricey,
        tally: X.tally,
        rep0: X.rep0,
        restocking: X.restocking,
        blockedHazards: X.blockedHazards,
        hazardLossCash: X.hazardLossCash,
        hazardMsgs: X.hazardMsgs,
        q: X.q.map(item => item.isHazard
          ? { isHazard: true, type: item.type, pat: item.pat, p0: item.p0 }
          : {
              isHazard: false,
              qn: item.q.n,
              qty: item.qty,
              max: item.max,
              qs: item.qs,
              qa: item.qa,
              tol: item.tol,
              want: item.want,
              pat: item.pat,
              p0: item.p0,
              sayText: item.sayText
            })
      } : null
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch (_) {}
}

function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (_) {}
}

/* ==================== CORE GAME LOGIC ==================== */
let tab = 'pasar';
let S, X = null, timer = null;

const curStore = () => S.stores[S.cur];
const mainStore = () => S.stores[0];
const vol = r => r.air + r.lemon * .8 + r.es * .3;
const fair = p => clamp(3.5 + (p - 3000) / 1000 * .45, 3, 9);
// In rain/snow (S.w.want <= 2), 0 ice is completely fine (no cold penalty), and warm thermos makes it even better
const wantNow = (s = curStore()) => (S.w.want <= 2) ? 0 : (s.warm ? S.w.want + 4 : S.w.want);
const pr = (it, s = curStore()) => Math.round(it.p * S.mp[it.k] * (it.k === 'lemon' && s.up.pemeras ? .75 : 1));
const venueLv = s => clamp(Number((s.up && s.up.tenda) || 0), 0, VENUE_TIERS.length - 1);
const venueInfo = s => VENUE_TIERS[venueLv(s)];
const getEmpWage = (s, k) => (s.empWage && s.empWage[k]) || EMP.find(e => e.k === k).wage;

const mk = n => ({
  n,
  stock: { lemon: 0, gula: 0, es: 0, air: 0, gelas: 0 },
  r: { lemon: 1, gula: 4, es: 4, air: 3 },
  price: 5000,
  up: {},
  warm: false,
  emp: {},
  empWage: {}
});

function storeRange(s) {
  const amb = s.emp.ambassador ? 1.35 : 1;
  const v = venueInfo(s);
  const e = 10 * S.w.m
    * (S.w.m < 1 ? v.weatherM : 1)
    * v.cm
    * (.25 + Math.pow(S.rep / 50, 1.8) * .75)
    * (S.rep > 75 ? 1.3 : 1)
    * (S.ev && S.ev.cm || 1)
    * (s.up.spanduk ? 1.15 : 1)
    * (s.warm && S.w.want <= 2 ? 1.35 : s.warm && S.w.want >= 4 ? .8 : 1)
    * amb;
  return { lo: Math.max(2, Math.round(e * .8)), hi: Math.max(4, Math.round(e * 1.2)) };
}

function cups(s = curStore()) {
  const ks = Object.keys(s.r).filter(k => s.r[k] > 0);
  if (!ks.length) return 0;
  return Math.floor(Math.min(
    s.stock.gelas,
    ...ks.map(k => s.stock[k] / (s.r[k] * (k === 'es' && s.warm ? 1.5 : 1)))
  ));
}

function taste(r) {
  const l = r.air + r.es * .5 + r.lemon * .8;
  return l > 0 ? { sour: r.lemon / l, sweet: r.gula / l } : null;
}

function judge(r, c, price) {
  const t = taste(r);
  if (!t) return { score: 0, key: 'tawar' };
  const rs = t.sweet / (WI * c.qs), ra = t.sour / (SI * c.qa), T = c.tol || 1;
  const pS = Math.min(50, Math.abs(rs - 1) * 70 * T);
  const pA = Math.min(50, Math.abs(ra - 1) * 70 * T);
  const coldMode = c.want <= 0;
  const pC = coldMode
    ? (r.es <= 0 ? 0 : r.es === 1 ? 4 : Math.min(55, r.es * 9 * T))
    : Math.max(0, c.want - r.es) * 7;
  const fr = vol(r) / fair(price || 5000);
  const pV = fr < 1 ? Math.min(50, (1 - fr) * 90 * T) : 0;
  let key = 'pas';
  if (rs < .72 && ra < .72) key = 'tawar';
  else {
    const m = Math.max(pS, pA, pC, pV);
    if (m > 12) key = m === pV ? 'porsi' : m === pS ? (rs > 1 ? 'kemanisan' : 'kurangmanis') : m === pA ? (ra > 1 ? 'kecut' : 'kurangasem') : (coldMode ? 'kedinginan' : 'hangat');
  }
  return { score: 100 - pS - pA - pC - pV, key, rs, ra };
}

/* ==================== EMPLOYEE HELPERS ==================== */
function drinkMakerOptimizeBase(s) {
  if (!s.emp.drinkmaker) return;
  if (s.up.termoshangat) {
    s.warm = S.w.want <= 2;
  }
  const targetEs = clamp(wantNow(s), 0, 8);
  const basePrice = clamp(Math.round((5000 + S.w.bonus + venueInfo(s).maxBonus * .5 + (S.rep - 50) * 20) / 500) * 500, 3500, 11000);
  let best = null, bestScore = -1, bestCost = 1e9;
  for (let lemon = 0.5; lemon <= 3; lemon += 0.5) {
    for (let gula = 1; gula <= 8; gula++) {
      for (let air = 1; air <= 8; air++) {
        const cand = { lemon, gula, es: targetEs, air };
        const sc = judge(cand, { qs: 1, qa: 1, want: wantNow(s), tol: 1 }, basePrice).score;
        const cost = lemon * 1600 + gula * 200 + targetEs * 100 + air * 20;
        if (sc > bestScore + 0.2 || (Math.abs(sc - bestScore) <= 0.2 && cost < bestCost)) {
          bestScore = sc; bestCost = cost; best = cand;
        }
      }
    }
  }
  if (best) s.r = best;
  s.price = basePrice;
}

function drinkMakerServePlan(s, c, qty = 1) {
  // Adjust price to fit customer's wallet & premium potential
  let usedPrice = s.price;
  if (usedPrice > c.max) usedPrice = c.max;
  else if (c.max > usedPrice + 1000) {
    usedPrice = Math.min(c.max, Math.round((usedPrice + (c.max - usedPrice) * 0.6) / 500) * 500);
  }
  usedPrice = Math.max(2000, usedPrice);

  // Pick optimal recipe available in s.stock for qty cups
  let best = null, bestScore = -1;
  const esOptions = Array.from(new Set([clamp(c.want, 0, 8), s.r.es, clamp(c.want - 1, 0, 8)]));
  for (const es of esOptions) {
    const esNeed = es * (s.warm ? 1.5 : 1) * qty;
    if (esNeed > s.stock.es) continue;
    for (let lemon = 0.5; lemon <= 3; lemon += 0.5) {
      if (lemon * qty > s.stock.lemon) break;
      for (let gula = 1; gula <= 8; gula++) {
        if (gula * qty > s.stock.gula) break;
        for (let air = 1; air <= 8; air++) {
          if (air * qty > s.stock.air) break;
          const cand = { lemon, gula, es, air };
          const sc = judge(cand, c, usedPrice).score;
          if (sc > bestScore) { bestScore = sc; best = cand; }
        }
      }
    }
  }
  return { r: best || s.r, price: usedPrice };
}

function restockPlan(s, targetCups) {
  const add = { lemon: 0, gula: 0, es: 0, air: 0, gelas: 0 };
  let cost = 0;
  ITEMS.forEach(it => {
    const per = it.k === 'gelas' ? 1 : s.r[it.k] * (it.k === 'es' && s.warm ? 1.5 : 1);
    const need = Math.ceil(per * targetCups);
    const diff = Math.max(0, need - s.stock[it.k]);
    add[it.k] = diff;
    cost += diff * pr(it, s);
  });
  return { add, cost };
}

function targetCupsFor(s) {
  const rng = storeRange(s);
  const f = s === mainStore() ? 1 : 0.7;
  const mult = s.emp.ambassador ? 1.45 : 1.1;
  return Math.max(4, Math.ceil(rng.hi * f * mult));
}

function autoRestock(s, mode = 'full') {
  if (!s.emp.restocker) return { bought: false, cost: 0, cupsAdded: 0 };
  if (s.emp.drinkmaker) drinkMakerOptimizeBase(s);
  const beforeCups = cups(s);
  let target = mode === 'full'
    ? targetCupsFor(s)
    : beforeCups + Math.max(6, Math.ceil(storeRange(s).hi * 0.4));

  let plan = restockPlan(s, target);
  while (target > beforeCups && plan.cost > S.cash) {
    target--;
    plan = restockPlan(s, target);
  }
  if (plan.cost <= 0 || plan.cost > S.cash) {
    return { bought: false, cost: 0, cupsAdded: 0 };
  }
  S.cash -= plan.cost;
  S.spent += plan.cost;
  ITEMS.forEach(it => s.stock[it.k] += plan.add[it.k]);
  return { bought: true, cost: plan.cost, cupsAdded: Math.max(0, cups(s) - beforeCups), plan };
}

function canAffordOneCup(s) {
  const plan = restockPlan(s, cups(s) + 1);
  return plan.cost <= S.cash && plan.cost > 0;
}

/* ==================== CUSTOMER ARCHETYPE PICKER ==================== */
function pickCustomerType(s) {
  const amb = !!s.emp.ambassador;
  const richEv = ((S.ev && S.ev.richBoost) || 1) * venueInfo(s).richBoost;
  const pool = QK.map(q => {
    let w = q.w || 10;
    if (q.rich) w *= (amb ? 3.8 : 1) * richEv * (S.rep >= 65 ? 1.35 : 1);
    else if (q.vip) w *= (amb ? 2.2 : 1) * (richEv > 1 ? 1.3 : 1);
    if (q.n === 'kantoran' && amb) w *= 1.8;
    if (q.n === 'ojol' && S.ev && S.ev.n === 'Promo ojek online') w *= 2.5;
    if (q.n === 'turis' && S.ev && S.ev.n === 'Rombongan turis lewat') w *= 2.5;
    return { q, w };
  });
  const total = pool.reduce((a, b) => a + b.w, 0);
  let roll = Math.random() * total;
  for (const item of pool) {
    roll -= item.w;
    if (roll <= 0) return item.q;
  }
  return QK[0];
}

function rollQty(q, s) {
  const amb = !!s.emp.ambassador;
  const range = amb && q.ambBulk ? q.ambBulk : q.bulk;
  if (!range) {
    if (amb && Math.random() < 0.22) return 2;
    return 1;
  }
  const chance = amb ? 0.85 : (q.rich ? 0.55 : 0.25);
  if (Math.random() > chance) return 1;
  return Math.round(rnd(range[0], range[1]));
}

/* ==================== NAVIGATION & RENDERING ==================== */
function syncSliders() {
  const s = curStore();
  document.querySelectorAll('#sliders input').forEach(i => i.value = s.r[i.dataset.k]);
}

function useStore(i) {
  S.cur = i;
  syncSliders();
  upd();
}

function showTab() {
  $('#pasarCard').hidden = tab !== 'pasar';
  $('#shop').hidden = tab !== 'shop';
  $('#staff').hidden = tab !== 'staff';
  document.querySelectorAll('#subtabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
}

function renderStoreBar() {
  const s = curStore();
  const v = venueInfo(s);
  $('#storeTitle').textContent = 'Manajemen · ' + s.n + ' (' + v.e + ' ' + v.n + ')';
  const activeEmp = EMP.filter(em => s.emp[em.k]).map(em => em.e + ' ' + em.n);
  $('#storeStaffSummary').textContent = activeEmp.length ? activeEmp.join(' · ') : 'Belum ada karyawan';
  $('#tabs').innerHTML = S.stores.map((st, i) =>
    '<button class="btn sm' + (i === S.cur ? ' on' : '') + '" data-s="' + i + '">' + st.n + '</button>'
  ).join('') + (S.stores.length < 3 ? '<button class="btn sm" data-new="1">+ Cabang (' + rp(LAND[S.stores.length - 1]) + ')</button>' : '');
}

function renderShop() {
  const s = curStore();
  const lv = venueLv(s), curV = VENUE_TIERS[lv], nextV = VENUE_TIERS[lv + 1];
  $('#shop').innerHTML =
    '<div class="hd"><h2>Toko alat · ' + s.n + '</h2></div>' +
    '<p class="hint">Setiap toko (Pusat & Cabang) membutuhkan peralatan masing-masing. Cabang berjualan otomatis (gaji kasir dasar ' + rp(WAGE) + '/hari).</p>' +
    UPG.map(u => {
      if (u.progressive) {
        return '<div class="row"><div><b>' + curV.e + ' Bangunan: ' + curV.n + '</b>' +
          (nextV ? ' → Upgrade ke <b>' + nextV.e + ' ' + nextV.n + '</b> · ' + rp(nextV.p) : ' · <b class="ok">Tahap Maksimal!</b>') +
          '<small>' + (nextV ? nextV.d : curV.d) + '</small></div><div class="act">' +
          (nextV ? '<button class="btn sm" data-u="tenda">Upgrade (' + rp(nextV.p) + ')</button>' : '<b class="ok">Maksimal</b>') +
          '</div></div>';
      }
      const owned = !!s.up[u.k];
      return '<div class="row"><div><b>' + u.e + ' ' + u.n + '</b> · ' + rp(u.p) + '<small>' + u.d + '</small></div><div class="act">' +
        (owned
          ? (u.k === 'termoshangat'
            ? '<button class="btn sm' + (s.warm ? ' on' : '') + '" data-tg="1">' + (s.warm ? 'Aktif' : 'Nonaktif') + '</button>'
            : '<b class="ok">Dimiliki</b>')
          : '<button class="btn sm" data-u="' + u.k + '">Beli</button>') +
        '</div></div>';
    }).join('');
}

function renderStaff() {
  const s = curStore();
  const totalWage = EMP.reduce((a, em) => a + (s.emp[em.k] ? getEmpWage(s, em.k) : 0), 0);
  $('#staff').innerHTML =
    '<div class="hd"><h2>Karyawan · ' + s.n + '</h2><b>Total gaji harian: ' + rp(totalWage) + '/hari</b></div>' +
    '<p class="hint">Karyawan dibeli dengan biaya rekrut awal, lalu meminta gaji setiap malam. Jika ramai, karyawan bisa meminta kenaikan gaji. Jika dipecat atau resign, statusnya nonaktif dan harus dibeli ulang.</p>' +
    EMP.map(em => {
      const active = !!s.emp[em.k];
      const wNow = getEmpWage(s, em.k);
      return '<div class="row"><div><b>' + em.e + ' ' + em.n + '</b> · Rekrut ' + rp(em.hire) + ' · Gaji ' + rp(wNow) + '/hari' +
        '<small>' + em.d + '</small></div><div class="act">' +
        (active
          ? '<b class="ok">Aktif</b> <button class="btn sm danger" data-fire="' + em.k + '">Pecat</button>'
          : '<button class="btn sm" data-hire="' + em.k + '">Rekrut (' + rp(em.hire) + ')</button>') +
        '</div></div>';
    }).join('');
}

document.addEventListener('click', e => {
  const b = e.target.closest('#tabs button,#subtabs button,#shop button,#staff button,#recap button[data-wage],#restockNow,#drinkMakerReopt');
  if (!b) return;
  SND.unlock();
  if (b.dataset.wage) {
    resolveWageReq(b.dataset.wage === 'accept');
    return;
  }
  if (b.dataset.tab) { tab = b.dataset.tab; SND.play('click'); showTab(); return saveGame(); }
  if (b.dataset.tg) {
    const s = curStore();
    s.warm = !s.warm;
    if (s.emp.drinkmaker) drinkMakerOptimizeBase(s);
    SND.play('click');
    syncSliders();
    return upd();
  }
  if (b.dataset.s !== undefined) { SND.play('click'); return useStore(+b.dataset.s); }
  if (b.dataset.new) {
    const c = LAND[S.stores.length - 1];
    if (S.cash < c) return toast('Uang belum cukup untuk lahan cabang.');
    S.cash -= c;
    S.stores.push(mk('Cabang ' + S.stores.length));
    SND.play('hire');
    useStore(S.stores.length - 1);
    return toast('Cabang baru dibuka! Beli alat, karyawan, dan stok khusus untuk cabang ini.');
  }
  const u = UPG.find(x => x.k === b.dataset.u);
  if (u) {
    const s = curStore();
    if (u.progressive) {
      const lv = venueLv(s), nextV = VENUE_TIERS[lv + 1];
      if (!nextV) return;
      if (S.cash < nextV.p) return toast('Uang belum cukup untuk upgrade ke ' + nextV.n + '.');
      S.cash -= nextV.p;
      s.up.tenda = nextV.lv;
      SND.play('hire');
      toast(s.n + ' di-upgrade menjadi ' + nextV.e + ' ' + nextV.n + '!');
      upd();
      return;
    }
    if (!s.up[u.k]) {
      if (S.cash < u.p) return toast('Uang belum cukup.');
      S.cash -= u.p;
      s.up[u.k] = 1;
      if (u.k === 'termoshangat' && s.emp.drinkmaker) { drinkMakerOptimizeBase(s); syncSliders(); }
      SND.play('hire');
      toast(u.n + ' terpasang di ' + s.n + '!');
      upd();
    }
    return;
  }
  if (b.dataset.hire) {
    const em = EMP.find(x => x.k === b.dataset.hire), s = curStore();
    if (em && !s.emp[em.k]) {
      if (S.cash < em.hire) return toast('Uang belum cukup untuk merekrut ' + em.n + '.');
      S.cash -= em.hire;
      s.emp[em.k] = true;
      s.empWage = s.empWage || {};
      s.empWage[em.k] = em.wage;
      if (em.k === 'drinkmaker') { drinkMakerOptimizeBase(s); syncSliders(); }
      SND.play('hire');
      toast(em.e + ' ' + em.n + ' bergabung di ' + s.n + '!');
      upd();
    }
    return;
  }
  if (b.dataset.fire) {
    const em = EMP.find(x => x.k === b.dataset.fire), s = curStore();
    if (em && s.emp[em.k]) {
      s.emp[em.k] = false;
      if (s.empWage) delete s.empWage[em.k];
      SND.play('fire');
      toast(em.n + ' dipecat dari ' + s.n + '. Rekrut baru nanti seharga ' + rp(em.hire) + '.');
      upd();
    }
    return;
  }
  if (b.id === 'restockNow') {
    const s = curStore(), res = autoRestock(s, 'full');
    if (res.bought) { SND.play('restock'); toast('📦 Restocker belanja ' + rp(res.cost) + ' untuk ' + s.n + '.'); }
    else toast('Stok sudah mencukupi atau uang tidak cukup.');
    syncSliders();
    return upd();
  }
  if (b.id === 'drinkMakerReopt') {
    const s = curStore();
    drinkMakerOptimizeBase(s);
    syncSliders();
    SND.play('click');
    toast('🥤 Drink Maker meracik ulang resep & harga untuk ' + s.n + '.');
    return upd();
  }
});

/* ==================== DAY CYCLE ==================== */
function fresh() {
  const m = mk('Pusat');
  S = { day: 1, cash: 40000, rep: 50, spent: 0, stores: [m], cur: 0 };
  syncSliders();
  newDay(false);
}

function newDay(inc) {
  if (inc) S.day++;
  S.wageReq = null;
  S.w = pick(WX);
  S.ev = Math.random() < .68 ? pick(EVENTS) : null;
  S.mp = { lemon: 1, gula: 1, es: 1, air: 1, gelas: 1 };
  if (S.ev) {
    if (S.ev.mp) for (const k in S.ev.mp) S.mp[k] = S.ev.mp[k];
    if (S.ev.rep) S.rep = clamp(S.rep + S.ev.rep, 0, 100);
  }
  S.spent = 0;
  S.stores.forEach(s => { if (s.emp.drinkmaker) drinkMakerOptimizeBase(s); });
  useStore(0);
  setPhase('buy');
}

function setPhase(p) {
  document.body.dataset.phase = p;
  $('#buy').hidden = p !== 'buy';
  $('#sell').hidden = p !== 'sell';
  $('#recap').hidden = p !== 'recap';
  $('#fc').hidden = p === 'recap';
  const waitWage = p === 'recap' && S.wageReq && !S.wageReq.resolved;
  $('#go').disabled = !!waitWage;
  $('#go').textContent = p === 'buy' ? 'Buka lapak' : p === 'sell' ? 'Tutup lapak' : (waitWage ? 'Jawab permintaan gaji dulu' : 'Belanja untuk besok');
  $('#sliders').querySelectorAll('input').forEach(i => i.disabled = p === 'recap');
  upd();
  SND.syncAmbience();
}

function toast(m) {
  const t = $('#toast');
  t.textContent = m;
  t.classList.add('on');
  clearTimeout(toast.h);
  toast.h = setTimeout(() => t.classList.remove('on'), 2600);
}

function upd() {
  const s = curStore();
  const phase = document.body.dataset.phase;
  $('#hDay').textContent = 'Hari ' + S.day + ' · ' + ({ buy: 'Sore', sell: 'Berjualan', recap: 'Malam' })[phase];
  $('#side h2').textContent = 'Resep · ' + s.n;
  $('#hCash').textContent = rp(S.cash);
  $('#hRep').style.width = S.rep + '%';
  $('#pv').textContent = rp(s.price);

  ITEMS.slice(0, 4).forEach(it => {
    const o = document.querySelector('#sliders input[data-k="' + it.k + '"]').nextElementSibling;
    o.textContent = fx(s.r[it.k]) + ' ' + it.u;
  });

  const t = taste(s.r), rs = t ? t.sweet / WI : 0, ra = t ? t.sour / SI : 0;
  const coldWeather = S.w.want <= 2;
  const rc = coldWeather ? (1 + s.r.es * .13) : (wantNow(s) ? s.r.es / wantNow(s) : 1);
  const pv = vol(s.r) / fair(s.price);
  [['S', rs], ['A', ra], ['C', rc], ['P', pv]].forEach(([k, v]) => {
    $('#g' + k + ' i').style.setProperty('--x', clamp(v / 2, 0, 1) * 100 + '%');
    if (k === 'C' && coldWeather) {
      $('#tC').textContent = v > 1.15 ? 'kedinginan' : 'pas';
    } else {
      $('#t' + k).textContent = v < .85 ? 'kurang' : v > 1.15 && k !== 'C' && k !== 'P' ? 'kebanyakan' : 'pas';
    }
  });
  $('#verdict').textContent = 'Rata-rata: ' + LABEL[judge(s.r, { qs: 1, qa: 1, want: wantNow(s) }, s.price).key];

  const drinkMakerWarmNote = s.emp.drinkmaker && s.up.termoshangat
    ? ' · Termos ' + (s.warm ? 'ON (hangat)' : 'OFF')
    : '';
  $('#DrinkMaker').innerHTML = s.emp.drinkmaker
    ? '<div class="tip ok" style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span>🥤 Drink Maker aktif: racikan & harga otomatis menyesuaikan cuaca & selera pembeli' + drinkMakerWarmNote + '.</span><button class="btn sm" id="drinkMakerReopt" type="button">Racik ulang</button></div>'
    : '';

  if (phase === 'buy') renderBuy();
  if (phase === 'sell') stockLine();
  saveGame();
}

function renderFc() {
  const s = curStore(), rng = storeRange(s), f = S.cur ? 0.7 : 1;
  $('#fc').innerHTML =
    '<div class="big">' + S.w.e + '</div><div><h2>' + S.w.n + '</h2>' +
    '<p style="margin:0">Perkiraan <b>' + Math.round(rng.lo * f) + '–' + Math.round(rng.hi * f) + ' pembeli</b> di ' + s.n + '. ' + S.w.t + '</p>' +
    (S.ev ? '<p style="margin:6px 0 0"><b>' + S.ev.e + ' ' + S.ev.n + '.</b> ' + S.ev.d + '</p>' : '') +
    '</div>';
}

function renderBuy() {
  const s = curStore(), rng = storeRange(s), f = S.cur ? 0.7 : 1;
  renderStoreBar();
  renderFc();

  if (s.emp.restocker) {
    const plan = restockPlan(s, targetCupsFor(s));
    $('#restockNote').innerHTML =
      '<div class="tip ok" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
      '<span>📦 <b>Restocker aktif!</b> Tidak perlu belanja manual. Estimasi tambahan stok: <b>' + rp(plan.cost) + '</b> untuk ±' + targetCupsFor(s) + ' gelas (otomatis dibeli saat Buka lapak).</span>' +
      (plan.cost > 0 ? '<button class="btn sm" id="restockNow" type="button">Restock sekarang</button>' : '') +
      '</div>';
  } else {
    $('#restockNote').innerHTML = '';
  }

  $('#rows').innerHTML = ITEMS.map(it => {
    const per = it.k === 'gelas' ? 1 : s.r[it.k], have = s.stock[it.k];
    const a = Math.round(per * rng.lo * f), b = Math.round(per * rng.hi * f);
    const st = per === 0
      ? '<small>Tidak dipakai di resep</small>'
      : '<small>Punya <b class="' + (have >= a ? 'ok' : 'low') + '">' + fx(have) + '</b> · butuh ' + fx(a) + '–' + fx(b) + '</small>';
    return '<div class="row"><div><b>' + it.e + ' ' + it.n + '</b> · ' + rp(pr(it, s)) + '/' + it.u + st + '</div>' +
      '<div class="act">' +
      '<button class="btn sm" data-k="' + it.k + '" data-d="-5" aria-label="Kurangi 5 ' + it.n + '">−5</button>' +
      '<button class="btn sm" data-k="' + it.k + '" data-d="-1" aria-label="Kurangi ' + it.n + '">−1</button>' +
      '<button class="btn sm" data-k="' + it.k + '" data-d="1" aria-label="Beli 1 ' + it.n + '">+1</button>' +
      '<button class="btn sm" data-k="' + it.k + '" data-d="5" aria-label="Beli 5 ' + it.n + '">+5</button>' +
      '</div></div>';
  }).join('') +
  '<p style="margin:10px 0 0"><b>Stok cukup untuk ' + cups(s) + ' gelas</b> di ' + s.n + '. Belanja hari ini: ' + rp(S.spent) + '.</p>';

  renderShop();
  renderStaff();
  showTab();
}

function buy(k, d) {
  const s = curStore(), it0 = ITEMS.find(i => i.k === k), it = { ...it0, p: pr(it0, s) };
  if (d > 0) d = Math.min(d, Math.floor(S.cash / it.p));
  else d = -Math.min(-d, s.stock[k]);
  if (!d) return toast(d === 0 && S.cash < it.p ? 'Uang tidak cukup.' : 'Stok sudah kosong.');
  S.cash -= it.p * d;
  s.stock[k] += d;
  S.spent += it.p * d;
  SND.play('buy');
  upd();
}

/* ==================== SELLING PHASE ==================== */
function startSell() {
  // Auto-restock every store with active Restocker
  let restockedAny = false;
  S.stores.forEach(s => {
    if (s.emp.restocker) {
      const res = autoRestock(s, 'full');
      if (res.bought) restockedAny = true;
    }
  });
  if (restockedAny) SND.play('restock');

  if (S.cur) useStore(0);
  const ms = mainStore();
  if (cups(ms) < 1) {
    return toast(ms.emp.restocker
      ? 'Stok kosong dan modal belum cukup untuk Restocker belanja.'
      : 'Stok belum cukup untuk satu gelas. Cek bahan dan resepnya.');
  }

  // Morning event losses / theft (Security protects each store!)
  const blockedMsgs = [], lossMsgs = [];
  if (S.ev) {
    if (S.ev.lose) {
      S.stores.forEach(s => {
        if (S.ev.guard && s.emp[S.ev.guard]) {
          blockedMsgs.push(s.n + ' aman dari ' + S.ev.n + ' berkat Security!');
          return;
        }
        for (const k in S.ev.lose) {
          const factor = (S.ev.n === 'Listrik padam' && k === 'es' && s.up.termos) ? S.ev.lose[k] * .4 : S.ev.lose[k];
          s.stock[k] = Math.floor(s.stock[k] * (1 - factor));
        }
        if (S.ev.guard) lossMsgs.push(s.n + ' terkena ' + S.ev.n);
      });
    }
    if (S.ev.stealCash) {
      if (ms.emp.security) {
        blockedMsgs.push('Security menggagalkan maling semalam!');
      } else if (S.cash > 2000) {
        const stolen = Math.min(S.cash, Math.min(25000, Math.max(3000, Math.round(S.cash * S.ev.stealCash / 500) * 500)));
        S.cash -= stolen;
        lossMsgs.push('Maling mencuri ' + rp(stolen) + ' semalam!');
      }
    }
  }

  if (cups(ms) < 1) return toast('Stok habis akibat event pagi ini! Beli stok lagi.');

  const rng = storeRange(ms);
  const n = Math.round(rnd(rng.lo, rng.hi) + (Math.random() < .2 ? rnd(-3, 4) : 0));

  // Schedule live Maling & Tikus hazards during selling
  const hazards = [];
  const malingChance = (S.ev && S.ev.liveHazard === 'maling') ? 0.9 : 0.42;
  const tikusChance = (S.ev && S.ev.liveHazard === 'tikus') ? 0.9 : 0.38;
  if (Math.random() < malingChance) hazards.push({ t: rnd(10000, DUR - 16000), type: 'maling' });
  if (Math.random() < tikusChance) hazards.push({ t: rnd(8000, DUR - 14000), type: 'tikus' });
  hazards.sort((a, b) => a.t - b.t);

  X = {
    t: 0,
    arr: Array.from({ length: Math.max(n, 4) }, () => rnd(1400, DUR - 7500)).sort((a, b) => a - b),
    ai: 0,
    hazards,
    hi: 0,
    q: [],
    rev: 0,
    served: 0,
    missed: 0,
    pricey: 0,
    tally: {},
    rep0: S.rep,
    restocking: null,
    blockedHazards: blockedMsgs.length,
    hazardLossCash: 0,
    hazardMsgs: lossMsgs.concat(blockedMsgs)
  };

  $('#queue').innerHTML = '';
  $('#sold').textContent = 0;
  $('#inc').textContent = 'Rp 0';
  $('#restockBanner').hidden = true;
  const mv = venueInfo(ms);
  $('#sell .awn span').textContent = mv.e + ' ' + mv.n + ' · Pusat';
  const badges = [];
  if (ms.emp.security) badges.push('👮 Security');
  if (ms.emp.restocker) badges.push('📦 Restocker');
  if (ms.emp.drinkmaker) badges.push('🥤 Drink Maker');
  if (ms.emp.ambassador) badges.push('🌟 Brand Ambassador');
  if (ms.warm && S.w.want <= 2) badges.push('♨️ Air Hangat');
  $('#sellStaffBadges').innerHTML = badges.map(x => '<span class="miniPill">' + x + '</span>').join('');

  setPhase('sell');
  if (blockedMsgs.length) { SND.play('catch'); toast('👮 ' + blockedMsgs[0]); }
  else if (lossMsgs.length) { SND.play('alert'); toast('⚠️ ' + lossMsgs[0]); }
  timer = setInterval(tick, 100);
}

function startMidRestock() {
  const ms = mainStore();
  if (!ms.emp.restocker || X.restocking) return;
  if (!canAffordOneCup(ms)) {
    toast('Modal tidak cukup untuk Restocker mengambil stok baru.');
    $('#skip').hidden = false;
    return;
  }
  X.restocking = { t: 0, dur: 3500 };
  $('#restockBanner').hidden = false;
  $('#restockProg').style.width = '0%';
  $('#skip').hidden = true;
  toast('📦 Stok habis! Tunggu sebentar, Restocker mengambil stok baru...');
}

function attachCustomer(c) {
  c.el = document.createElement('div');
  c.el.className = 'cust' + (c.q.vip ? ' vip' : '');
  const badgeText = (c.q.label || 'Pembeli') + (c.qty > 1 ? ' · ×' + c.qty : '');
  c.el.innerHTML =
    '<span class="badge">' + badgeText + '</span>' +
    '<div class="av">' + (c.q.a || pick(AV)) + '</div>' +
    '<div class="say">' + c.sayText + '</div>' +
    '<div class="pat"><i></i></div>' +
    '<button class="btn sm">Layani</button>';
  c.say = c.el.querySelector('.say');
  c.bar = c.el.querySelector('.pat i');
  c.bar.style.width = Math.max(0, c.pat / c.p0 * 100) + '%';
  c.el.querySelector('button').onclick = () => serve(c);
  $('#queue').appendChild(c.el);
  X.q.push(c);
}

function spawn() {
  const ms = mainStore();
  const v = venueInfo(ms);
  if (X.q.length >= v.qMax) { X.missed++; S.rep = clamp(S.rep - .5, 0, 100); return; }
  const q = pickCustomerType(ms);
  const qty = rollQty(q, ms);
  const show = q.hint && Math.random() < .78;
  const max = Math.max(2000, Math.round((3500 + rnd(0, 5500) + S.w.bonus + v.maxBonus + (S.rep - 50) * 15 + (q.max || 0) + (S.ev && S.ev.maxd || 0)) / 500) * 500);
  const P = v.patMs;
  const sayText = qty > 1
    ? '“' + (show ? q.h : 'Es lemon!') + ' (' + qty + ' gelas)”'
    : '“' + (show ? q.h : 'Es lemon satu!') + '”';
  const c = {
    q, qty, max,
    qs: q.qs * S.w.qs,
    qa: q.qa * S.w.qa,
    tol: q.tol,
    want: S.w.want <= 2 ? 0 : (wantNow(ms) + (ms.warm ? 0 : q.cold || 0)),
    pat: P, p0: P, done: false, sayText
  };
  attachCustomer(c);
  SND.play(q.vip ? 'vip' : 'spawn');
}

function attachHazard(h) {
  const isMaling = h.type === 'maling';
  const el = document.createElement('div');
  h.el = el;
  el.className = 'cust hazard';
  el.innerHTML =
    '<span class="badge">' + (isMaling ? '⚠️ Maling!' : '⚠️ Tikus!') + '</span>' +
    '<div class="av">' + (isMaling ? '🥷' : '🐀') + '</div>' +
    '<div class="say">' + (isMaling ? 'Maling mengincar uang kasir!' : 'Tikus mengincar gula & gelas!') + '</div>' +
    '<div class="pat"><i></i></div>' +
    '<button class="btn sm danger">' + (isMaling ? 'Tangkap!' : 'Usir!') + '</button>';
  h.say = el.querySelector('.say');
  h.bar = el.querySelector('.pat i');
  h.bar.style.width = Math.max(0, h.pat / h.p0 * 100) + '%';
  el.querySelector('button').onclick = () => {
    if (h.done) return;
    h.done = true;
    X.q = X.q.filter(x => x !== h);
    SND.play('catch');
    h.say.textContent = isMaling ? 'Maling lari terbirit-birit!' : 'Tikus kabur!';
    el.querySelector('button').disabled = true;
    setTimeout(() => el.classList.add('out'), 800);
    setTimeout(() => el.remove(), 1150);
  };
  $('#queue').appendChild(el);
  X.q.push(h);
}

function spawnHazard(type) {
  const ms = mainStore();
  const isMaling = type === 'maling';
  if (ms.emp.security) {
    const el = document.createElement('div');
    X.blockedHazards++;
    SND.play('catch');
    el.className = 'cust guarded';
    el.innerHTML =
      '<span class="badge">👮 Security</span>' +
      '<div class="av">' + (isMaling ? '🥷' : '🐀') + '</div>' +
      '<div class="say">' + (isMaling ? 'Maling tertangkap basah! Kasir aman.' : 'Tikus berhasil diusir! Gudang aman.') + '</div>';
    $('#queue').appendChild(el);
    setTimeout(() => el.classList.add('out'), 1800);
    setTimeout(() => el.remove(), 2150);
    toast('👮 Security menggagalkan ' + (isMaling ? 'maling!' : 'tikus!'));
    return;
  }

  // No Security: player has 4s to chase them off!
  SND.play('alert');
  attachHazard({ type, isHazard: true, pat: 4000, p0: 4000, done: false });
}

function resolveHazardFail(h) {
  const ms = mainStore();
  h.done = true;
  X.q = X.q.filter(x => x !== h);
  SND.play('angry');
  if (h.type === 'maling') {
    const stolen = Math.min(S.cash, Math.min(20000, Math.max(3000, Math.round(S.cash * .15 / 500) * 500)));
    S.cash -= stolen;
    X.hazardLossCash += stolen;
    h.say.textContent = 'Maling kabur bawa ' + rp(stolen) + '!';
    toast('🥷 Maling mencuri ' + rp(stolen) + '! Rekrut Security agar aman.');
  } else {
    const lg = Math.ceil(ms.stock.gula * .3), lc = Math.ceil(ms.stock.gelas * .25);
    ms.stock.gula = Math.max(0, ms.stock.gula - lg);
    ms.stock.gelas = Math.max(0, ms.stock.gelas - lc);
    h.say.textContent = 'Tikus makan ' + lg + ' gula & ' + lc + ' gelas!';
    toast('🐀 Tikus merusak stok! Rekrut Security agar aman.');
  }
  h.el.querySelector('button').disabled = true;
  setTimeout(() => h.el.classList.add('out'), 1200);
  setTimeout(() => h.el.remove(), 1550);
  upd();
}

function leave(c, msg, rate) {
  c.done = true;
  X.q = X.q.filter(x => x !== c);
  c.say.textContent = msg;
  c.el.querySelector('button').disabled = true;
  setTimeout(() => c.el.classList.add('out'), rate || 900);
  setTimeout(() => c.el.remove(), (rate || 900) + 350);
}

function serve(c) {
  if (c.done) return;
  const ms = mainStore();
  const hasDrinkMaker = !!ms.emp.drinkmaker;

  if (!hasDrinkMaker && ms.price > c.max) {
    X.pricey++;
    SND.play('angry');
    return leave(c, 'Kemahalan, maaf ya.');
  }

  const availCups = cups(ms);
  if (availCups < 1) {
    if (ms.emp.restocker) {
      startMidRestock();
      return toast('📦 Stok habis! Tunggu Restocker datang membawa stok baru.');
    }
    return toast('Stok kurang! Ubah resep atau tutup lapak.');
  }

  let sellQty = c.qty;
  if (availCups < sellQty) {
    if (ms.emp.restocker) {
      startMidRestock();
      return toast('📦 Butuh ' + sellQty + ' gelas untuk borongan! Tunggu Restocker sebentar...');
    }
    sellQty = availCups;
  }

  const plan = hasDrinkMaker ? drinkMakerServePlan(ms, c, sellQty) : { r: ms.r, price: ms.price };
  const usedR = plan.r, usedPrice = plan.price;

  ITEMS.forEach(it => {
    const useAmt = (it.k === 'gelas' ? 1 : usedR[it.k]) * sellQty;
    ms.stock[it.k] = Math.max(0, ms.stock[it.k] - useAmt);
  });
  if (ms.warm) ms.stock.es = Math.max(0, ms.stock.es - Math.ceil(usedR.es * .5) * sellQty);

  const j = judge(usedR, c, usedPrice), sc = j.score;
  let perPay = sc < 35 ? 0 : sc < 60 ? usedPrice * .5 : sc >= 85 ? usedPrice * (c.q.tip || 1.1) : usedPrice;
  const warmBonus = ms.warm && S.w.want <= 2 && sc >= 60 && Math.random() < (sc >= 85 ? .78 : .55);
  if (warmBonus) {
    perPay += usedPrice * .25;
  }
  perPay = Math.round(perPay / 100) * 100;
  const pay = perPay * sellQty;

  S.cash += pay;
  X.rev += pay;
  X.served += sellQty;
  X.tally[j.key] = (X.tally[j.key] || 0) + sellQty;

  const evRepMult = (S.ev && S.ev.repMult) || 1;
  const custRepMult = c.q.repMult || 1;
  let dr = sc >= 85 ? 1.5 : sc >= 60 ? .5 : sc >= 35 ? -1 : -3;
  if (warmBonus) dr += .35;
  if (c.q.dim && DIM[c.q.dim].includes(j.key)) dr = Math.min(dr, -1.2);
  S.rep = clamp(S.rep + dr * evRepMult * custRepMult, 0, 100);

  $('#sold').textContent = X.served;
  $('#inc').textContent = rp(X.rev);
  SND.play('juice');
  if (pay > 0) SND.play(sellQty > 1 ? 'bulk' : 'cash');
  else SND.play('angry');

  const noteDrinkMaker = hasDrinkMaker ? ' [Drink Maker ' + rp(usedPrice) + ']' : '';
  const noteQty = sellQty > 1 ? ' (×' + sellQty + ')' : '';
  const noteWarm = warmBonus ? ' +Tip hangat!' : '';
  leave(c, LABEL[j.key] + noteQty + (pay ? ' +' + rp(pay) : ' Nggak bayar.') + noteWarm + noteDrinkMaker, 1450);

  if (cups(ms) < 1 && ms.emp.restocker) startMidRestock();
  upd();
}

function stockLine() {
  const ms = mainStore(), c = cups(ms);
  $('#stockLine').textContent = 'Sisa Pusat: ' + ITEMS.map(it => it.e + ' ' + fx(ms.stock[it.k])).join('  ') + ' · cukup ±' + c + ' gelas';
  $('#skip').hidden = c > 0 || (ms.emp.restocker && X && X.restocking);
}

function tick() {
  const ms = mainStore();
  X.t += 100;

  while (X.ai < X.arr.length && X.arr[X.ai] <= X.t) { spawn(); X.ai++; }
  while (X.hi < X.hazards.length && X.hazards[X.hi].t <= X.t) { spawnHazard(X.hazards[X.hi].type); X.hi++; }

  // Mid-shift Restocker progress
  if (X.restocking) {
    X.restocking.t += 100;
    $('#restockProg').style.width = Math.min(100, X.restocking.t / X.restocking.dur * 100) + '%';
    if (X.restocking.t >= X.restocking.dur) {
      const res = autoRestock(ms, 'midshift');
      X.restocking = null;
      $('#restockBanner').hidden = true;
      if (res.bought) {
        SND.play('restock');
        toast('📦 Restocker tiba! Membawa stok baru (' + rp(res.cost) + ').');
      } else {
        toast('📦 Restocker gagal belanja: modal tidak cukup!');
        $('#skip').hidden = cups(ms) > 0;
      }
      upd();
    }
  } else if (cups(ms) < 1 && ms.emp.restocker && canAffordOneCup(ms)) {
    startMidRestock();
  }

  // Patience & hazard timers
  const patDecay = X.restocking ? 15 : 100; // customers wait patiently while restocker delivers
  X.q.slice().forEach(c => {
    c.pat -= (c.isHazard ? 100 : patDecay);
    c.bar.style.width = Math.max(0, c.pat / c.p0 * 100) + '%';
    if (c.pat <= 0) {
      if (c.isHazard) resolveHazardFail(c);
      else { X.missed++; S.rep = clamp(S.rep - .5, 0, 100); SND.play('angry'); leave(c, 'Kelamaan, pergi dulu.'); }
    }
  });

  const m = 540 + Math.floor(X.t / DUR * 480);
  $('#clk').textContent = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  $('#prog').style.width = X.t / DUR * 100 + '%';
  $('#hRep').style.width = S.rep + '%';
  if (X.t % 2000 === 0) saveGame();
  if (X.t >= DUR) endSell();
}

/* ==================== BRANCH AUTO SIMULATION ==================== */
function branchDay(s) {
  if (s.emp.drinkmaker) drinkMakerOptimizeBase(s);
  const rng = storeRange(s), v = venueInfo(s);
  const n = Math.round(rnd(rng.lo, rng.hi) * .7);
  const o = { n: s.n, served: 0, rev: 0, lost: 0, wage: WAGE, restocks: 0 };

  for (let i = 0; i < n; i++) {
    const q = pickCustomerType(s), qty = rollQty(q, s);
    const c = {
      qs: q.qs * S.w.qs, qa: q.qa * S.w.qa, tol: q.tol,
      want: S.w.want <= 2 ? 0 : (wantNow(s) + (s.warm ? 0 : q.cold || 0)),
      max: Math.max(2000, Math.round((3500 + rnd(0, 5500) + S.w.bonus + v.maxBonus + (S.rep - 50) * 15 + (q.max || 0) + (S.ev && S.ev.maxd || 0)) / 500) * 500)
    };

    if (!s.emp.drinkmaker && s.price > c.max) continue;

    if (cups(s) < qty) {
      if (s.emp.restocker && canAffordOneCup(s)) {
        const res = autoRestock(s, 'midshift');
        if (res.bought) o.restocks++;
      }
    }
    const avail = cups(s);
    if (avail < 1) { o.lost++; continue; }
    const sellQty = Math.min(qty, avail);

    const plan = s.emp.drinkmaker ? drinkMakerServePlan(s, c, sellQty) : { r: s.r, price: s.price };
    ITEMS.forEach(it => s.stock[it.k] -= (it.k === 'gelas' ? 1 : plan.r[it.k]) * sellQty);
    if (s.warm) s.stock.es = Math.max(0, s.stock.es - Math.ceil(plan.r.es * .5) * sellQty);

    const sc = judge(plan.r, c, plan.price).score;
    let perPay = sc < 35 ? 0 : sc < 60 ? plan.price * .5 : sc >= 85 ? plan.price * (q.tip || 1.1) : plan.price;
    if (s.warm && S.w.want <= 2 && sc >= 60 && Math.random() < .65) perPay += plan.price * .25;
    perPay = Math.round(perPay / 100) * 100;
    const pay = perPay * sellQty;
    S.cash += pay;
    o.rev += pay;
    o.served += sellQty;
    S.rep = clamp(S.rep + (sc >= 85 ? .7 : sc >= 60 ? .2 : sc >= 35 ? -.5 : -1.5), 0, 100);
  }
  S.cash -= WAGE;
  return o;
}

/* ==================== END OF DAY & WAGE SETTLEMENT ==================== */
function endSell() {
  clearInterval(timer);
  SND.play('recap');
  if (X) X.q.slice().forEach(c => { if (!c.isHazard) X.missed++; c.el.remove(); });

  const br = S.stores.slice(1).map(branchDay);

  // Per-store ice melting overnight (only stores WITHOUT their own kulkas mini lose ice!)
  let lostEs = 0;
  S.stores.forEach(s => {
    if (!s.up.termos) {
      lostEs += s.stock.es;
      s.stock.es = 0;
    }
  });
  const lost = lostEs * 100;

  // Pay daily wages for all active hired employees across all stores; resign if unpaid!
  let empWagePaid = 0;
  const resigned = [];
  S.stores.forEach(s => {
    EMP.forEach(em => {
      if (s.emp[em.k]) {
        const wNow = getEmpWage(s, em.k);
        if (S.cash >= wNow) {
          S.cash -= wNow;
          empWagePaid += wNow;
        } else {
          s.emp[em.k] = false; // Auto-deactivate! Must re-hire when money is sufficient
          if (s.empWage) delete s.empWage[em.k];
          resigned.push({ store: s.n, name: em.n, e: em.e, wage: wNow, hire: em.hire });
        }
      }
    });
  });

  const top = Object.entries(X.tally).filter(([k]) => k !== 'pas').sort((a, b) => b[1] - a[1])[0];
  const prKey = X.pricey > (top ? top[1] : 0) ? ['pricey', X.pricey] : top;
  const totalRev = X.rev + br.reduce((a, o) => a + o.rev, 0);
  const profit = totalRev - br.reduce((a, o) => a + o.wage, 0) - S.spent - empWagePaid - X.hazardLossCash;
  const dr = S.rep - X.rep0;
  const broke = S.cash < 1000 && cups(mainStore()) < 1;

  // Wage raise demand mechanic when business is busy/profitable
  S.wageReq = null;
  if (!broke && S.day >= 2 && (X.served >= 10 || profit >= 20000 || totalRev >= 60000)) {
    const candidates = [];
    S.stores.forEach((s, si) => {
      EMP.forEach(em => {
        if (s.emp[em.k]) {
          const curW = getEmpWage(s, em.k);
          if (curW < em.wage * 2.5) candidates.push({ si, s, em, curW });
        }
      });
    });
    if (candidates.length && Math.random() < .45) {
      const pickC = pick(candidates);
      const bump = Math.max(2000, Math.round(pickC.curW * rnd(.25, .4) / 1000) * 1000);
      S.wageReq = {
        storeIdx: pickC.si,
        storeName: pickC.s.n,
        empKey: pickC.em.k,
        empName: pickC.em.n,
        empEmoji: pickC.em.e,
        hireCost: pickC.em.hire,
        curWage: pickC.curW,
        newWage: pickC.curW + bump,
        served: X.served,
        totalRev,
        resolved: false,
        outcome: ''
      };
    }
  }

  const rows = [
    ['Gelas terjual (Pusat)', X.served],
    ['Pembeli pergi', X.missed + X.pricey],
    ['Rasa pas', (X.tally.pas || 0) + ' gelas'],
    ['Pendapatan Pusat', rp(X.rev)],
    ['Belanja bahan hari ini', rp(S.spent)],
    ['Gaji karyawan spesialis', rp(empWagePaid)],
    ...(X.blockedHazards ? [['Gangguan dicegah Security', X.blockedHazards + '×']] : []),
    ...(X.hazardLossCash ? [['Uang dicuri maling', rp(X.hazardLossCash)]] : []),
    ['Laba bersih hari ini', '<b>' + rp(profit) + '</b>'],
    ['Es mencair semalam', lostEs + ' kubus (' + rp(lost) + ')'],
    ['Reputasi', (dr >= 0 ? 'naik ' : 'turun ') + Math.abs(dr).toFixed(1)]
  ].concat(br.map(o => [
    o.n,
    o.served + ' gelas, ' + rp(o.rev) + ' · kasir ' + rp(o.wage) +
    (o.restocks ? ' · ' + o.restocks + '× restock' : '') +
    (o.lost ? ' · ' + o.lost + ' kehabisan stok' : '')
  ]));

  $('#recap').innerHTML =
    '<h2>Lapak tutup, hari ' + S.day + '</h2>' +
    '<p class="hint">Hasil jualan hari ini.</p>' +
    rows.map(r => '<div class="rc"><span>' + r[0] + '</span><span>' + r[1] + '</span></div>').join('') +
    (resigned.length
      ? '<div class="tip warn"><b>⚠️ Karyawan Mengundurkan Diri!</b><br>' +
        resigned.map(r => r.e + ' <b>' + r.name + ' (' + r.store + ')</b> keluar karena gaji harian ' + rp(r.wage) + ' tidak terbayar. Status nonaktif — rekrut ulang seharga ' + rp(r.hire) + ' saat modal cukup.').join('<br>') +
        '</div>'
      : '') +
    '<div id="wageBox"></div>' +
    (prKey
      ? '<div class="tip">Keluhan terbanyak: ' + (prKey[0] === 'pricey' ? 'harga ketinggian' : LABEL[prKey[0]].replace(/[.!,].*/, '').toLowerCase()) + ' (' + prKey[1] + '×). ' + ADV[prKey[0]] + '</div>'
      : '<div class="tip">Tidak ada keluhan berarti. Rasanya konsisten pas!</div>') +
    (broke ? '<p><b>Modal habis dan stok kosong.</b> Mulai lagi dari awal dengan modal baru.</p>' : '');

  renderWageBox();
  setPhase('recap');
  if (broke) $('#go').textContent = 'Mulai dari awal';
}

function renderWageBox() {
  const box = document.getElementById('wageBox');
  if (!box) return;
  const wr = S.wageReq;
  if (!wr) { box.innerHTML = ''; return; }
  if (!wr.resolved) {
    box.innerHTML =
      '<div class="tip warn"><b>💼 Permintaan Kenaikan Gaji!</b><br>' +
      wr.empEmoji + ' <b>' + wr.empName + ' (' + wr.storeName + ')</b> melihat lapak ramai (' + wr.served + ' gelas, omzet ' + rp(wr.totalRev) + ') dan merasa gaji ' + rp(wr.curWage) + '/hari kurang sepadan. Dia meminta naik gaji menjadi <b>' + rp(wr.newWage) + '/hari</b>.' +
      '<div class="act" style="justify-content:flex-start;margin-top:8px">' +
      '<button class="btn sm on" data-wage="accept" type="button">✅ Setujui (' + rp(wr.newWage) + '/hari)</button>' +
      '<button class="btn sm danger" data-wage="reject" type="button">❌ Tolak (risiko resign)</button>' +
      '</div></div>';
  } else {
    box.innerHTML = '<div class="tip ' + (wr.resigned ? 'warn' : 'ok') + '">' + wr.outcome + '</div>';
  }
}

function resolveWageReq(accept) {
  const wr = S.wageReq;
  if (!wr || wr.resolved) return;
  const s = S.stores[wr.storeIdx];
  wr.resolved = true;
  if (accept) {
    if (s) { s.empWage = s.empWage || {}; s.empWage[wr.empKey] = wr.newWage; }
    wr.resigned = false;
    wr.outcome = '✅ Kamu menyetujui permintaan <b>' + wr.empName + ' (' + wr.storeName + ')</b>. Gaji barunya sekarang <b>' + rp(wr.newWage) + '/hari</b>.';
    SND.play('hire');
    toast('✅ Gaji ' + wr.empName + ' naik menjadi ' + rp(wr.newWage) + '/hari.');
  } else {
    // 55% chance worker resigns, 45% chance worker accepts & stays
    if (Math.random() < .55) {
      if (s) { s.emp[wr.empKey] = false; if (s.empWage) delete s.empWage[wr.empKey]; }
      wr.resigned = true;
      wr.outcome = '🚪 <b>' + wr.empName + ' (' + wr.storeName + ')</b> kecewa karena permintaannya ditolak dan memutuskan <b>mengundurkan diri</b>! Rekrut ulang seharga ' + rp(wr.hireCost) + ' jika diperlukan.';
      SND.play('fire');
      toast('🚪 ' + wr.empName + ' mengundurkan diri!');
    } else {
      wr.resigned = false;
      wr.outcome = '🤝 <b>' + wr.empName + ' (' + wr.storeName + ')</b> memahami kondisi toko dan memutuskan tetap bekerja dengan gaji lama (' + rp(wr.curWage) + '/hari).';
      SND.play('click');
      toast('🤝 ' + wr.empName + ' tetap bertahan dengan gaji lama.');
    }
  }
  renderWageBox();
  $('#go').disabled = false;
  $('#go').textContent = (S.cash < 1000 && cups(mainStore()) < 1) ? 'Mulai dari awal' : 'Belanja untuk besok';
  saveGame();
}

/* ==================== INPUT & INIT ==================== */
const act = b => {
  SND.unlock();
  const s = curStore();
  if (b.dataset.k) buy(b.dataset.k, +b.dataset.d);
  else if (b.id === 'pm') { s.price = Math.max(2000, s.price - 500); SND.play('click'); upd(); }
  else if (b.id === 'pp') { s.price = Math.min(18000, s.price + 500); SND.play('click'); upd(); }
};

let holdT = null, holdI = null;
const stopHold = () => { clearTimeout(holdT); clearInterval(holdI); };

document.addEventListener('pointerdown', e => {
  SND.unlock();
  const b = e.target.closest('#rows button,#pm,#pp');
  if (!b || b.disabled || e.button > 0) return;
  try { b.releasePointerCapture(e.pointerId); } catch (_) {}
  stopHold();
  act(b);
  const k = b.dataset.k, d = b.dataset.d, id = b.id;
  holdT = setTimeout(() => {
    holdI = setInterval(() => {
      const nb = id ? document.getElementById(id) : document.querySelector('#rows button[data-k="' + k + '"][data-d="' + d + '"]');
      if (nb && !nb.disabled) act(nb);
    }, 80);
  }, 400);
});
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, stopHold));
window.addEventListener('blur', stopHold);
document.addEventListener('click', e => { const b = e.target.closest('#rows button,#pm,#pp'); if (b && e.detail === 0) act(b); });
document.addEventListener('contextmenu', e => { if (e.target.closest('.act,.price')) e.preventDefault(); });

$('#sndBtn').onclick = () => { SND.toggleMute(); saveGame(); };
$('#resetBtn').onclick = () => {
  if (confirm('Mulai ulang dari Hari 1? Semua progres autosave akan dihapus.')) {
    clearInterval(timer);
    clearSave();
    fresh();
    toast('🔄 Permainan dimulai ulang.');
  }
};

window.addEventListener('beforeunload', saveGame);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(); });

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || data.v !== 1 || !data.S || !Array.isArray(data.S.stores) || !data.S.stores.length || !data.S.w) return false;
    S = data.S;
    S.cur = clamp(S.cur || 0, 0, S.stores.length - 1);
    S.stores.forEach(s => {
      s.up = s.up || {};
      s.emp = s.emp || {};
      s.empWage = s.empWage || {};
      s.warm = !!s.warm;
      s.stock = s.stock || { lemon: 0, gula: 0, es: 0, air: 0, gelas: 0 };
      s.r = s.r || { lemon: 1, gula: 4, es: 4, air: 3 };
    });
    tab = ['pasar', 'shop', 'staff'].includes(data.tab) ? data.tab : 'pasar';
    SND.setMuted(!!data.muted);
    syncSliders();
    renderFc();

    if (data.phase === 'sell' && data.X) {
      const dx = data.X;
      X = {
        t: dx.t || 0,
        arr: dx.arr || [],
        ai: dx.ai || 0,
        hazards: dx.hazards || [],
        hi: dx.hi || 0,
        q: [],
        rev: dx.rev || 0,
        served: dx.served || 0,
        missed: dx.missed || 0,
        pricey: dx.pricey || 0,
        tally: dx.tally || {},
        rep0: dx.rep0 ?? S.rep,
        restocking: dx.restocking || null,
        blockedHazards: dx.blockedHazards || 0,
        hazardLossCash: dx.hazardLossCash || 0,
        hazardMsgs: dx.hazardMsgs || []
      };
      $('#queue').innerHTML = '';
      $('#sold').textContent = X.served;
      $('#inc').textContent = rp(X.rev);
      $('#restockBanner').hidden = !X.restocking;
      if (X.restocking) $('#restockProg').style.width = Math.min(100, X.restocking.t / X.restocking.dur * 100) + '%';
      const ms = mainStore(), mv = venueInfo(ms), badges = [];
      $('#sell .awn span').textContent = mv.e + ' ' + mv.n + ' · Pusat';
      if (ms.emp.security) badges.push('👮 Security');
      if (ms.emp.restocker) badges.push('📦 Restocker');
      if (ms.emp.drinkmaker) badges.push('🥤 Drink Maker');
      if (ms.emp.ambassador) badges.push('🌟 Brand Ambassador');
      if (ms.warm && S.w.want <= 2) badges.push('♨️ Air Hangat');
      $('#sellStaffBadges').innerHTML = badges.map(x => '<span class="miniPill">' + x + '</span>').join('');
      (dx.q || []).forEach(item => {
        if (item.isHazard) {
          attachHazard({ type: item.type, isHazard: true, pat: item.pat, p0: item.p0 || 4000, done: false });
        } else {
          const q = QK.find(x => x.n === item.qn) || QK[0];
          attachCustomer({ q, qty: item.qty || 1, max: item.max, qs: item.qs, qa: item.qa, tol: item.tol, want: item.want, pat: item.pat, p0: item.p0, done: false, sayText: item.sayText || '“Es lemon satu!”' });
        }
      });
      setPhase('sell');
      const m = 540 + Math.floor(X.t / DUR * 480);
      $('#clk').textContent = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
      $('#prog').style.width = X.t / DUR * 100 + '%';
      clearInterval(timer);
      timer = setInterval(tick, 100);
    } else if (data.phase === 'recap' && data.recapHTML) {
      $('#recap').innerHTML = data.recapHTML;
      renderWageBox();
      setPhase('recap');
      if (S.cash < 1000 && cups(mainStore()) < 1) $('#go').textContent = 'Mulai dari awal';
    } else {
      setPhase('buy');
    }
    toast('💾 Melanjutkan progres Hari ' + S.day + '.');
    return true;
  } catch (_) {
    return false;
  }
}

$('#sliders').innerHTML = ITEMS.slice(0, 4).map(it =>
  '<label class="sl"><span>' + it.e + ' ' + it.n + '</span><input type="range" min="0" max="' + it.max + '" step="' + it.step + '" data-k="' + it.k + '" aria-label="' + it.n + ' per gelas"><output></output></label>'
).join('');

$('#sliders').addEventListener('input', e => {
  SND.unlock();
  curStore().r[e.target.dataset.k] = +e.target.value;
  upd();
});

$('#skip').onclick = () => {
  SND.unlock();
  X.missed += X.arr.length - X.ai;
  X.ai = X.arr.length;
  endSell();
};

$('#go').onclick = () => {
  SND.unlock();
  const p = document.body.dataset.phase;
  if (p === 'buy') startSell();
  else if (p === 'sell') endSell();
  else if (S.cash < 1000 && cups(mainStore()) < 1) { clearSave(); fresh(); }
  else newDay(true);
};

if (!loadGame()) fresh();