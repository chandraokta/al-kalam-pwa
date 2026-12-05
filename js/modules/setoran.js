/**
 * Al-Kalam · Modul Setoran (setoran tersembunyi/Tilawa + catatan guru)
 * ---------------------------------------------------------------------------
 * Target setoran dapat dipilih:
 *   - sesi hafalan yang sedang aktif (langkah metode),
 *   - ayat pilihan (surat + rentang ayat),
 *   - program murajaah hari ini (Sabaq/Sabqi/Manzil).
 *
 * Mode "speaker": pengguna memutar bacaan dari speaker/perangkat lain,
 * komputer menyimak lewat mikrofon (Tilawa) dan membuka kata yang sesuai.
 */
(function () {
  let H = null;
  const SET = {
    active: false, total: 0, open: 0, wrong: 0, els: new Map(),
    page: 0, target: null, kind: 'session',
    rec: false, recStart: 0, recTimer: null,
  };

  function init(hooks) { H = hooks; ensureHud(); }

  function fmtRec(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }

  function setRecUi(mode, label) {
    const box = document.getElementById('setRec');
    const lab = document.getElementById('setRecLabel');
    const tim = document.getElementById('setRecTime');
    if (!box) return;
    box.hidden = mode === 'off';
    box.classList.toggle('live', mode === 'live');
    if (lab) lab.textContent = label || (mode === 'live' ? 'MEREKAM' : 'MENYIAPKAN…');
    if (mode === 'off') {
      if (SET.recTimer) { clearInterval(SET.recTimer); SET.recTimer = null; }
      SET.rec = false;
      if (tim) tim.textContent = '00:00';
      return;
    }
    if (!SET.rec) {
      SET.rec = true;
      SET.recStart = Date.now();
      if (SET.recTimer) clearInterval(SET.recTimer);
      SET.recTimer = setInterval(() => {
        const el = document.getElementById('setRecTime');
        if (el) el.textContent = fmtRec(Date.now() - SET.recStart);
      }, 500);
    }
    if (tim) tim.textContent = fmtRec(Date.now() - SET.recStart);
  }

  function setStatus(msg) {
    const el = document.getElementById('setStatus');
    if (el) el.textContent = msg;
  }

  function targetLabel(t) {
    if (!t) return 'belum dipilih';
    if (t.label) return t.label;
    return t.from === t.to ? `${t.surah}:${t.from}` : `${t.surah}:${t.from}–${t.to}`;
  }

  function html() {
    const st = (H.getMethods().setoran) || { teacher: '', date: '', note: '' };
    return `<div class="hifz-card">
      <strong class="hifz-title">Setoran tersembunyi (disimak)</strong>
      <span class="hifz-muted">Teks hafalan disembunyikan. Bacalah dari hafalan — kata akan terbuka bila bacaan sesuai. Disimak oleh Tilawa di perangkat (audio tidak dikirim).</span>
      <span class="hifz-muted" style="color:#e0b341">Sebelum mulai: <b>aktifkan speaker</b> (perangkat ini atau perangkat lain) dan <b>izinkan mikrofon</b> saat diminta browser.</span>
      <div class="hifz-actions" style="margin-top:8px">
        <button class="btn btn-sm${SET.kind === 'session' ? ' btn-primary' : ''}" data-set-kind="session">Sesi hafalan</button>
        <button class="btn btn-sm${SET.kind === 'ayat' ? ' btn-primary' : ''}" data-set-kind="ayat">Pilih ayat</button>
        <button class="btn btn-sm${SET.kind === 'murajaah' ? ' btn-primary' : ''}" data-set-kind="murajaah">Murajaah hari ini</button>
      </div>
      <div class="range-form" style="margin-top:6px" ${SET.kind === 'ayat' ? '' : 'hidden'} id="setAyatForm">
        <select id="setSurah" aria-label="Surah"></select>
        <input id="setFrom" type="number" min="1" value="1" aria-label="Dari ayat" style="width:80px">
        <input id="setTo" type="number" min="1" value="3" aria-label="Sampai ayat" style="width:80px">
      </div>
      <div class="range-form" style="margin-top:6px" ${SET.kind === 'murajaah' ? '' : 'hidden'} id="setMurajaahForm">
        <select id="setMurajaah" aria-label="Sesi murajaah hari ini"><option value="">— pilih sesi —</option></select>
      </div>
      <div class="hifz-muted" style="margin-top:6px">Target: <b id="setTargetLabel">${H.esc(targetLabel(SET.target))}</b></div>
      <div class="hifz-actions" style="margin-top:8px">
        <button class="btn btn-sm btn-primary" data-set-start>🎙 Mulai merekam</button>
        <button class="btn btn-sm" data-set-speaker>Uji speaker (putar ayat)</button>
        <button class="btn btn-sm" data-set-stop hidden>Hentikan</button>
        <button class="btn btn-sm" data-set-back>Kembali</button>
      </div>
      <span class="set-rec" id="setRec" hidden><i></i> <b id="setRecLabel">MENYIAPKAN…</b> · <span id="setRecTime">00:00</span></span>
      <span class="hifz-muted" id="setStatus">Siap.</span>
      <span class="hifz-muted" id="setMic">Mikrofon: belum diminta.</span>
      <span class="hifz-muted" id="setSpeaker">Speaker: belum diputar.</span>
    </div>
    <div class="hifz-card">
      <span class="hifz-k">Setoran ke guru</span>
      <span class="hifz-muted">Catatan bahwa hafalan sudah disetorkan (tidak diverifikasi sistem).</span>
      <div class="range-form" style="margin-top:8px">
        <input id="stTeacher" type="text" placeholder="Nama guru" value="${H.esc(st.teacher || '')}" aria-label="Nama guru" style="flex:1;min-width:140px">
        <input id="stDate" type="date" value="${H.esc(st.date || '')}" aria-label="Tanggal setoran">
        <input id="stNote" type="text" placeholder="Catatan (opsional)" value="${H.esc(st.note || '')}" aria-label="Catatan" style="flex:1;min-width:140px">
        <button class="btn btn-sm btn-primary" data-setoran-save>Simpan setoran</button>
      </div>
      <span class="hifz-muted">${st.date ? `Terakhir: ${H.esc(st.date)} · ${H.esc(st.teacher || 'guru')}` : 'Belum ada setoran dicatat.'}</span>
    </div>`;
  }

  async function sessionTarget() {
    const m = H.getMethods().newMem;
    if (m && m.steps && m.steps[m.step]) {
      const s = m.steps[m.step];
      return { surah: s.surah, from: s.from, to: s.to, label: `Sesi hafalan · Ayat ${s.surah}:${s.from}${s.to !== s.from ? '–' + s.to : ''}`, kind: 'session' };
    }
    const t = (H.getToday && H.getToday()) || null;
    if (t && t.kind === 'ayat') return { surah: t.surah, from: t.from, to: t.to, label: `Target hari ini · ${t.surah}:${t.from}–${t.to}`, kind: 'session' };
    return null;
  }

  async function murajaahTarget(key) {
    if (!H.getMurajaah) return null;
    const sess = await H.getMurajaah();
    if (!sess || !sess[key] || !sess[key].length) return null;
    const pages = sess[key];
    const verses = [];
    for (const pg of pages) {
      const p = (await H.getPageMap()).find((x) => Number(x.page) === Number(pg));
      for (const v of (p && p.verses) || []) verses.push(v);
    }
    if (!verses.length) return null;
    const surahs = [...new Set(verses.map((v) => Number(v.surah)))];
    const same = surahs.length === 1;
    return {
      surah: same ? surahs[0] : verses[0].surah,
      from: same ? Math.min(...verses.map((v) => Number(v.ayah))) : verses[0].ayah,
      to: same ? Math.max(...verses.map((v) => Number(v.ayah))) : verses[0].ayah,
      pages, verses,
      label: `Murajaah ${key} · ${pages.length} halaman`,
      kind: 'murajaah',
    };
  }

  async function ensureMic() {
    const el = document.getElementById('setMic');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (el) el.textContent = 'Mikrofon: tidak didukung browser ini.';
      return false;
    }
    try {
      if (navigator.permissions && navigator.permissions.query) {
        const p = await navigator.permissions.query({ name: 'microphone' });
        if (el) el.textContent = p.state === 'granted'
          ? 'Mikrofon: diizinkan ✓ — Tilawa akan menyimak.'
          : p.state === 'denied'
            ? 'Mikrofon: DIBLOKIR. Klik ikon kunci/mikrofon di address bar → Izinkan.'
            : 'Mikrofon: menunggu izin browser… (klik “Izinkan” pada dialog berikutnya)';
      } else if (el) el.textContent = 'Mikrofon: akan diminta oleh Tilawa saat mulai.';
      return true;
    } catch {
      if (el) el.textContent = 'Mikrofon: akan diminta oleh Tilawa saat mulai.';
      return true;
    }
  }

  async function playTargetThroughSpeaker(target) {
    try {
      const { DataManager } = window.AlKalam;
      const qari = (window.AlKalam.state && window.AlKalam.state.qari) || 'alafasy';
      if (!window.AlKalam.state.qul) {
        const q = await DataManager.getQul(qari);
        if (q) window.AlKalam.state.qul = q;
      }
      const url = DataManager.getSurahAudioUrl(target.surah, qari);
      if (!url) return;
      const a = new Audio(url);
      SET.testAudio = a;
      a.preload = 'auto';
      let ayah = target.from;
      const playAyah = async () => {
        const t = window.AlKalam.ayahTimes(`${target.surah}:${ayah}`);
        if (!t || ayah > target.to) { try { a.pause(); } catch {} return; }
        const at = Math.max(0, t.from / 1000 + 0.01);
        try { a.currentTime = at; } catch { /* abaikan */ }
        await new Promise((resolve) => {
          if (Math.abs(a.currentTime - at) < 0.2) return resolve();
          const done = () => resolve();
          a.addEventListener('seeked', done, { once: true });
          setTimeout(done, 1500);
        });
        a.play().catch(() => {});
        const stopAt = () => {
          if (a.currentTime * 1000 >= t.to - 60) {
            a.removeEventListener('timeupdate', stopAt);
            ayah += 1;
            if (ayah <= target.to) setTimeout(playAyah, 120); else a.pause();
          }
        };
        a.addEventListener('timeupdate', stopAt);
      };
      await new Promise((resolve) => {
        if (a.readyState >= 3) return resolve();
        const done = () => resolve();
        a.addEventListener('canplay', done, { once: true });
        a.addEventListener('loadeddata', done, { once: true });
        setTimeout(done, 8000);
      });
      playAyah();
      const sp = document.getElementById('setSpeaker');
      if (sp) sp.textContent = `Speaker: memutar ${target.surah}:${target.from}–${target.to} dari perangkat ini.`;
      setStatus('Speaker aktif — ayat diputar; komputer menyimak lewat mikrofon.');
    } catch (err) {
      setStatus(`Speaker gagal: ${String(err.message || err)}`);
    }
  }

  async function pageTarget(pageArg) {
    try {
      const page = Number(pageArg || H.getPage());
      const pm = await H.getPageMap();
      const info = pm.find((x) => Number(x.page) === Number(page));
      const verses = (info && info.verses) || [];
      if (!verses.length) return null;
      const surahs = [...new Set(verses.map((v) => Number(v.surah)))];
      const same = surahs.length === 1;
      return {
        surah: same ? surahs[0] : verses[0].surah,
        from: same ? Math.min(...verses.map((v) => Number(v.ayah))) : verses[0].ayah,
        to: same ? Math.max(...verses.map((v) => Number(v.ayah))) : verses[0].ayah,
        label: `Halaman ${page}`, kind: 'murajaah', pages: [page], verses,
      };
    } catch { return null; }
  }

  async function resolveTarget() {
    if (SET.kind === 'ayat') {
      const surah = Number(document.getElementById('setSurah')?.value) || 1;
      const from = Number(document.getElementById('setFrom')?.value) || 1;
      const to = Number(document.getElementById('setTo')?.value) || from;
      if (to < from) { setStatus('Ayat akhir harus ≥ ayat awal'); return null; }
      return { surah, from, to, label: `Pilihan · ${surah}:${from}${to !== from ? '–' + to : ''}`, kind: 'ayat' };
    }
    if (SET.kind === 'murajaah') {
      const key = document.getElementById('setMurajaah')?.value;
      if (!key) { setStatus('Pilih sesi murajaah dulu'); return null; }
      return murajaahTarget(key);
    }
    return (await sessionTarget()) || pageTarget();
  }

  function collectWords(filter) {
    SET.els = new Map();
    const perVerse = new Map();
    document.querySelectorAll('.scan-sheet .mw[data-v]').forEach((el) => {
      const vk = el.dataset.v;
      if (filter && !filter(vk)) return;
      if (!perVerse.has(vk)) perVerse.set(vk, []);
      perVerse.get(vk).push(el);
    });
    for (const [vk, list] of perVerse) {
      list.forEach((el, idx) => SET.els.set(`${vk}:${idx + 1}`, el));
    }
    SET.total = SET.els.size;
    SET.open = 0;
    SET.wrong = 0;
    return perVerse;
  }

  function reveal(surah, ayah, word) {
    const el = SET.els.get(`${surah}:${ayah}:${word}`);
    if (!el) return false;
    if (!el.classList.contains('st-on')) { el.classList.add('st-on'); SET.open += 1; }
    setStatus(`Terbuka ${SET.open}/${SET.total} kata · salah ${SET.wrong} · kata ${surah}:${ayah} #${word}`);
    return true;
  }

  function wrong(surah, ayah, word) {
    const el = SET.els.get(`${surah}:${ayah}:${word}`);
    if (el) el.classList.add('st-bad');
    SET.wrong += 1;
    setStatus(`Terbuka ${SET.open}/${SET.total} kata · salah ${SET.wrong}`);
  }

  function cleanup() {
    SET.active = false;
    document.querySelectorAll('.scan-sheet').forEach((s) => s.classList.remove('set-hidden'));
    document.querySelectorAll('.mw.st-on').forEach((e) => e.classList.remove('st-on'));
    document.querySelectorAll('.mw.st-bad').forEach((e) => e.classList.remove('st-bad'));
    SET.els = new Map();
  }

  async function start(targetOverride, opts = {}) {
    const target = targetOverride || await resolveTarget();
    if (!target) { setStatus('Target setoran belum valid.'); return false; }
    SET.target = target;

    // buka halaman target
    const page = target.pages && target.pages.length
      ? target.pages[0]
      : (H.pageOfVerse ? H.pageOfVerse(target.surah, target.from) : H.getPage());
    SET.page = page;
    await H.openPage(page);
    for (let i = 0; i < 25; i++) {
      if (document.querySelectorAll('.scan-sheet .mw').length) break;
      await new Promise((r) => setTimeout(r, 150));
    }
    const inTarget = (vk) => {
      const [s, a] = vk.split(':').map(Number);
      if (target.kind === 'murajaah' && target.pages) {
        return target.verses ? target.verses.some((v) => Number(v.surah) === s && Number(v.ayah) === a) : true;
      }
      return Number(s) === Number(target.surah) && Number(a) >= Number(target.from) && Number(a) <= Number(target.to);
    };
    const perVerse = collectWords(inTarget);
    if (!SET.total) { setStatus('Tidak ada kata pada target ini.'); return false; }
    document.querySelectorAll('.scan-sheet').forEach((s) => s.classList.add('set-hidden'));
    SET.active = true;
    setRecUi('prep', 'MENYIAPKAN…');
    if (window.AlKalamMode) window.AlKalamMode.set('setoran');
    if (window.AlKalamAudioLock) window.AlKalamAudioLock.acquire('setoran', () => { stop(); });
    const btnStop = document.querySelector('[data-set-stop]');
    if (btnStop) btnStop.hidden = false;
    setStatus(`Menyiapkan Tilawa… (${SET.total} kata disembunyikan · target ${targetLabel(target)})`);
    setRecUi('prep', 'MENYIAPKAN…');
    if (opts.speaker) playTargetThroughSpeaker(target);
    ensureMic();
    const verses = [...perVerse.keys()].map((vk) => {
      const [s, a] = vk.split(':').map(Number);
      return { surah: s, ayah: a };
    });
    const first = verses[0];
    const last = verses[verses.length - 1];
    const sameSurah = first && last && first.surah === last.surah && target.kind !== 'murajaah';
    try {
      const res = await window.AlKalamTilawa.start({
        surah: sameSurah ? first.surah : undefined,
        fromAyah: sameSurah ? first.ayah : undefined,
        toAyah: sameSurah ? last.ayah : undefined,
        onProgress: (p) => setStatus(`Mengunduh model ${Math.round((p.fraction || 0) * 100)}%…`),
        onPosition: (e) => {
          // memorization: pakai expected (kata yang seharusnya dibaca),
          // fallback observed hanya saat locked.
          const w = e.expected || (e.state === 'locked' && e.observed && e.observed[0] && e.observed[0].word)
            || (e.observed && e.observed[0] && e.observed[0].word);
          if (w) reveal(w.surah, w.ayah, w.word);
        },
        onChecker: (e) => {
          if (e.state === 'confirmed' && e.location) wrong(e.location.surah, e.location.ayah, e.location.word);
        },
        onState: (s, msg) => {
          if (s === 'listening') setRecUi('live', 'MEREKAM');
          if (s === 'error') { setRecUi('prep', 'GAGAL'); setStatus(`Menyimak tidak aktif: ${msg}. Kata bisa dibuka manual dengan mengetuk.`); }
        },
      });
      if (!res.ok) setStatus(`Menyimak tidak aktif (${res.reason || res.error || 'mikrofon'}). Kata bisa dibuka manual dengan mengetuk.`);
      else setStatus(`Menyimak… 0/${SET.total} kata. Mode speaker: putar bacaan dari speaker/perangkat lain.`);
    } catch (err) {
      setStatus(`Menyimak tidak aktif: ${String(err.message || err)}. Kata bisa dibuka manual.`);
    }
    return true;
  }

  async function stop() {
    setRecUi('off');
    if (window.AlKalamAudioLock) window.AlKalamAudioLock.release('setoran');
    if (window.AlKalamMode) window.AlKalamMode.set('hafal');
    try { await window.AlKalamTilawa.stop(); } catch { /* abaikan */ }
    cleanup();
    setStatus(`Setoran dihentikan · terbuka ${SET.open}/${SET.total} kata · salah ${SET.wrong}`);
  }

  function syncKindUi(view) {
    view.querySelectorAll('[data-set-kind]').forEach((b) => b.classList.toggle('btn-primary', b.dataset.setKind === SET.kind));
    const af = view.querySelector('#setAyatForm');
    const mf = view.querySelector('#setMurajaahForm');
    if (af) af.hidden = SET.kind !== 'ayat';
    if (mf) mf.hidden = SET.kind !== 'murajaah';
  }

  async function fillTargets(view) {
    // daftar surah
    const chSel = view.querySelector('#setSurah');
    if (chSel && !chSel.options.length) {
      const chapters = (window.AlKalam.state && window.AlKalam.state.chapters) || [];
      chSel.innerHTML = chapters.map((c) => `<option value="${c.id}">${c.id}. ${H.esc(c.name_simple || '')}</option>`).join('');
    }
    // opsi murajaah hari ini
    const mSel = view.querySelector('#setMurajaah');
    if (mSel && mSel.options.length <= 1 && H.getMurajaah) {
      try {
        const sess = await H.getMurajaah();
        if (sess) {
          const opts = ['sabaq', 'sabqi', 'manzil'].filter((k) => (sess[k] || []).length)
            .map((k) => `<option value="${k}">${k.toUpperCase()} · ${sess[k].length} hlm (${sess[k][0]}${sess[k].length > 1 ? '–' + sess[k][sess[k].length - 1] : ''})</option>`);
          if (opts.length) mSel.innerHTML = '<option value="">— pilih sesi —</option>' + opts.join('');
        }
      } catch { /* abaikan */ }
    }
  }

  function bind(view) {
    fillTargets(view);
    // siapkan model di latar agar mulai merekam tidak menunggu unduhan
    if (window.AlKalamTilawa && window.AlKalamTilawa.ensure) {
      window.AlKalamTilawa.ensure().then(() => {
        if (!SET.active) setStatus('Model siap — tekan Mulai merekam.');
      }).catch(() => { /* diamkan; error muncul saat mulai */ });
    }
    view.querySelectorAll('[data-set-kind]').forEach((b) => b.addEventListener('click', () => {
      SET.kind = b.dataset.setKind;
      syncKindUi(view);
      if (SET.kind === 'session') sessionTarget().then((t) => { SET.target = t; const el = view.querySelector('#setTargetLabel'); if (el) el.textContent = targetLabel(t); });
    }));
    view.querySelector('[data-set-start]')?.addEventListener('click', () => { start(); });
    view.querySelector('[data-set-speaker]')?.addEventListener('click', async () => {
      const t = SET.target || await resolveTarget();
      await start(t, { speaker: true });
    });
    view.querySelector('[data-set-stop]')?.addEventListener('click', () => { stop(); });
    view.querySelector('[data-set-back]')?.addEventListener('click', async () => {
      await stop();
      document.querySelector('[data-nav="hafal"]')?.click();
    });
    const upd = async () => {
      const t = await resolveTarget();
      SET.target = t;
      const el = view.querySelector('#setTargetLabel');
      if (el) el.textContent = targetLabel(t);
    };
    ['#setSurah', '#setFrom', '#setTo', '#setMurajaah'].forEach((sel) => {
      view.querySelector(sel)?.addEventListener('change', upd);
    });
    // target awal
    sessionTarget().then((t) => { SET.target = t; const el = view.querySelector('#setTargetLabel'); if (el) el.textContent = targetLabel(t); });
  }

  function ensureHud() {
    if (document.getElementById('setoranHud')) return;
    const hud = document.createElement('div');
    hud.id = 'setoranHud';
    hud.className = 'setoran-hud';
    hud.hidden = true;
    hud.innerHTML = `<div class="sh-info"><b id="shLabel">Setoran</b>
        <span id="shStatus">Siap</span></div>
      <div class="sh-actions">
        <button type="button" class="btn btn-sm btn-primary" data-sh-toggle>🎙 Mulai merekam</button>
        <button type="button" class="btn btn-sm" data-sh-back>← Kembali</button>
        <button type="button" class="btn btn-sm" data-sh-learn>Lanjut menghafal</button>
        <button type="button" class="btn btn-sm" data-sh-open>Tab setoran</button>
      </div>`;
    document.body.appendChild(hud);
    hud.querySelector('[data-sh-toggle]').addEventListener('click', async () => {
      if (SET.active) { await stop(); }
      else { await start(); }
    });
    hud.querySelector('[data-sh-back]').addEventListener('click', async () => {
      await stop();
      document.querySelector('[data-nav="hafal"]')?.click();
    });
    hud.querySelector('[data-sh-learn]').addEventListener('click', async () => {
      const page = (SET.target && SET.target.page) || H.getPage();
      await stop();
      window.AlKalamHifz?.startPagePlan?.(page);
    });
    hud.querySelector('[data-sh-open]').addEventListener('click', () => {
      document.querySelector('[data-nav="hafal"]')?.click();
      setTimeout(() => document.querySelector('[data-hafal-sub="setoran"]')?.click(), 300);
    });
    setInterval(updateHud, 500);
  }

  function updateHud() {
    const hud = document.getElementById('setoranHud');
    if (!hud) return;
    const mode = window.AlKalamMode ? window.AlKalamMode.get() : '';
    const stt = window.AlKalam && window.AlKalam.state;
    const show = mode === 'setoran' || SET.active || (mode === 'hafal' && stt && stt.currentView === 'mushaf');
    hud.hidden = !show;
    if (!show) return;
    const label = document.getElementById('shLabel');
    const status = document.getElementById('shStatus');
    const btn = hud.querySelector('[data-sh-toggle]');
    if (label) label.textContent = SET.target ? targetLabel(SET.target) : 'Setoran';
    const raw = (document.getElementById('setStatus')?.textContent || '').trim();
    const problem = /tidak aktif|gagal|DIBLOKIR|diblokir/i.test(raw);
    if (status) status.textContent = SET.active
      ? (problem ? `Terbuka ${SET.open}/${SET.total} · ${raw.slice(0, 90)}` : `Terbuka ${SET.open}/${SET.total} kata · salah ${SET.wrong}`)
      : (raw || 'Siap');
    if (btn) {
      btn.textContent = SET.active ? '⏹ Hentikan' : '🎙 Mulai merekam';
      btn.classList.toggle('btn-primary', !SET.active);
    }
  }

  window.AlKalamSetoran = {
    reveal: (a, b, c) => reveal(Number(a), Number(b), Number(c)),
    wrong: (a, b, c) => wrong(Number(a), Number(b), Number(c)),
    stop: () => stop(),
    start: (t) => start(t),
    startPage: async (page) => { const t = await pageTarget(page); return start(t); },
    state: () => ({ ...SET, els: undefined, testAudio: undefined }),
    testAudio: () => SET.testAudio,
    target: () => SET.target,
  };

  window.AlKalamSetoranModule = { init, html, bind, start, stop };
})();
