/* ===== PENYIMPANAN (localStorage) =====
   - Recently Played : daftar id game yang terakhir diklik (terbaru di depan)
   - Status navigasi : terbuka / tertutup
   Semua dibungkus try/catch supaya situs tetap jalan bila penyimpanan diblokir. */
window.MG = window.MG || {};

MG.store = (function () {
  const K_RECENT = 'minigames.recent.v1';
  const K_NAV = 'minigames.nav.v1';
  const MAX = 12;

  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* diabaikan */ } };

  return {
    recent() {
      const v = read(K_RECENT);
      return Array.isArray(v) ? v : [];
    },
    push(id) {
      const list = this.recent().filter((x) => x !== id);
      list.unshift(id);
      write(K_RECENT, list.slice(0, MAX));
    },
    clearRecent() { write(K_RECENT, []); },
    navClosed() { return read(K_NAV) === 'closed'; },
    setNavClosed(closed) { write(K_NAV, closed ? 'closed' : 'open'); }
  };
})();
