/**
 * Al-Kalam · Qur'an per kata pada halaman sebelah (mode hafalan).
 * Halaman aktif tetap Madani; halaman tidak aktif menampilkan kata Arab +
 * arti + transliterasi. Kata memakai .mw[data-v] agar sorotan metode 20x
 * dan klik-2x tetap bekerja.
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
    document.querySelectorAll('.scan-sheet-box.word-on').forEach((b) => {
      b.classList.remove('word-on', 'study-on');
      const sh = b.querySelector('.scan-sheet');
      if (sh) sh.style.visibility = '';
    });
    document.querySelectorAll('.study-panel').forEach((p) => p.remove());
  }

  async function buildHtml(pageInfo) {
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
    const boxes = [...document.querySelectorAll('.scan-sheet-box[data-sheet]')]
      .filter((b) => /^\d+$/.test(b.dataset.sheet || ''));
    if (boxes.length < 2) { clear(); return; }
    const active = Number(st.activePage || st.currentPage || 1);
    const target = boxes.find((b) => Number(b.dataset.sheet) !== active) || boxes[1];
    // isi per-kata mengikuti halaman AKTIF (ayat yang sedang dibaca),
    // ditampilkan pada lembar sebelah yang tidak aktif.
    const page = active;
    const key = `${page}`;
    if (key === lastKey && target.querySelector('.word-page')) return;
    let pages = [];
    try { pages = await window.AlKalam.DataManager.load('pageMap'); } catch { pages = []; }
    const info = pages.find((p) => Number(p.page) === page);
    if (!info) return;
    // bersihkan halaman lain
    boxes.forEach((b) => {
      if (b !== target) {
        b.classList.remove('word-on', 'study-on');
        const sh = b.querySelector('.scan-sheet');
        if (sh) sh.style.visibility = '';
        b.querySelectorAll('.word-page, .study-panel').forEach((e) => e.remove());
      }
    });
    target.classList.add('study-on', 'word-on');
    target.querySelectorAll('.study-panel').forEach((e) => e.remove());
    const sh = target.querySelector('.scan-sheet');
    if (sh) sh.style.visibility = 'hidden';
    let wp = target.querySelector('.word-page');
    if (!wp) {
      wp = document.createElement('div');
      wp.className = 'word-page';
      target.appendChild(wp);
    }
    wp.innerHTML = await buildHtml(info);
    // salin sorotan rentang (.mt-hl) dari mushaf ke halaman per-kata
    const hl = [...document.querySelectorAll('.scan-sheet .mw.mt-hl')].map((e) => e.dataset.v);
    if (hl.length) {
      const set = new Set(hl);
      wp.querySelectorAll('.wp-word').forEach((e) => { if (set.has(e.dataset.v)) e.classList.add('mt-hl'); });
    }
    lastKey = key;
    const cur = window.AlKalamStudy && window.AlKalamStudy.currentAyah ? window.AlKalamStudy.currentAyah() : null;
    focusAyah(cur || (info.verses && info.verses[0] ? `${info.verses[0].surah}:${info.verses[0].ayah}` : ''));
  }

  function ensureWord(vk, w) {
    const wp = document.querySelector('.word-page');
    if (!wp || !w) return;
    const list = wp.querySelectorAll(`.mw[data-v="${vk}"]`);
    const el = list[w - 1];
    if (!el) return;
    const wr = el.getBoundingClientRect();
    const pr = wp.getBoundingClientRect();
    if (wr.top < pr.top + 80 || wr.bottom > pr.bottom - 80) {
      const top = wp.scrollTop + (wr.top - pr.top) - wp.clientHeight / 2 + wr.height / 2;
      wp.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  }

  function focusAyah(vk) {
    const wp = document.querySelector('.word-page');
    if (!wp) return;
    const ayahs = [...wp.querySelectorAll('.wp-ayah')];
    if (!ayahs.length) return;
    const target = ayahs.find((a) => a.dataset.vk === vk) || ayahs[0];
    const changed = target.dataset.vk !== wp.dataset.focusVk;
    ayahs.forEach((a) => { a.style.display = a === target ? '' : 'none'; });
    if (changed) { wp.dataset.focusVk = target.dataset.vk; wp.scrollTop = 0; }
  }

  window.AlKalamWordPage = { apply, clear, focus: focusAyah };

  document.addEventListener('alkalam:activepage', () => apply());
  if (window.AlKalamMode) window.AlKalamMode.on(() => apply());
  document.addEventListener('DOMContentLoaded', () => apply());
  setInterval(() => {
    const wp = document.querySelector('.word-page');
    if (wp && window.AlKalamStudy && window.AlKalamStudy.currentAyah) {
      const vk = window.AlKalamStudy.currentAyah();
      const w = window.AlKalamStudy.currentWord ? window.AlKalamStudy.currentWord() : 0;
      if (vk) {
        ensureWord(vk, w);
        const cur = wp.querySelector('.wp-ayah[data-vk="' + vk + '"]');
        if (cur && cur.style.display === 'none') focusAyah(vk);
      }
    }
  }, 300);

  setInterval(() => {
    const st = state();
    if (st && st.pageView === 'perkata' && window.AlKalamMode && window.AlKalamMode.get() === 'hafal'
      && st.currentView === 'mushaf' && !document.querySelector('.word-page')) apply();
  }, 900);
})();
