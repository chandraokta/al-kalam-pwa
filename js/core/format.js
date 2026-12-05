/** Utilitas format & angka. */
(function () {
  const F = {
    clamp(n, min, max) { return Math.min(max, Math.max(min, Number(n) || 0)); },
    pad2(n) { return String(Math.floor(Math.abs(n))).padStart(2, '0'); },
    clock(ms) {
      const s = Math.max(0, Math.floor(Number(ms) / 1000));
      return `${F.pad2(s / 60)}:${F.pad2(s % 60)}`;
    },
    pct(n) { return `${Math.round((Number(n) || 0) * 100)}%`; },
    esc(s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
      ));
    },
  };
  window.AlKalamFormat = F;
})();
