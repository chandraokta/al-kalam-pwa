/**
 * Al-Kalam · halaman per-kata di samping mushaf (mode hafalan).
 * Halaman aktif tetap Madani; lembar sebelah menampilkan per-kata halaman
 * yang sama (semua ayat, bisa digulir) dan mengikuti ayat yang dibaca.
 * Sinkron: waktu audio + timing QUL (cadangan: kelas .mt-word/.mt-hl).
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
    document.querySelectorAll('.scan-sheet-box.word-on').forEach((b) => {
      b.classList.remove('word-on', 'study-on');
      const sh = b.querySelector('.scan-sheet');
      if (sh) sh.style.visibility = '';
    });
    document.querySelectorAll('.study-panel').forEach((p) => p.remove());
  }

  function zoom() { return Math.min(2.2, Math.max(0.8, Number(state().wpZoom) || 1.2)); }

  function controlsHtml(page) {
    const z = Math.round(zoom() * 100);
    return `<div class="wp-bar"><span class="wp-title">Halaman ${page} · Qur'an per kata</span>
      <span class="wp-controls"><span class="wp-zoom"><button type="button" data-wp-zoom="-1" aria-label="Perkecil">A−</button><b>${z}%</b><button type="button" data-wp-zoom="1" aria-label="Perbesar">A+</button></span></span></div>`;
  }

  async function buildHtml(pageInfo) {
    const lang = window.AlKalam.wordTranslationLang ? window.AlKalam.wordTranslationLang() : 'en';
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
        return `<span class="mw wp-word" data-v="${vk}" data-w="${i + 1}" data-tl="${(w.tl || '').replace(/"/g, '&quot;')}">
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
    return `<div class="wp-page"><div class="wp-title-row">${controlsHtml(pageInfo.page)}</div>${parts.join('') || '<div class="wp-empty">Data kata belum tersedia.</div>'}</div>`;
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
    if (target.dataset.vk !== wp.dataset.focusVk) {
      wp.dataset.focusVk = target.dataset.vk;
      const top = target.offsetTop - 12;
      wp.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  }

  function applyZoom() {
    const wp = document.querySelector('.word-page');
    if (!wp) return;
    const z = zoom();
    wp.style.setProperty('--wp-scale', z);
    wp.querySelectorAll('.wp-word .wp-ar').forEach((e) => { e.style.fontSize = `${(30 * z).toFixed(1)}px`; });
    wp.querySelectorAll('.wp-word .wp-mn').forEach((e) => { e.style.fontSize = `${(10.5 * z).toFixed(1)}px`; });
    wp.querySelectorAll('.wp-tr').forEach((e) => { e.style.fontSize = `${(12 * z).toFixed(1)}px`; });
    const lab = wp.querySelector('.wp-zoom b');
    if (lab) lab.textContent = `${Math.round(z * 100)}%`;
  }

  function guardPageClicks(wp) {
    if (!wp || wp.dataset.guarded) return;
    wp.dataset.guarded = '1';
    wp.addEventListener('click', (e) => {
      // jangan biarkan klik di halaman per-kata mengaktifkan halaman sebelah
      e.stopPropagation();
      const b = e.target.closest('[data-wp-zoom]');
      if (!b) return;
      e.preventDefault();
      const st = state();
      if (!st) return;
      st.wpZoom = Math.min(2.2, Math.max(0.8, (Number(st.wpZoom) || 1.2) + (Number(b.dataset.wpZoom) || 0) * 0.1));
      try { window.AlKalam.saveSettings(); } catch {}
      applyZoom();
    }, true);
    wp.addEventListener('dblclick', (e) => e.stopPropagation(), true);
    wp.addEventListener('pointerdown', (e) => e.stopPropagation(), true);
  }

  function ensureTrBar() {
    let bar = document.getElementById('wpTrBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'wpTrBar';
      document.body.appendChild(bar);
    }
    document.body.classList.add('perkata', 'wp-visible');
    const tb = document.querySelector('.mushaf-toolbar');
    if (tb) bar.style.top = Math.round(tb.getBoundingClientRect().bottom) + 'px';
    const mc = document.getElementById('mushafContainer');
    if (mc) mc.style.paddingTop = (bar.offsetHeight || 44) + 8 + 'px';
    return bar;
  }

  function updateTrBar(wp) {
    const bar = ensureTrBar();
    const ayahs = [...wp.querySelectorAll('.wp-ayah')];
    if (!ayahs.length) { bar.textContent = ''; return; }
    const top = wp.scrollTop + 60;
    let active = ayahs[0];
    for (const a of ayahs) { if (a.offsetTop <= top) active = a; }
    const tr = active.querySelector('.wp-tr');
    bar.textContent = tr ? tr.textContent : '';
    const mc = document.getElementById('mushafContainer');
    if (mc) mc.style.paddingTop = (bar.offsetHeight || 44) + 8 + 'px';
  }

  function tlDisplay(s) {
    let v = String(s || '');
    const style = (() => { try { return localStorage.getItem('alkalam_translit_style') || 'id'; } catch { return 'id'; } })();
    if (style !== 'id') return v;
    return v
      .replace(/ā/g, 'a').replace(/ī/g, 'i').replace(/ū/g, 'u')
      .replace(/[ḥṅ]/g, 'h').replace(/ṣ/g, 's').replace(/ḍ/g, 'd')
      .replace(/ṭ/g, 't').replace(/ẓ/g, 'z').replace(/[ʿʾ]/g, "'")
      .replace(/dh/g, 'dz').replace(/th/g, 'ts').replace(/sh/g, 'sy');
  }

  function renderTrBar(wp, vk, activeW) {
    const bar = ensureTrBar();
    const ayah = wp.querySelector(`.wp-ayah[data-vk="${vk}"]`);
    if (!ayah) { bar.textContent = ''; return; }
    const chips = [...ayah.querySelectorAll('.wp-word')];
    bar.innerHTML = chips.map((c) => {
      const w = Number(c.dataset.w);
      const on = activeW && w === Number(activeW) ? ' class="on"' : '';
      return `<span${on}>${tlDisplay(c.dataset.tl)}</span>`;
    }).join(' ');
    const mc = document.getElementById('mushafContainer');
    if (mc) mc.style.paddingTop = (bar.offsetHeight || 44) + 8 + 'px';
  }

  function updateTrBar(wp, forceW) {
    const bar = ensureTrBar();
    const ayahs = [...wp.querySelectorAll('.wp-ayah')];
    if (!ayahs.length) { bar.textContent = ''; return; }
    const top = wp.scrollTop + 60;
    let active = ayahs[0];
    for (const a of ayahs) { if (a.offsetTop <= top) active = a; }
    const vk = active.dataset.vk;
    if (!vk) return;
    let w = forceW;
    if (w == null) {
      const aw = document.querySelector('.scan-sheet .mw.mt-word');
      if (aw && aw.dataset.v === vk) w = aw.dataset.w;
    }
    renderTrBar(wp, vk, w);
  }

  function clearTrBar() {
    document.body.classList.remove('perkata', 'wp-visible');
    const bar = document.getElementById('wpTrBar');
    if (bar) bar.textContent = '';
  }

  async function renderForPage(page, focusVk) {
    const info = (await getPages()).find((p) => Number(p.page) === page);
    if (!info) return;
    const boxes = [...document.querySelectorAll('.scan-sheet-box[data-sheet]')]
      .filter((b) => /^\d+$/.test(b.dataset.sheet || ''));
    if (!boxes.length) { clear(); return; }
    const active = Number(page);
    state().activePage = active;
    // HP: hanya satu lembar, pakai lembar itu untuk per-kata penuh.
    // Desktop: halaman aktif tetap sebagai mushaf, pasangannya jadi per-kata.
    const target = boxes.length > 1
      ? (boxes.find((b) => Number(b.dataset.sheet) !== active) || boxes[1])
      : boxes[0];
    document.querySelectorAll('.scan-sheet-box.word-on').forEach((b) => {
      if (b !== target) {
        b.classList.remove('word-on', 'study-on');
        const sh = b.querySelector('.scan-sheet');
        if (sh) sh.style.visibility = '';
        b.querySelectorAll('.word-page').forEach((e) => e.remove());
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
    guardPageClicks(wp);
    ensureTrBar();
    updateTrBar(wp);
    wp.addEventListener('scroll', () => updateTrBar(wp), { passive: true });
    currentPage = Number(page);
    const targetVk = focusVk || (info.verses && info.verses[0] ? `${info.verses[0].surah}:${info.verses[0].ayah}` : '');
    focusAyah(targetVk);
    applyZoom();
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

  async function apply() {
    const st = state();
    if (!st || !window.AlKalamMode) return;
    const on = window.AlKalamMode.get() === 'hafal' && st.currentView === 'mushaf' && st.pageView === 'perkata';
    if (!on) {
    document.body.classList.remove('perkata', 'wp-visible');
    const tb = document.getElementById('wpTrBar');
    if (tb) tb.textContent = '';
    clear();
    return;
  }
    const page = Number(st.activePage || st.currentPage || 1);
    if (page !== currentPage || !document.querySelector('.word-page')) await renderForPage(page, null);
  }

  async function syncFromMushaf() {
    const st = state();
    if (!st || !window.AlKalamMode || window.AlKalamMode.get() !== 'hafal' || st.pageView !== 'perkata') return;
    const byAudio = audioAyah();
    const el = byAudio ? null : (document.querySelector('.scan-sheet .mw.mt-word') || document.querySelector('.scan-sheet .mw.mt-hl'));
    const vk = byAudio || (el && el.dataset.v);
    if (!vk) return;
    const wp = document.querySelector('.word-page');
    const activeWord = document.querySelector('.scan-sheet .mw.mt-word');
    if (wp && activeWord && activeWord.dataset.w) {
      renderTrBar(wp, activeWord.dataset.v, activeWord.dataset.w);
    } else if (wp) updateTrBar(wp);
    if (wp && wp.querySelector(`[data-v="${vk}"]`)) { focusAyah(vk); return; }
    const pages = await getPages();
    const info = pages.find((p) => (p.verses || []).some((v) => `${v.surah}:${v.ayah}` === vk));
    if (info && Number(info.page) !== currentPage) await renderForPage(Number(info.page), vk);
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-wp-zoom]');
    if (!b) return;
    const st = state();
    if (!st) return;
    st.wpZoom = Math.min(2.2, Math.max(0.8, (Number(st.wpZoom) || 1.2) + (Number(b.dataset.wpZoom) || 0) * 0.1));
    try { window.AlKalam.saveSettings(); } catch {}
    applyZoom();
  });

  document.addEventListener('alkalam:method-word', (e) => {
    const d = e.detail || {};
    if (d.vk) {
      focusAyah(d.vk); ensureWord(d.vk, d.w);
      const wp = document.querySelector('.word-page');
      if (wp) renderTrBar(wp, d.vk, d.w);
    }
  });
  document.addEventListener('alkalam:method-step', (e) => {
    const d = e.detail || {};
    if (d.surah) focusAyah(`${d.surah}:${d.from}`);
  });

  function refreshBar() {
    const wp = document.querySelector('.word-page');
    if (wp) updateTrBar(wp, null);
  }
  window.AlKalamWordPage = { apply, clear, focus: focusAyah, ensureWord, sync: syncFromMushaf, refreshBar };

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
