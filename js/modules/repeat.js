/**
 * Al-Kalam · Repeat / Memorization (mengikuti bacaan)
 * Menu sederhana: pilih halaman/ayat, putar berulang N kali.
 * Berbeda dari metode 20× (langkah ayat → gabungan → seluruh).
 */
(function () {
  const R = { playing: false, repeat: 20, done: 0, token: 0, timer: null, audio: null, range: null, surah: 0 };
  const $ = (id) => document.getElementById(id);

  function status(msg) { const el = $('rpStatus'); if (el) el.textContent = msg; }

  function isPlaying() { return R.playing; }

  function clearMarks() {
    document.querySelectorAll('.mw.mt-hl').forEach((e) => e.classList.remove('mt-hl'));
    document.querySelectorAll('.mw.mt-word').forEach((e) => e.classList.remove('mt-word'));
  }

  function html() {
    return `<div class="hifz-card repeat-card">
      <strong class="hifz-title">Repeat / Memorization</strong>
      <span class="hifz-muted">Dengarkan lalu ikuti bacaan. Pilih halaman atau ayat, putar berulang.
        Untuk hafalan aktif (ayat → gabung → seluruh) tetap gunakan <b>Metode 20×</b>.</span>
      <div class="range-form" style="margin-top:10px">
        <select id="rpMode" aria-label="Mode repeat">
          <option value="page">Halaman aktif</option>
          <option value="ayat">Surat &amp; ayat</option>
        </select>
        <select id="rpSurah" aria-label="Surah" hidden></select>
        <input id="rpFrom" type="number" min="1" value="1" aria-label="Dari ayat" hidden style="width:80px">
        <input id="rpTo" type="number" min="1" value="5" aria-label="Sampai ayat" hidden style="width:80px">
        <select id="rpRepeat" aria-label="Ulangan">
          <option value="3">3×</option>
          <option value="5">5×</option>
          <option value="10">10×</option>
          <option value="20" selected>20×</option>
          <option value="0">Terus-menerus</option>
        </select>
        <button type="button" class="btn btn-sm btn-primary" data-rp-play>▶ Putar</button>
        <button type="button" class="btn btn-sm" data-rp-stop>⏹ Hentikan</button>
      </div>
      <span class="hifz-muted" id="rpStatus">Siap.</span>
    </div>`;
  }

  function syncMode() {
    const m = $('rpMode')?.value;
    ['rpSurah', 'rpFrom', 'rpTo'].forEach((id) => { const el = $(id); if (el) el.hidden = m !== 'ayat'; });
  }

  async function loadQul() {
    const st = window.AlKalam.state;
    if (st.qul) return st.qul;
    const q = await window.AlKalam.DataManager.getQul(st.qari || 'alafasy');
    if (q) st.qul = q;
    return st.qul;
  }

  async function resolveRange() {
    const mode = $('rpMode')?.value || 'page';
    const pm = await window.AlKalam.DataManager.load('pageMap');
    if (mode === 'ayat') {
      return {
        surah: Number($('rpSurah')?.value) || 1,
        from: Number($('rpFrom')?.value) || 1,
        to: Number($('rpTo')?.value) || 1,
      };
    }
    const page = Number(window.AlKalam.state.activePage || window.AlKalam.state.currentPage || 1);
    const info = pm.find((p) => Number(p.page) === page);
    const vs = (info && info.verses) || [];
    if (!vs.length) throw new Error('Halaman belum siap');
    const surah = Number(vs[0].surah);
    const same = vs.filter((v) => Number(v.surah) === surah);
    return {
      surah,
      from: Math.min(...same.map((v) => Number(v.ayah))),
      to: Math.max(...same.map((v) => Number(v.ayah))),
    };
  }

  function paint(ms, range) {
    const q = window.AlKalam.state.qul && window.AlKalam.state.qul.verses;
    if (!q) return;
    let hit = null;
    for (let a = range.from; a <= range.to; a++) {
      const vk = `${range.surah}:${a}`;
      const t = q[vk];
      if (!t) continue;
      for (const [idx, start, end] of t.s || []) {
        if (ms >= start - 60 && ms <= end + 120) hit = { vk, w: idx };
      }
    }
    document.querySelectorAll('.mw.mt-word').forEach((e) => e.classList.remove('mt-word'));
    if (!hit) return;
    document.querySelectorAll(`.mw[data-v="${hit.vk}"]`).forEach((el) => {
      const w = Number(el.dataset.w);
      if (w === hit.w) el.classList.add('mt-word');
    });
    if (window.AlKalamStudy) {
      window.AlKalamStudy.setAyah(hit.vk);
      window.AlKalamStudy.setWord(hit.vk, hit.w);
    }
  }

  async function stop() {
    R.playing = false;
    R.token += 1;
    if (R.timer) { clearInterval(R.timer); R.timer = null; }
    try { R.audio && R.audio.pause(); } catch {}
    clearMarks();
    status('Dihentikan.');
  }

  async function play() {
    await stop();
    const range = await resolveRange();
    const q = await loadQul();
    if (!q) { status('Timing QUL belum tersedia.'); return; }
    const t1 = q.verses[`${range.surah}:${range.from}`];
    const t2 = q.verses[`${range.surah}:${range.to}`];
    if (!t1 || !t2) { status('Timing ayat tidak ada.'); return; }
    const repeat = R.forceRepeat != null ? Number(R.forceRepeat) : (Number($('rpRepeat')?.value) || 0);
    R.range = range;
    R.repeat = repeat;
    R.done = 0;
    const url = q.audio[String(range.surah)]?.u;
    if (!url) { status('URL audio tidak ada.'); return; }
    const a = R.audio || new Audio();
    R.audio = a;
    a.preload = 'auto';
    if (a.src !== url) { a.src = url; a.load(); }
    await new Promise((res) => {
      if (a.readyState >= 3) return res();
      const done = () => res();
      a.addEventListener('canplay', done, { once: true });
      setTimeout(done, 8000);
    });
    const my = ++R.token;
    a.currentTime = t1.f / 1000 + 0.01;
    await new Promise((res) => { a.addEventListener('seeked', res, { once: true }); setTimeout(res, 1200); });
    try { await a.play(); } catch { status('Tekan sekali lagi untuk mengizinkan audio.'); return; }
    R.playing = true;
    document.querySelectorAll('.mw[data-v]').forEach((el) => {
      const [s, ay] = el.dataset.v.split(':').map(Number);
      if (s === range.surah && ay >= range.from && ay <= range.to) el.classList.add('mt-hl');
    });
    status(`Memutar ${range.surah}:${range.from}–${range.to} · putaran 1/${repeat || '∞'}`);
    R.timer = setInterval(() => {
      if (my !== R.token || !R.playing) return;
      const ms = a.currentTime * 1000;
      paint(ms, R.range);
      if (ms >= t2.t - 60) {
        a.pause();
        clearInterval(R.timer);
        R.timer = null;
        R.done += 1;
        if (R.repeat && R.done >= R.repeat) { R.playing = false; clearMarks(); status(`Selesai ${R.done} putaran.`); return; }
        status(`Putaran ${R.done + 1}/${R.repeat || '∞'}…`);
        setTimeout(() => { if (R.playing) playOnceAgain(); }, 350);
      }
    }, 250);
  }

  async function playOnceAgain() {
    const a = R.audio;
    const q = window.AlKalam.state.qul;
    const t1 = q.verses[`${R.range.surah}:${R.range.from}`];
    a.currentTime = t1.f / 1000 + 0.01;
    try { await a.play(); } catch { return; }
    const t2 = q.verses[`${R.range.surah}:${R.range.to}`];
    const my = R.token;
    R.timer = setInterval(() => {
      if (my !== R.token || !R.playing) return;
      const ms = a.currentTime * 1000;
      paint(ms, R.range);
      if (ms >= t2.t - 60) {
        a.pause(); clearInterval(R.timer); R.timer = null; R.done += 1;
        if (R.repeat && R.done >= R.repeat) { R.playing = false; clearMarks(); status(`Selesai ${R.done} putaran.`); return; }
        status(`Putaran ${R.done + 1}/${R.repeat || '∞'}…`);
        setTimeout(() => { if (R.playing) playOnceAgain(); }, 350);
      }
    }, 250);
  }

  function bind(view) {
    const surahSel = view.querySelector('#rpSurah');
    if (surahSel && !surahSel.options.length) {
      window.AlKalam.DataManager.load('chapters').then((ch) => {
        surahSel.innerHTML = (ch || []).map((c) => `<option value="${c.id}">${c.id}. ${c.name_simple || ''}</option>`).join('');
      }).catch(() => {});
    }
    view.querySelector('#rpMode')?.addEventListener('change', syncMode);
    syncMode();
    view.querySelector('[data-rp-play]')?.addEventListener('click', () => play());
    view.querySelector('[data-rp-stop]')?.addEventListener('click', () => stop());
  }

  async function startPage(page, repeat = 10) {
    R.forcePage = Number(page) || 0;
    R.forceRepeat = repeat;
    await window.AlKalam.openPage(page);
    await play();
  }
  window.AlKalamRepeat = { html, bind, play, stop, startPage, isPlaying: () => R.playing };
})();
