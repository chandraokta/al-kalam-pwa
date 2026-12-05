/** Penyimpanan lokal Al-Kalam — satu tempat, prefix konsisten. */
(function () {
  const PREFIX = 'alkalam_';
  function key(k) { return k.startsWith(PREFIX) ? k : PREFIX + k; }
  const Storage = {
    get(k, fallback = null) {
      try {
        const raw = localStorage.getItem(key(k));
        if (raw == null) return fallback;
        try { return JSON.parse(raw); } catch { return raw; }
      } catch { return fallback; }
    },
    set(k, value) {
      try { localStorage.setItem(key(k), typeof value === 'string' ? value : JSON.stringify(value)); return true; }
      catch { return false; }
    },
    remove(k) { try { localStorage.removeItem(key(k)); } catch { /* abaikan */ } },
    rawGet(k) { try { return localStorage.getItem(key(k)); } catch { return null; } },
  };
  window.AlKalamStorage = Storage;
})();
