/**
 * Al-Kalam · Qur'an per kata (mode hafalan).
 * Logika sinkron MENGIKUTI MUSHAF: ayat yang ditampilkan ditentukan dari
 * kelas .mt-word / .mt-hl pada lembar mushaf (sumber kebenaran yang sama
 * dengan pemutar metode), bukan dari state panel.
 */
(function () {
  let currentPage = 0;
  let pagesCache = null;
  const trCache = new Map();

  function state() { return window.AlKalam && window.AlKalam.state; }

  async function getPages() {
    if (!pagesCache) {
      try { pagesCache = await window.AlKalam.DataManager.load('pageMap'); } catch { pagesCache = []; }
    }
    return pagesCache;
  }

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
    currentPage = 0;
    document.querySelectorAll('.word-page').forEach((e) => e.remove());
    document.querySelectorAll('.scan-sheet-box.word-hidden').forEach((b) => {
      b.style.display = '';
      b.classList.remove('word-hidden');
    });
    document.querySelectorAll('.study-panel').forEach((p) => p.remove());
    const host = document.getElementById('mushafContainer');
    if (host) host.classList.remove('word-mode');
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
    const zoom = Math.round((Number(state().wpZoom) || 1.2) * 100);
    const style = state().wpStyle === 'kartu' ? 'kartu' : 'polos';
    return `<div class="wp-page style-${style}" style="--wp-scale:${(Number(state().wpZoom) || 1.2)}">
      <div class="wp-bar"><span class="wp-title">Halaman ${pageInfo.page} · Qur'an per kata</span>
        <span class="wp-controls">
          <span class="wp-style"><button type="button" data-wp-style="polos" class="${style === 'polos' ? 'on' : ''}">Polos</button><button type="button" data-wp-style="kartu" class="${style === 'kartu' ? 'on' : ''}">Kartu</button></span>
          <span class="wp-zoom"><button type="button" data-wp-zoom="-1" aria-label="Perkecil">A−</button>
          <b>${zoom}%</b><button type="button" data-wp-zoom="1" aria-label="Perbesar">A+</button></span>
        </span>
      </div>${parts.join('') || '<div class="wp-empty">Data kata belum tersedia.</div>'}</div>`;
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

  async function renderForPage(page, focusVk) {
    const info = (await getPages()).find((p) => Number(p.page) === page);
    if (!info) return;
    const host = document.getElementById('mushafContainer');
    if (!host) return;
    host.querySelectorAll('.scan-sheet-box[data-sheet]').forEach((b) => {
      b.classList.add('word-hidden');
      b.style.display = 'none';
    });
    host.querySelectorAll('.study-panel').forEach((e) => e.remove());
    let wp = host.querySelector('.word-page');
    if (!wp) {
      wp = document.createElement('div');
      wp.className = 'word-page';
      host.appendChild(wp);
    }
    wp.innerHTML = await buildHtml(info);
    host.classList.add('word-mode');
    currentPage = Number(page);
    const target = focusVk || (info.verses && info.verses[0] ? `${info.verses[0].surah}:${info.verses[0].ayah}` : '');
    focusAyah(target);
    applyZoom();
    applyStyle();
  }

  function applyZoom() {
    const wp = document.querySelector('.word-page');
    if (!wp) return;
    const z = Math.min(2.2, Math.max(0.8, Number(state().wpZoom) || 1.2));
    wp.style.setProperty('--wp-scale', z);
    wp.querySelectorAll('.wp-word .wp-ar').forEach((e) => { e.style.fontSize = `${(34 * z).toFixed(1)}px`; });
    wp.querySelectorAll('.wp-word .wp-mn').forEach((e) => { e.style.fontSize = `${(11.5 * z).toFixed(1)}px`; });
    wp.querySelectorAll('.wp-tr').forEach((e) => { e.style.fontSize = `${(12.8 * z).toFixed(1)}px`; });
    const lab = wp.querySelector('.wp-zoom b');
    if (lab) lab.textContent = `${Math.round(z * 100)}%`;
  }

  async function apply() {
    const st = state();
    if (!st || !window.AlKalamMode) return;
    const on = window.AlKalamMode.get() === 'hafal' && st.currentView === 'mushaf' && st.pageView === 'perkata';
    if (!on) { clear(); return; }
    const page = Number(st.activePage || st.currentPage || 1);
    if (page !== currentPage || !document.querySelector('.word-page')) await renderForPage(page, null);
  }

  function audioAyah() {
    const A = window.AlKalamMethodPlayer && window.AlKalamMethodPlayer.audio && window.AlKalamMethodPlayer.audio();
    const si = window.AlKalamMethodPlayer && window.AlKalamMethodPlayer.stepInfo && window.AlKalamMethodPlayer.stepInfo();
    if (!A || !si || !A.src || A.paused) return null;
    const q = state().qul && state().qul.verses;
    if (!q) return null;
    const t = A.currentTime * 1000;
    for (let a = si.from; a <= si.to; a++) {
      const vk = `${si.surah}:${a}`;
      const x = q[vk];
      if (x && t >= x.f - 150 && t <= x.t + 250) return vk;
    }
    return null;
  }

  /** Sinkron utama: ikuti persis kelas sorotan di lembar mushaf. */
  async function syncFromMushaf() {
    const st = state();
    if (!st || !window.AlKalamMode || window.AlKalamMode.get() !== 'hafal' || st.pageView !== 'perkata') return;
    const byAudio = audioAyah();
    const el = byAudio ? null : (document.querySelector('.scan-sheet .mw.mt-word') || document.querySelector('.scan-sheet .mw.mt-hl'));
    const vk = byAudio || (el && el.dataset.v);
    if (!vk) return;
    const wp = document.querySelector('.word-page');
    if (wp && wp.querySelector(`.wp-ayah[data-vk="${vk}"]`)) { focusAyah(vk); return; }
    const pages = await getPages();
    const info = pages.find((p) => (p.verses || []).some((v) => `${v.surah}:${v.ayah}` === vk));
    if (info && Number(info.page) !== currentPage) await renderForPage(Number(info.page), vk);
  }

  function applyStyle() {
    const wp = document.querySelector('.word-page');
    if (!wp) return;
    const st = state();
    const style = st.wpStyle === 'kartu' ? 'kartu' : 'polos';
    wp.classList.remove('style-polos', 'style-kartu');
    wp.classList.add(`style-${style}`);
    wp.querySelectorAll('[data-wp-style]').forEach((b) => b.classList.toggle('on', b.dataset.wpStyle === style));
  }

  document.addEventListener('click', (e) => {
    const sb = e.target.closest('[data-wp-style]');
    if (sb) {
      const st = state();
      if (st) { st.wpStyle = sb.dataset.wpStyle === 'kartu' ? 'kartu' : 'polos'; try { window.AlKalam.saveSettings && window.AlKalam.saveSettings(); } catch {} }
      applyStyle();
      return;
    }
    const b = e.target.closest('[data-wp-zoom]');
    if (!b) return;
    const st = state();
    if (!st) return;
    const dir = Number(b.dataset.wpZoom) || 0;
    st.wpZoom = Math.min(2.2, Math.max(0.8, (Number(st.wpZoom) || 1.2) + dir * 0.1));
    try { window.AlKalam.saveSettings && window.AlKalam.saveSettings(); } catch {}
    applyZoom();
  });

  document.addEventListener('alkalam:method-word', (e) => {
    const d = e.detail || {};
    if (d.vk) { focusAyah(d.vk); ensureWord(d.vk, d.w); }
  });
  document.addEventListener('alkalam:method-step', (e) => {
    const d = e.detail || {};
    if (d.surah) focusAyah(`${d.surah}:${d.from}`);
  });

  window.AlKalamWordPage = { apply, clear, focus: focusAyah, ensureWord, sync: syncFromMushaf };

  document.addEventListener('alkalam:activepage', () => apply());
  if (window.AlKalamMode) window.AlKalamMode.on(() => apply());
  document.addEventListener('DOMContentLoaded', () => apply());
  setInterval(syncFromMushaf, 150);
  setInterval(() => {
    const st = state();
    if (st && st.pageView === 'perkata' && window.AlKalamMode && window.AlKalamMode.get() === 'hafal'
      && st.currentView === 'mushaf' && !document.querySelector('.word-page')) apply();
  }, 900);
})();
