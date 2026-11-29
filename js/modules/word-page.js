/**
 * Al-Kalam · Tampilan Qur'an per kata (mode hafalan)
 * Menampilkan halaman aktif sebagai deretan kata: Arab + arti + transliterasi.
 * Font memakai font mushaf (Amiri/QUL) dan tetap mendukung sorotan metode 20x
 * karena kata memakai kelas .mw[data-v] seperti halaman mushaf.
 */
(function () {
  let lastKey = '';
  const trCache = new Map();

  function state() { return window.AlKalam && window.AlKalam.state; }

  async function localized(vk, lang) {
    if (!lang || lang === 'en') return null;
    const key = `${lang}:${vk}`;
    if (trCache.has(key)) return trCache.get(key);
    try {
      const url = `https://api.qurancdn.com/api/qdc/verses/by_key/${vk}?words=true&word_fields=text_uthmani,translation&word_translation_language=${lang}`;
      const res = await fetch(url);
      const data = await res.json();
      const map = {};
      ((data.verse && data.verse.words) || []).forEach((w, i) => {
        map[w.position || i + 1] = (w.translation && w.translation.text) || '';
      });
      trCache.set(key, map);
      return map;
    } catch { trCache.set(key, {}); return {}; }
  }

  function clear() {
    lastKey = '';
    document.querySelectorAll('.word-page').forEach((e) => e.remove());
    document.querySelectorAll('.scan-sheet-box[data-sheet]').forEach((b) => { b.style.display = ''; });
    document.querySelectorAll('.scan-sheet-box.study-on').forEach((b) => b.classList.remove('study-on'));
    document.querySelectorAll('.study-panel').forEach((p) => p.remove());
    const host = document.getElementById('mushafContainer');
    if (host) host.classList.remove('word-mode');
  }

  async function buildHtml(pageInfo) {
    const st = state();
    const lang = window.AlKalam && window.AlKalam.wordTranslationLang ? window.AlKalam.wordTranslationLang() : 'en';
    const { DataManager } = window.AlKalam;
    let words = {};
    try { words = await DataManager.load('words'); } catch { words = {}; }
    const verses = (pageInfo.verses || []).filter((v) => (words[`${v.surah}:${v.ayah}`] || []).length);
    const maps = await Promise.all(verses.map((v) => localized(`${v.surah}:${v.ayah}`, lang)));
    const parts = [];
    for (let vi = 0; vi < verses.length; vi++) {
      const v = verses[vi];
      const vk = `${v.surah}:${v.ayah}`;
      const list = words[vk] || [];
      if (!list.length) continue;
      const map = maps[vi] || null;
      let translit = list.map((w) => w.tl || '').filter(Boolean).join(' ');
      if (lang === 'id') {
        try { const t = await DataManager.getTranslation(vk, 'translit_id'); if (t) translit = t; } catch {}
      }
      const chips = list.map((w, i) => {
        const mean = (map && map[i + 1]) || w.tr || '';
        return `<span class="mw wp-word" data-v="${vk}" data-w="${i + 1}">
          <span class="wp-ar" dir="rtl">${w.ar || ''}</span>
          <span class="wp-mn">${mean}</span>
        </span>`;
      }).join('');
      parts.push(`<div class="wp-ayah" data-vk="${vk}">
        <div class="wp-head"><b>Ayat ${vk}</b></div>
        <div class="wp-tr" dir="ltr">${translit}</div>
        <div class="wp-words" dir="rtl">${chips}</div>
      </div>`);
    }
    return `<div class="wp-page"><div class="wp-title">Halaman ${pageInfo.page} · Qur'an per kata</div>${parts.join('') || '<div class="wp-empty">Data kata belum tersedia.</div>'}</div>`;
  }

  async function apply() {
    const st = state();
    if (!st || !window.AlKalamMode) return;
    const on = window.AlKalamMode.get() === 'hafal' && st.currentView === 'mushaf' && st.pageView === 'perkata';
    if (!on) { clear(); return; }
    const page = Number(st.activePage || st.currentPage || 1);
    const key = `${page}`;
    if (key === lastKey && document.querySelector('.word-page')) return;
    let pages = [];
    try { pages = await window.AlKalam.DataManager.load('pageMap'); } catch { pages = []; }
    const info = pages.find((p) => Number(p.page) === page);
    if (!info) return;
    const host = document.getElementById('mushafContainer');
    if (!host) return;
    host.querySelectorAll('.scan-sheet-box[data-sheet]').forEach((b) => { b.style.display = 'none'; });
    host.querySelectorAll('.study-panel').forEach((p) => p.remove());
    document.querySelectorAll('.scan-sheet-box.study-on').forEach((b) => b.classList.remove('study-on'));
    let wp = host.querySelector('.word-page');
    if (!wp) {
      wp = document.createElement('div');
      wp.className = 'word-page';
      host.appendChild(wp);
    }
    wp.innerHTML = await buildHtml(info);
    host.classList.add('word-mode');
    lastKey = key;
  }

  window.AlKalamWordPage = { apply, clear };

  document.addEventListener('alkalam:activepage', () => apply());
  if (window.AlKalamMode) window.AlKalamMode.on(() => apply());
  document.addEventListener('DOMContentLoaded', () => apply());
  setInterval(() => {
    const st = state();
    if (st && st.pageView === 'perkata' && window.AlKalamMode && window.AlKalamMode.get() === 'hafal'
      && st.currentView === 'mushaf' && !document.querySelector('.word-page')) apply();
  }, 900);
})();
