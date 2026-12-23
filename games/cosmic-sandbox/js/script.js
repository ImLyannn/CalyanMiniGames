(() => {
  'use strict';

  const LOADING_DURATION = 3000;
  const DOT_INTERVAL = 450;
  const MAX_PARTICLES = 40;

  const $ = (id) => document.getElementById(id);
  const els = {
    orrery: $('orrery'),
    layer: $('particleLayer'),
    mainMenu: $('mainMenu'),
    modeMenu: $('modeMenu'),
    btnPlay: $('btnPlay'),
    btnSettings: $('btnSettings'),
    btnExit: $('btnExit'),
    btnBack: $('btnBack'),
    btnSoon: $('btnSoon'),
    linkSolar: $('linkSolar'),
    mainMessage: $('mainMessage'),
    modeMessage: $('modeMessage'),
    loading: $('loading'),
    dots: $('loadingDots')
  };

  if (Object.values(els).some((el) => !el)) {
    console.warn('Cosmic Sandbox: elemen DOM tidak lengkap.');
    return;
  }

  const state = { loading: false, dotTimer: null, loadTimer: null, dotCount: 1, messageTimers: new WeakMap() };
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Latar: orrery tata surya ---------- */
  const BODIES = [
    { name: 'Mercury', r: 0.07, w: 1.9, size: 2.0, color: '#a5adbb' },
    { name: 'Venus', r: 0.10, w: 1.4, size: 3.0, color: '#d9b98a' },
    { name: 'Earth', r: 0.135, w: 1.1, size: 3.2, color: '#5fa8ff' },
    { name: 'Mars', r: 0.175, w: 0.9, size: 2.8, color: '#e2724a' },
    { name: 'Jupiter', r: 0.285, w: 0.5, size: 5.5, color: '#d8b48c', au: '5.20' },
    { name: 'Saturn', r: 0.385, w: 0.36, size: 5, color: '#e6cf99', au: '9.58', ring: true },
    { name: 'Uranus', r: 0.5, w: 0.25, size: 4, color: '#7fd6e0', au: '19.22' },
    { name: 'Neptune', r: 0.64, w: 0.19, size: 4, color: '#4a7bf0', au: '30.05' },
    { name: 'Pluto', r: 0.78, w: 0.14, size: 2.4, color: '#c79a7a', au: '39.48' }
  ];

  function initOrrery() {
    const canvas = els.orrery;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const TAU = Math.PI * 2;
    const SANS = '"Segoe UI", system-ui, sans-serif';
    const stars = Array.from({ length: 170 }, () => ({
      x: Math.random(), y: Math.random(), s: 0.6 + Math.random(), a: 0.2 + Math.random() * 0.6
    }));
    const belt = Array.from({ length: 240 }, () => ({
      r: 0.205 + Math.random() * 0.04, a: Math.random() * TAU, s: 0.5 + Math.random() * 0.9
    }));
    const view = { tr: 0, tt: 0, cosR: 1, sinR: 0, cosT: 1, sinT: 0 };
    const mouse = { x: 0, y: 0 };
    let W = 0, H = 0, R = 0, D = 0, cx = 0, cy = 0, raf = null, lastT = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      R = Math.max(W, H) * 0.62; D = R * 2.4; cx = W / 2; cy = H * 0.56;
      if (!raf) draw(lastT);
    }

    function updateView(t) {
      view.tr += (mouse.x * 0.05 - view.tr) * 0.06;
      view.tt += (mouse.y * 0.035 - view.tt) * 0.06;
      const rot = -0.38 + view.tr + (reduceMotion ? 0 : Math.sin(t * 0.03) * 0.07);
      const tilt = 1.0 + view.tt;
      view.cosR = Math.cos(rot); view.sinR = Math.sin(rot);
      view.cosT = Math.cos(tilt); view.sinT = Math.sin(tilt);
    }

    function project(x, y) {
      const rx = x * view.cosR - y * view.sinR;
      const ry = x * view.sinR + y * view.cosR;
      const f = D / (D - ry * view.sinT);
      return { x: cx + rx * f, y: cy + ry * view.cosT * f, f };
    }

    function drawGrid() {
      const G = R * 1.1, step = R * 0.11, n = Math.ceil(G / step);
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * TAU, p = project(Math.cos(a) * G, Math.sin(a) * G);
        if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.clip();
      ctx.beginPath();
      for (let i = -n; i <= n; i++) {
        const v = i * step;
        let a = project(-G, v), b = project(G, v);
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        a = project(v, -G); b = project(v, G);
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      }
      ctx.strokeStyle = 'rgba(70, 130, 210, 0.11)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    function drawOrbits() {
      ctx.beginPath();
      for (const b of BODIES) {
        const rr = b.r * R;
        for (let i = 0; i <= 120; i++) {
          const a = (i / 120) * TAU, p = project(Math.cos(a) * rr, Math.sin(a) * rr);
          if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
        }
      }
      ctx.strokeStyle = 'rgba(100, 155, 235, 0.24)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = '10px ui-monospace, Consolas, monospace';
      ctx.fillStyle = 'rgba(150, 178, 220, 0.6)';
      for (const b of BODIES) {
        if (!b.au) continue;
        const p = project(b.r * R, 0);
        ctx.fillText(`${b.au} AU`, p.x + 6, p.y - 5);
      }
    }

    function drawSun() {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 34);
      g.addColorStop(0, 'rgba(255, 205, 120, 0.95)');
      g.addColorStop(0.25, 'rgba(255, 150, 60, 0.5)');
      g.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, 34, 0, TAU); ctx.fill();
    }

    function drawBelt(t) {
      ctx.fillStyle = 'rgba(190, 200, 220, 0.55)';
      for (const d of belt) {
        const a = d.a + t * 0.05, p = project(Math.cos(a) * d.r * R, Math.sin(a) * d.r * R);
        ctx.fillRect(p.x, p.y, d.s * p.f, d.s * p.f);
      }
    }

    function drawPlanets(t) {
      const k = Math.max(0.8, Math.min(1.5, R / 800));
      const showInner = W >= 700;
      const list = BODIES.map((b, i) => {
        const a = i * 1.9 + t * b.w * 0.16;
        return { b, i, p: project(Math.cos(a) * b.r * R, Math.sin(a) * b.r * R) };
      }).sort((u, v) => u.p.y - v.p.y);

      ctx.font = `11px ${SANS}`;
      for (const { b, i, p } of list) {
        const s = b.size * k * p.f;
        if (b.ring) {
          ctx.beginPath(); ctx.ellipse(p.x, p.y, s * 2.1, s * 0.75, -0.25, 0, TAU);
          ctx.strokeStyle = 'rgba(230, 210, 160, 0.55)'; ctx.lineWidth = 1; ctx.stroke();
        }
        ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, TAU);
        ctx.fillStyle = b.color; ctx.fill();
        if (showInner || i >= 4) {
          ctx.fillStyle = 'rgba(235, 242, 252, 0.88)';
          ctx.fillText(b.name, p.x + s + 5, p.y - s - 3);
        }
      }
    }

    function draw(t) {
      lastT = t;
      updateView(t);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#cfe0ff';
      for (const s of stars) { ctx.globalAlpha = s.a; ctx.fillRect(s.x * W, s.y * H, s.s, s.s); }
      ctx.globalAlpha = 1;
      drawGrid();
      drawOrbits();
      drawSun();
      drawBelt(t);
      drawPlanets(t);
    }

    function frame(ts) {
      draw(ts / 1000);
      raf = requestAnimationFrame(frame);
    }
    function start() { if (!raf && !reduceMotion) raf = requestAnimationFrame(frame); }
    function stop() { if (raf) { cancelAnimationFrame(raf); raf = null; } }

    window.addEventListener('resize', () => requestAnimationFrame(resize));
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    if (!reduceMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      window.addEventListener('pointermove', (e) => {
        mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
        mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
      }, { passive: true });
    }

    resize();
    start();
  }

  /* ---------- Pesan kecil ---------- */
  function showMessage(el, text, duration = 2600) {
    clearTimeout(state.messageTimers.get(el));
    el.textContent = text;
    state.messageTimers.set(el, setTimeout(() => { el.textContent = ''; }, duration));
  }

  /* ---------- Navigasi panel ---------- */
  function setPanel(panel, active) {
    panel.classList.toggle('is-active', active);
    panel.toggleAttribute('inert', !active);
    panel.setAttribute('aria-hidden', String(!active));
  }

  function openModeMenu() {
    setPanel(els.mainMenu, false);
    setPanel(els.modeMenu, true);
    els.btnPlay.setAttribute('aria-expanded', 'true');
    els.linkSolar.focus({ preventScroll: true });
  }

  function backToMain() {
    if (state.loading) return;
    setPanel(els.modeMenu, false);
    setPanel(els.mainMenu, true);
    els.btnPlay.setAttribute('aria-expanded', 'false');
    els.modeMessage.textContent = '';
    els.btnPlay.focus({ preventScroll: true });
  }

  /* ---------- Loading SolarSystem ---------- */
  function updateDots() {
    els.dots.textContent = '.'.repeat(state.dotCount);
    state.dotCount = state.dotCount === 3 ? 1 : state.dotCount + 1;
  }

  function startSolarLoading(event) {
    event.preventDefault();
    if (state.loading) return;
    state.loading = true;

    els.linkSolar.classList.add('is-locked');
    els.linkSolar.setAttribute('aria-disabled', 'true');
    els.btnSoon.disabled = true;
    els.btnBack.disabled = true;

    state.dotCount = 1;
    updateDots();
    els.loading.style.setProperty('--dur', `${LOADING_DURATION}ms`);
    els.loading.classList.add('is-visible');
    els.loading.setAttribute('aria-hidden', 'false');

    clearInterval(state.dotTimer);
    clearTimeout(state.loadTimer);
    state.dotTimer = setInterval(updateDots, DOT_INTERVAL);
    state.loadTimer = setTimeout(finishLoading, LOADING_DURATION);
  }

  function finishLoading() {
    clearInterval(state.dotTimer);
    clearTimeout(state.loadTimer);
    state.dotTimer = state.loadTimer = null;
    showMessage(els.modeMessage, 'Game destination has not been set.');
    const target = (els.linkSolar.getAttribute('href') || '').trim();
    if (target) {
      window.location.href = target;
      return;
    }
    resetLoading();
    showMessage(els.modeMessage, 'Tujuan game belum diisi.');
  }

  function resetLoading() {
    els.loading.classList.remove('is-visible');
    els.loading.setAttribute('aria-hidden', 'true');
    els.linkSolar.classList.remove('is-locked');
    els.linkSolar.removeAttribute('aria-disabled');
    els.btnSoon.disabled = false;
    els.btnBack.disabled = false;
    state.loading = false;
    els.linkSolar.focus({ preventScroll: true });
  }

  /* ---------- Mode lain ---------- */
  function handleComingSoon() {
    if (state.loading) return;
    showMessage(els.modeMessage, 'This mode is not available yet.');
  }
  function handleSettings() { showMessage(els.mainMessage, 'Settings are not available yet.'); }
  function handleExit() { showMessage(els.mainMessage, ''); }

  /* ---------- Partikel klik ---------- */
  function spawnParticles(x, y, count = 8) {
    if (reduceMotion) return;
    const total = Math.min(count, Math.max(MAX_PARTICLES - els.layer.childElementCount, 0));
    for (let i = 0; i < total; i++) {
      const p = document.createElement('span');
      const angle = Math.random() * Math.PI * 2;
      const dist = 18 + Math.random() * 28;
      p.className = 'particle';
      p.style.cssText =
        `left:${x}px;top:${y}px;--size:${(2 + Math.random() * 2).toFixed(1)}px;` +
        `--dx:${(Math.cos(angle) * dist).toFixed(1)}px;--dy:${(Math.sin(angle) * dist).toFixed(1)}px`;
      p.addEventListener('animationend', () => p.remove(), { once: true });
      els.layer.appendChild(p);
    }
  }

  function handleParticleClick(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    spawnParticles(event.clientX || rect.left + rect.width / 2, event.clientY || rect.top + rect.height / 2);
  }

  /* ---------- Inisialisasi ---------- */
  function init() {
    initOrrery();

    els.btnPlay.addEventListener('click', openModeMenu);
    els.btnSettings.addEventListener('click', handleSettings);
    els.btnExit.addEventListener('click', handleExit);
    els.btnBack.addEventListener('click', backToMain);
    els.btnSoon.addEventListener('click', handleComingSoon);
    els.linkSolar.addEventListener('click', startSolarLoading);

    [els.btnPlay, els.btnSettings, els.btnExit, els.btnSoon, els.linkSolar, els.btnBack]
      .forEach((el) => el.addEventListener('click', handleParticleClick));

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && els.modeMenu.classList.contains('is-active')) backToMain();
    });
  }

  init();
})();