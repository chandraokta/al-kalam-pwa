/**
 * Al-Kalam · Modul pemutar Metode 20× (hafalan)
 * ---------------------------------------------------------------------------
 * Dipisahkan dari js/hifz.js agar tidak bentrok dengan audio mode baca.
 * Modul ini memakai elemen Audio() sendiri dan hanya bergantung pada hook
 * yang diberikan hifz.js:
 *
 *   AlKalamMethodPlayer.setHooks({ methodsState, save, render, flash,
 *                                  raporBump, openVersePage });
 *   AlKalamMethodPlayer.play();   // mulai / hentikan (toggle)
 *   AlKalamMethodPlayer.stop();
 */
(function () {
  let H = null;
  const HP = { el: null, timer: null, surah: 0, token: 0 };

  function setHooks(h) { H = h; }

  function hooksReady() {
    if (!H) throw new Error('AlKalamMethodPlayer: hook belum dipasang');
    return H;
  }

  function paintStep(st) {
    document.querySelectorAll('.mw.mt-hl').forEach((e) => e.classList.remove('mt-hl'));
    for (let a = st.from; a <= st.to; a++) {
      document.querySelectorAll(`.mw[data-v="${st.surah}:${a}"]`).forEach((e) => e.classList.add('mt-hl'));
    }
    document.dispatchEvent(new CustomEvent('alkalam:method-step', { detail: { surah: st.surah, from: st.from, to: st.to } }));
    const first = document.querySelector(`.mw[data-v="${st.surah}:${st.from}"]`);
    if (first && first.scrollIntoView) first.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  function clearStepPaint() {
    document.querySelectorAll('.mw.mt-hl').forEach((e) => e.classList.remove('mt-hl'));
    document.querySelectorAll('.mw.mt-word').forEach((e) => e.classList.remove('mt-word'));
  }

  function paintWord(segs, ms) {
    let hit = null;
    for (const s of segs) {
      if (ms >= s.from - 120 && ms <= s.to + 250) {
        for (const g of s.segs || []) {
          if (ms >= Number(g[1]) - 60 && ms <= Number(g[2]) + 120) hit = { vk: s.vk, w: Number(g[0]) };
        }
      }
    }
    document.querySelectorAll('.mw.mt-word').forEach((e) => e.classList.remove('mt-word'));
    if (!hit) return;
    if (window.AlKalamStudy) window.AlKalamStudy.setWord(hit.vk, hit.w);
    document.querySelectorAll('.scan-sheet, .word-page').forEach((scope) => {
      const list = scope.querySelectorAll(`.mw[data-v="${hit.vk}"]`);
      const el = list[hit.w - 1];
      if (el) {
        el.classList.add('mt-word');
        followWord(el);
      }
    });
    followWordPage(hit.vk, hit.w);
    document.dispatchEvent(new CustomEvent('alkalam:method-word', { detail: { vk: hit.vk, w: hit.w } }));
  }

  function followWordPage(vk, w) {
    const wp = document.querySelector('.word-page');
    if (!wp) return;
    const list = wp.querySelectorAll(`.mw[data-v="${vk}"]`);
    const el = list[w - 1] || wp.querySelector(`.wp-ayah[data-vk="${vk}"]`);
    if (!el) return;
    const wr = el.getBoundingClientRect();
    const pr = wp.getBoundingClientRect();
    if (wr.top < pr.top + 80 || wr.bottom > pr.bottom - 80) {
      const target = wp.scrollTop + (wr.top - pr.top) - wp.clientHeight / 2 + wr.height / 2;
      wp.scrollTo({ top: Math.max(0, target), behavior: 'smooth' });
    }
  }

  function scrollParentOf(el) {
    let n = el.parentElement;
    while (n && n !== document.body) {
      const cs = getComputedStyle(n);
      if (/(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 4) return n;
      n = n.parentElement;
    }
    return document.scrollingElement || document.documentElement;
  }

  function followWord(el) {
    if (window.AlKalam && window.AlKalam.state && window.AlKalam.state.karaoke === false) return;
    const sc = scrollParentOf(el);
    if (!sc || sc === document.scrollingElement) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    const r = el.getBoundingClientRect();
    const c = sc.getBoundingClientRect();
    if (r.top < c.top + 70 || r.bottom > c.bottom - 70) {
      const target = sc.scrollTop + (r.top - c.top) - sc.clientHeight / 2 + r.height / 2;
      sc.scrollTo({ top: Math.max(0, target), behavior: 'smooth' });
    }
  }

  let engine = null;
  let stepTimer = null;

  function stop() {
    if (stepTimer) { clearTimeout(stepTimer); stepTimer = null; }
    if (engine) { try { engine.stop(); } catch { /* abaikan */ } engine = null; }
    if (window.AlKalamAudioLock) window.AlKalamAudioLock.release('metode');
    clearStepPaint();
    if (window.AlKalamStudy) window.AlKalamStudy.setRange(null);
    if (!H) return;
    const m = H.methodsState().newMem;
    if (m) { m.listening = false; m.timer = null; H.save(); H.render(); }
  }

  function stepSegments(st) {
    const out = [];
    for (let a = st.from; a <= st.to; a++) {
      const vk = `${st.surah}:${a}`;
      const tt = window.AlKalam.ayahTimes && window.AlKalam.ayahTimes(vk);
      if (tt) out.push({ vk, from: Number(tt.from), to: Number(tt.to), segs: tt.segs || [] });
    }
    return out;
  }

  function paintProgress(st, repeat, ms) {
    const mm = H.methodsState().newMem;
    if (!mm) return;
    const cnt = document.getElementById('mtCounter');
    if (cnt) cnt.textContent = `${mm.listens || 0}/${repeat}`;
    const bar = document.getElementById('mtBar');
    if (bar) bar.style.width = `${Math.round(((mm.listens || 0) / repeat) * 100)}%`;
    const remain = document.getElementById('mtRemain');
    const t2 = window.AlKalam.ayahTimes(`${st.surah}:${st.to}`);
    if (remain && t2) remain.textContent = `${Math.max(0, Math.ceil((t2.t - (ms || 0)) / 1000))} dtk`;
  }

  async function playStep(m) {
    const h = hooksReady();
    const st = m.steps[m.step];
    if (!st) return;
    const t1 = window.AlKalam.ayahTimes(`${st.surah}:${st.from}`);
    const t2 = window.AlKalam.ayahTimes(`${st.surah}:${st.to}`);
    if (!t1 || !t2) { h.flash('Data timing ayat belum siap'); m.listening = false; h.save(); h.render(); return; }
    const qari = (window.AlKalam.state && window.AlKalam.state.qari) || 'alafasy';
    const url = window.AlKalam.DataManager.getSurahAudioUrl(st.surah, qari);
    if (!url) { h.flash('URL audio tidak ada'); m.listening = false; h.save(); h.render(); return; }
    const repeat = Math.max(1, Number(st.repeat) || 20);
    const segs = stepSegments(st);
    if (engine) { try { engine.stop(); } catch { /* abaikan */ } }
    engine = window.AlKalamAudioEngine.create({
      url, fromMs: t1.f, toMs: t2.t, repeat,
      onStart: ({ loops }) => {
        paintStep(st);
        if (window.AlKalamStudy) {
          window.AlKalamStudy.setRange(st.surah, st.from, st.to);
          window.AlKalamStudy.setAyah(`${st.surah}:${st.from}`);
        }
        const mm = h.methodsState().newMem;
        if (mm) { mm.listening = true; mm.timer = 1; mm.listens = Math.max(0, loops - 1); h.save(); h.render(); }
      },
      onTick: (ms) => { paintProgress(st, repeat, ms); paintWord(segs, ms); },
      onLoop: ({ loops }) => {
        const mm = h.methodsState().newMem;
        if (mm) { mm.listens = loops; h.save(); h.render(); }
        paintProgress(st, repeat, 0);
      },
      onEnd: () => {
        const mm = h.methodsState().newMem;
        if (!mm) return;
        mm.listens = repeat;
        h.save();
        h.raporBump('steps');
        if (mm.step < mm.steps.length - 1) {
          const next = mm.step + 1;
          mm.step = next; mm.listens = 0; mm.listening = false;
          h.save(); h.render();
          h.flash(`Langkah ${next}/${mm.steps.length} selesai — lanjut otomatis`);
          stepTimer = setTimeout(() => {
            const m3 = h.methodsState().newMem;
            if (!m3 || m3.step !== next || m3.listening) return;
            playStep(m3);
          }, 800);
        } else {
          mm.listening = false;
          h.save(); h.render(); clearStepPaint();
          h.flash('Semua langkah selesai — tekan "Sudah hafal"');
        }
      },
      onBlocked: () => { h.flash('Ketuk sekali lagi untuk mengizinkan audio'); const mm = h.methodsState().newMem; if (mm) { mm.listening = false; h.save(); h.render(); } },
    });
    await engine.play();
  }

  async function play() {
    const h = hooksReady();
    const m = h.methodsState().newMem;
    if (m && window.AlKalamAudioLock) window.AlKalamAudioLock.acquire('metode', () => stop());
    if (!m) { h.flash('Simpan target & susun langkah dulu'); return; }
    if (m.listening) { stop(); return; }
    try { window.AlKalam.stopAudio && window.AlKalam.stopAudio(); } catch { /* abaikan */ }
    try {
      const stt = window.AlKalam.state;
      if (stt && !stt.qul) {
        const q = await window.AlKalam.DataManager.getQul(stt.qari || 'alafasy');
        if (q) stt.qul = q;
      }
    } catch { /* abaikan */ }
    const st = m.steps[m.step];
    if (!st) return;
    try { await h.openVersePage(`${st.surah}:${st.from}`); } catch { /* abaikan */ }
    await playStep(m);
  }

  window.AlKalamMethodPlayer = { setHooks, play, stop, audio: () => (engine ? engine.audio() : null), hp: () => ({ get el() { return engine ? engine.audio() : null; } }), stepInfo: () => { try { const m = H.methodsState().newMem; return m && m.steps ? m.steps[m.step] || null : null; } catch { return null; } } };
})();
