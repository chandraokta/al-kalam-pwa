/** Skala font halaman mushaf — satu sumber aturan. */
(function () {
  const S = {
    MIN: 0.7, MAX: 2.6, STEP: 0.1,
    clamp(n) { return Math.min(S.MAX, Math.max(S.MIN, Number(n) || 1)); },
    adjust(current, dir) { return S.clamp((Number(current) || 1) + (Number(dir) || 0) * S.STEP); },
    apply(sheet, zoom) {
      if (!sheet) return;
      sheet.style.setProperty('--page-scale', String(S.clamp(zoom)));
    },
    label(zoom) { return `${Math.round(S.clamp(zoom) * 100)}%`; },
  };
  window.AlKalamPageScale = S;
})();
