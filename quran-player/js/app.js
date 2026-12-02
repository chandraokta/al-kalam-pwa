/**
 * Qur'an Player — scaffold mengikuti docs/LOGIKA-PEMUTAR-QURAN.md
 * Data diambil dari ../data (file .json.gz milik Al-Kalam).
 */
const QARI = 'alafasy';
const DATA = '../data';
const el = (id) => document.getElementById(id);

let times = null;      // { audio, verses }
let words = null;      // { vk: [{ar,tl,tr}] }
let steps = [];
let cur = 0;
let listens = 0;
let listening = false;
let token = 0;
let timer = null;
let audio = new Audio();
audio.preload = 'auto';

async function loadGz(path) {
  const res = await fetch(path, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  const stream = res.body.pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).json();
}

async function ensureData() {
  if (!times) {
    times = await loadGz(`${DATA}/qul/${QARI}.json.gz`);
  }
  if (!words) words = await loadGz(`${DATA}/words.json.gz`);
}

function buildSteps(seg, group, repeat) {
  const out = [];
  const groups = [];
  for (let a = seg.from; a <= seg.to; a += group) {
    groups.push({ from: a, to: Math.min(seg.to, a + group - 1) });
  }
  for (const g of groups) {
    for (let a = g.from; a <= g.to; a++) out.push({ kind: 'ayah', surah: seg.surah, from: a, to: a, repeat });
    if (g.to > g.from) out.push({ kind: 'group', surah: seg.surah, from: g.from, to: g.to, repeat });
  }
  if (groups.length > 1) out.push({ kind: 'all', surah: seg.surah, from: seg.from, to: seg.to, repeat });
  return out;
}

function label(st) {
  if (st.kind === 'ayah') return `Ayat ${st.from}`;
  if (st.kind === 'group') return `Gabung ${st.from}–${st.to}`;
  return `Seluruh ${st.from}–${st.to}`;
}

function estimate(st) {
  const a = times.verses[`${st.surah}:${st.from}`];
  const b = times.verses[`${st.surah}:${st.to}`];
  return (b.t - a.f) * st.repeat;
}

function fmt(ms) {
  const s = Math.round(ms / 1000);
  const m = Math.floor(s / 60);
  return `${m} m ${s % 60} d`;
}

function status(msg) { el('status').textContent = msg; }

async function preview() {
  try {
    await ensureData();
    const seg = {
      surah: Number(el('surah').value) || 1,
      from: Number(el('from').value) || 1,
      to: Number(el('to').value) || 1,
    };
    if (seg.to < seg.from) throw new Error('Ayat akhir harus ≥ awal');
    steps = buildSteps(seg, Number(el('group').value), Number(el('repeat').value));
    cur = 0; listens = 0;
    const total = steps.reduce((n, st) => n + estimate(st), 0);
    el('plan').innerHTML = `<b>${steps.length} langkah</b> · perkiraan ${fmt(total)}` +
      `<ol>${steps.map((st) => `<li>${label(st)} · ${st.repeat}× (${fmt(estimate(st))})</li>`).join('')}</ol>`;
    el('start').disabled = false;
    status('Rencana siap. Tekan Mulai.');
  } catch (err) {
    el('plan').textContent = String(err.message || err);
    status('Gagal memuat data: ' + String(err.message || err));
  }
}

function renderStep(st) {
  const box = el('sheet');
  box.innerHTML = '';
  const wordsOut = [];
  const trOut = [];
  for (let a = st.from; a <= st.to; a++) {
    const vk = `${st.surah}:${a}`;
    const list = words[vk] || [];
    list.forEach((w, i) => {
      const span = document.createElement('span');
      span.className = 'w';
      span.dataset.v = vk;
      span.dataset.w = String(i + 1);
      span.innerHTML = `<span class="ar" dir="rtl">${w.ar || ''}</span><span class="tr">${w.tr || ''}</span>`;
      box.appendChild(span);
      wordsOut.push(span);
    });
    trOut.push(list.map((w) => w.tl || '').join(' '));
  }
  el('translit').textContent = trOut.filter(Boolean).join('  •  ');
  el('meta').textContent = `Langkah ${cur + 1}/${steps.length} · ${label(st)} · ${st.repeat}×`;
  document.querySelectorAll('#sheet .w').forEach((w) => w.classList.add('hl'));
  return wordsOut;
}

function paintWord(ms, st) {
  const hit = [];
  for (let a = st.from; a <= st.to; a++) {
    const vk = `${st.surah}:${a}`;
    const t = times.verses[vk];
    if (!t) continue;
    for (const [idx, start, end] of t.s || []) {
      if (ms >= start - 60 && ms <= end + 120) hit.push({ vk, w: idx });
    }
  }
  document.querySelectorAll('#sheet .w.word').forEach((w) => w.classList.remove('word'));
  if (!hit.length) return;
  const h = hit[hit.length - 1];
  document.querySelectorAll(`#sheet .w[data-v="${h.vk}"]`).forEach((w) => {
    if (Number(w.dataset.w) === h.w) w.classList.add('word');
  });
}

async function loadAudio(st) {
  const url = times.audio[String(st.surah)]?.u;
  if (!url) throw new Error('URL audio tidak ada di data');
  if (audio.src !== url) { audio.src = url; audio.load(); }
  await new Promise((resolve, reject) => {
    if (audio.readyState >= 3) return resolve();
    const ok = () => { cleanup(); resolve(); };
    const bad = () => { cleanup(); reject(new Error('audio gagal dimuat')); };
    const cleanup = () => { audio.removeEventListener('canplay', ok); audio.removeEventListener('error', bad); };
    audio.addEventListener('canplay', ok, { once: true });
    audio.addEventListener('error', bad, { once: true });
    setTimeout(ok, 15000);
  });
}

function clearTimer() { if (timer) { clearInterval(timer); timer = null; } }

async function playStep(index) {
  if (!steps.length) { status('Buat rencana dulu.'); return; }
  cur = Math.max(0, Math.min(index, steps.length - 1));
  const st = steps[cur];
  const t1 = times.verses[`${st.surah}:${st.from}`];
  const t2 = times.verses[`${st.surah}:${st.to}`];
  if (!t1 || !t2) { status('Timing tidak tersedia.'); return; }

  const my = ++token;
  clearTimer();
  renderStep(st);
  status('Memuat audio…');
  await loadAudio(st);
  if (my !== token) return;

  audio.currentTime = t1.f / 1000 + 0.01;
  try { await audio.play(); } catch { status('Tekan sekali lagi untuk mengizinkan audio.'); return; }
  listening = true;
  status(`Memutar · ${label(st)} · putaran ${listens + 1}/${st.repeat}`);
  timer = setInterval(() => tick(my, st, t1, t2), 250);
}

function tick(my, st, t1, t2) {
  if (my !== token || !listening) return;
  const ms = audio.currentTime * 1000;
  paintWord(ms, st);
  if (ms >= t2.t - 60) {
    audio.pause();
    clearTimer();
    listens += 1;
    if (listens >= st.repeat) {
      listens = 0;
      if (cur + 1 >= steps.length) {
        listening = false;
        status('Selesai — semua langkah tuntas.');
        return;
      }
      cur += 1;
      status(`Langkah ${cur} selesai — lanjut otomatis…`);
      setTimeout(() => { if (!listening) playStep(cur); }, 800);
    } else {
      status(`Putaran ${listens}/${st.repeat} — ulang…`);
      setTimeout(() => { if (listening) playStep(cur); }, 400);
    }
  }
}

el('preview').addEventListener('click', preview);
el('start').addEventListener('click', () => { listening = false; listens = 0; playStep(cur); });
el('pause').addEventListener('click', () => {
  audio.pause(); clearTimer(); listening = false; status('Dijeda.');
});
el('next').addEventListener('click', () => { if (cur + 1 < steps.length) { listening = false; listens = 0; playStep(cur + 1); } });
el('restart').addEventListener('click', () => { listening = false; listens = 0; playStep(cur); });
document.addEventListener('keydown', (e) => {
  if (e.code !== 'Space') return;
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
  e.preventDefault();
  if (listening) { audio.pause(); clearTimer(); listening = false; status('Dijeda.'); }
  else playStep(cur);
});

// mulai dengan data dimuat agar preview cepat
ensureData().then(() => status('Data siap — pilih target lalu Lihat rencana.')).catch((e) => status('Data gagal: ' + e.message));
