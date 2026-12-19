/* ===== IKON =====
   Semua ikon navigasi dibuat di sini sebagai SVG (tidak perlu file gambar).
   Pakai: MG.icon('home') -> string SVG. Warna mengikuti warna teks (currentColor). */
window.MG = window.MG || {};

(function () {
  const PATHS = {
    home:   '<path d="M3 11.5 12 4l9 7.5V21h-6v-6H9v6H3z"/>',
    recent: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    top:    '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1.5A3.5 3.5 0 0 0 7.5 11M16 6h4v1.5A3.5 3.5 0 0 1 16.5 11M12 13v4M8 21h8M10 17h4"/>',
    new:    '<path d="M12 3l2.2 6.3L21 12l-6.8 2.7L12 21l-2.2-6.3L3 12l6.8-2.7z"/>',
    update: '<path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5"/>',
    genre:  '<rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/>',
    chev:   '<path d="M12 6l-6 6 6 6M19 6l-6 6 6 6"/>',
    prev:   '<path d="M15 5l-7 7 7 7"/>',
    next:   '<path d="M9 5l7 7-7 7"/>'
  };

  MG.icon = function (name) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (PATHS[name] || '') + '</svg>';
  };
})();
