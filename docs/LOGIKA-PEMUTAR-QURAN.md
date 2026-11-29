# Logika Lengkap Pemutar Qur'an (Qur'an Player)

Dokumen ini adalah **spesifikasi implementasi**, bukan ringkasan. Tujuannya agar
programmer lain bisa membangun aplikasi pemutar Qur'an dengan perilaku yang sama
tanpa harus membaca kode aplikasi Al-Kalam.

Isi:

1. Ruang lingkup & prinsip
2. Sumber data & bentuk datanya
3. Model waktu (milidetik absolut)
4. Model program: segmen → langkah → sesi
5. Algoritma pembuatan langkah (pseudo-code)
6. State machine pemutar
7. Mesin audio (seek, play, loop, advance)
8. Sinkronisasi tampilan (mushaf, kata, halaman per-kata)
9. Kontrol pengguna (tombol, keyboard, klik-2×)
10. Penyimpanan & resume
11. Penanganan kasus khusus
12. Antarmuka modul (kontrak fungsi)
13. Rencana pengujian & angka acuan
14. Tahapan implementasi
15. Glosarium

---

## 1. Ruang lingkup & prinsip

Aplikasi memutar audio Qur'an dengan **program pengulangan** untuk hafalan:

- pengguna memilih target (halaman / surat-ayat / jumlah ayat),
- aplikasi menyusun daftar **langkah** (ayat tunggal, gabungan beberapa ayat,
  lalu seluruh rentang),
- setiap langkah diulang **N kali** (default 20),
- audio diputar dari **satu file surah**, lalu **seek** ke waktu ayat,
- sorotan kata/ayat dan halaman per-kata mengikuti **waktu audio**.

Prinsip wajib:

1. **Satu sumber waktu**: `audio.currentTime` (detik) dan timing QUL (milidetik)
   adalah kebenaran tunggal. Jangan menentukan ayat aktif dari tebakan UI.
2. **Satu file audio per surah** (bukan per ayat). Semua ayat memakai file itu.
3. **Timing bersifat absolut** di dalam file surah: ayat ke-6 dan ke-7 punya
   `f`/`t` yang terus bertambah (bukan 0..durasi per ayat).
4. **Program tidak mengubah audio**: hanya `seek`, `play`, `pause`.
5. **Idempoten**: memanggil `playStep` dua kali harus membatalkan yang lama
   (token), tidak menumpuk timer/audio.

---

## 2. Sumber data & bentuk datanya

### 2.1 Timing QUL per surah

Satu file per qari, mis. `data/qul/alafasy.json.gz`:

```json
{
  "recitation": "alafasy",
  "audio": "https://.../surah/alafasy/murattal/mp3/002.mp3",
  "verses": {
    "2:6": {
      "f": 55180,
      "t": 67660,
      "s": [[1, 55380, 56380], [2, 56380, 57300], "..."]
    },
    "2:7": {
      "f": 67860,
      "t": 80900,
      "s": [[1, 68060, 68460], "..."]
    }
  }
}
```

Definisi:

| Field | Arti |
|---|---|
| `f` | waktu **mulai** ayat (ms) di dalam file surah |
| `t` | waktu **selesai** ayat (ms) |
| `s` | daftar kata: `[indexKata, mulaiMs, selesaiMs]` |

Catatan:

- `s[0]` adalah nomor kata **1-based** sesuai urutan kata ayat.
- Semua angka **milidetik absolut** dalam file surah.
- Ayat berikutnya biasanya mulai sedikit setelah `t` ayat sebelumnya (jeda).

### 2.2 Peta halaman (`pageMap`)

```json
[{
  "page": 3,
  "verses": [
    { "verse_key": "2:6", "surah": 2, "ayah": 6 },
    { "verse_key": "2:7", "surah": 2, "ayah": 7 }
  ]
}]
```

Dipakai untuk: mengetahui ayat apa saja di satu halaman, halaman mana yang
memuat ayat tertentu, dan menentukan halaman per-kata.

### 2.3 Kata (`words`)

```json
{
  "2:6": [
    { "ar": "إِنَّ", "tl": "inna", "tr": "Indeed" },
    { "ar": "ٱلَّذِينَ", "tl": "alladhina", "tr": "those who" }
  ]
}
```

- `ar` teks Arab, `tl` transliterasi, `tr` arti (default Inggris).
- Arti per bahasa lain dapat diambil dari API kata (opsional), lihat §8.3.

### 2.4 Layout halaman (`layout`) — opsional

```json
{
  "pages": {
    "3": {
      "lines": [
        [["2:6", 1, "ﱁ", 0], ["2:6", 2, "ﱂ", 0]],
        [["2:7", 1, "ﱆ", 0]]
      ]
    }
  }
}
```

`[verseKey, indexKata, glyph, flagAkhirAyat]`. Dipakai bila ingin menampilkan
per-kata mengikuti baris mushaf.

### 2.5 Audio surah

```
GET https://audio-cdn.tarteel.ai/quran/surah/<qari>/murattal/mp3/<surah-3digit>.mp3
```

Satu elemen `Audio` dipakai ulang untuk semua langkah.

---

## 3. Model waktu (milidetik absolut)

Contoh nyata surah 2, qari Alafasy:

```
2:6 : f = 55.180 s, t = 67.660 s, durasi = 12.480 s
2:7 : f = 67.860 s, t = 80.900 s, durasi = 13.040 s
gabung 2:6–2:7 : 55.180 s → 80.900 s, durasi = 25.720 s
```

Perhitungan:

```
durasi(step)      = t(ayat terakhir) - f(ayat pertama)
durasiLangka(20)  = durasi(step) × repeat
langkah 2:6 ×20   = 12,48 s × 20 = 249,6 s  (4 m 9,6 s)
langkah 2:7 ×20   = 13,04 s × 20 = 260,8 s  (4 m 20,8 s)
gabung ×20        = 25,72 s × 20 = 514,4 s  (8 m 34,4 s)
total 3 langkah   = 1.024,8 s ≈ 17 m 5 s
```

Aturan konversi:

```
ms  = audio.currentTime * 1000
detik = ms / 1000
```

Jangan membandingkan `currentTime` (detik) langsung dengan `f`/`t` (ms).

---

## 4. Model program: segmen → langkah → sesi

### 4.1 Segmen

Segmen adalah rentang ayat yang diminta pengguna:

```json
{ "surah": 2, "from": 6, "to": 7 }
```

Bisa lebih dari satu segmen (mis. halaman memuat dua surah).

### 4.2 Langkah

```ts
type Step = {
  kind: 'ayah' | 'group' | 'all';
  surah: number;
  from: number;   // ayat awal
  to: number;     // ayat akhir (sama dengan from untuk kind 'ayah')
  repeat: number; // jumlah putaran untuk langkah ini
};
```

Contoh untuk 2:6–2:7 dengan `group = 2`:

```json
[
  { "kind": "ayah",  "surah": 2, "from": 6, "to": 6, "repeat": 20 },
  { "kind": "ayah",  "surah": 2, "from": 7, "to": 7, "repeat": 20 },
  { "kind": "group", "surah": 2, "from": 6, "to": 7, "repeat": 20 }
]
```

Untuk 2:6–2:10 dengan `group = 2` (lebih dari satu kelompok), tambah `all`:

```json
[
  { "kind": "ayah",  "from": 6, "to": 6 },
  { "kind": "ayah",  "from": 7, "to": 7 },
  { "kind": "group", "from": 6, "to": 7 },
  { "kind": "ayah",  "from": 8, "to": 8 },
  { "kind": "ayah",  "from": 9, "to": 9 },
  { "kind": "group", "from": 8, "to": 9 },
  { "kind": "ayah",  "from": 10, "to": 10 },
  { "kind": "all",   "from": 6, "to": 10 }
]
```

### 4.3 Sesi

```ts
type Session = {
  mode: 'ayat' | 'page' | 'range' | 'amount';
  surah: number;
  from: number;
  to: number;
  count?: number;
  group: number;          // 2 | 4 | 6 | 8
  repeat: number;         // default 20
  segments: Segment[];
  steps: Step[];
  step: number;           // indeks langkah aktif (0-based)
  listens: number;        // putaran selesai pada langkah aktif
  listening: boolean;     // audio sedang diputar
};
```

---

## 5. Algoritma pembuatan langkah

```js
function buildSteps(segments, group, repeat) {
  const steps = [];
  for (const seg of segments) {
    // 1) pecah segmen menjadi kelompok berukuran `group`
    const groups = [];
    for (let a = seg.from; a <= seg.to; a += group) {
      groups.push({ from: a, to: Math.min(seg.to, a + group - 1) });
    }

    // 2) untuk setiap kelompok: ayat satu-satu, lalu gabungannya
    for (const g of groups) {
      for (let a = g.from; a <= g.to; a++) {
        steps.push({ kind: 'ayah', surah: seg.surah, from: a, to: a, repeat });
      }
      if (g.to > g.from) {
        steps.push({ kind: 'group', surah: seg.surah, from: g.from, to: g.to, repeat });
      }
    }

    // 3) jika ada lebih dari satu kelompok: seluruh segmen
    if (groups.length > 1) {
      steps.push({ kind: 'all', surah: seg.surah, from: seg.from, to: seg.to, repeat });
    }
  }
  return steps;
}
```

Aturan tambahan:

- `repeat` melekat pada setiap langkah (boleh berbeda per langkah).
- `group` minimal 2; jika `to - from + 1 == 1`, hasilnya satu langkah ayat.
- Urutan langkah **tidak boleh diacak**; selalu naik ayat, lalu gabungan.

Perhitungan perkiraan waktu:

```js
function estimateMs(step, times) {
  const t1 = times[`${step.surah}:${step.from}`];
  const t2 = times[`${step.surah}:${step.to}`];
  return (t2.t - t1.f) * step.repeat;
}
```

Tampilkan total semua langkah pada layar pratinjau.

---

## 6. State machine pemutar

```
        ┌──────────┐  pilih target & langkah   ┌──────────┐
        │  IDLE    │ ─────────────────────────► │ PREVIEW  │
        └──────────┘                            └────┬─────┘
                                                     │ "Mulai"
                                                     ▼
        ┌──────────┐   tombol Jeda           ┌─────────────┐
        │  PAUSED  │ ◄────────────────────── │  PLAYING    │
        └────┬─────┘                         └──┬───────┬──┘
             │ "Lanjut"                         │       │ putaran habis
             └──────────────────────────────────┘       ▼
                                              ┌──────────────────┐
                                              │ STEP_TRANSITION  │
                                              └───────┬──────────┘
                                                      │ 800 ms
                                                      ▼
                                              langkah berikutnya / FINISHED
```

Status turunan yang harus disimpan:

- `step` (indeks), `listens` (selesai), `listening` (audio benar-benar play).
- `token` internal untuk membatalkan tick lama.

Kejadian (events) minimum:

| Event | Kapan |
|---|---|
| `step-start` | sebelum audio langkah diputar |
| `word` | setiap kata masuk waktunya |
| `listen-complete` | satu putaran selesai |
| `step-complete` | putaran mencapai `repeat` |
| `session-complete` | langkah terakhir selesai |
| `audio-error` | file/timing gagal |

---

## 7. Mesin audio

### 7.1 Persiapan

```js
const audio = new Audio();
audio.preload = 'auto';

async function loadSurah(surah, qari) {
  const url = getSurahAudioUrl(surah, qari);
  if (audio.src !== url) {
    audio.src = url;
    audio.load();
  }
  await waitFor(audio, 'loadedmetadata', 15000); // atau readyState >= 1
}
```

### 7.2 Memulai satu langkah

```js
async function playStep(session, stepIndex) {
  const token = ++runtime.token;      // batalkan tick sebelumnya
  clearInterval(runtime.timer);

  const st = session.steps[stepIndex];
  const t1 = times[`${st.surah}:${st.from}`];
  const t2 = times[`${st.surah}:${st.to}`];
  if (!t1 || !t2) throw new Error('timing tidak tersedia');

  await loadSurah(st.surah, qari);
  if (token !== runtime.token) return; // sudah dibatalkan

  audio.currentTime = t1.f / 1000 + 0.01; // +10 ms agar tidak jatuh di batas
  paintRange(st);                          // sorot seluruh ayat langkah
  await audio.play();                      // bisa ditolak autoplay

  session.listening = true;
  runtime.timer = setInterval(() => tick(session, st, t1, t2, token), 250);
  emit('step-start', st);
}
```

### 7.3 Tick (jantung pemutar)

```js
function tick(session, st, t1, t2, token) {
  if (token !== runtime.token) return;          // langkah sudah diganti
  if (!session.listening) return;
  if (!session.steps[session.step]) return;

  const ms = audio.currentTime * 1000;
  paintWord(st, ms);                            // sorotan kata

  if (ms >= t2.t - 60) {                        // akhir ayat terakhir
    audio.pause();
    clearInterval(runtime.timer);
    session.listens += 1;
    emit('listen-complete', session.listens);

    if (session.listens >= st.repeat) {
      session.listens = 0;
      session.listening = false;
      emit('step-complete', st);
      advance(session);                         // langkah berikutnya
    } else {
      // ulangi langkah yang sama dari awal
      audio.currentTime = t1.f / 1000 + 0.01;
      audio.play().catch(reportAudioError);
      runtime.timer = setInterval(() => tick(session, st, t1, t2, token), 250);
    }
  }
}
```

Catatan penting:

- Ambang `-60 ms` mencegah tick terlewat karena interval 250 ms.
- Setelah `pause`, `currentTime` tidak berubah; untuk mengulang **wajib seek**
  kembali ke `t1.f`.
- `step` **tidak boleh** berubah di dalam tick tanpa menghentikan timer lama.

### 7.4 Lanjut langkah

```js
function advance(session) {
  if (session.step + 1 >= session.steps.length) {
    emit('session-complete');
    return;
  }
  session.step += 1;
  session.listens = 0;
  save(session);
  setTimeout(() => {
    if (session.listening) return;  // pengguna sudah menekan lanjut
    playStep(session, session.step);
  }, 800);
}
```

### 7.5 Jeda / lanjut / ulang / lompat

```js
function pause(session) {
  audio.pause();
  clearInterval(runtime.timer);
  session.listening = false;
  save(session);
}

function resume(session) {
  if (session.listening) return;
  const st = session.steps[session.step];
  const t1 = times[`${st.surah}:${st.from}`];
  const t2 = times[`${st.surah}:${st.to}`];
  if (!t1 || !t2) return;
  session.listening = true;
  audio.play();
  const token = ++runtime.token;
  runtime.timer = setInterval(() => tick(session, st, t1, t2, token), 250);
}

function restartStep(session) {
  session.listens = 0;
  playStep(session, session.step);
}

function goToStep(session, index) {
  session.step = clamp(index, 0, session.steps.length - 1);
  session.listens = 0;
  session.listening = false;
  save(session);
  playStep(session, session.step);
}
```

### 7.6 Kunci audio

Hanya satu sumber audio boleh berbunyi (pemutar baca vs metode hafalan).
Gunakan kunci global:

```js
AudioLock.acquire('method', () => stopMethod()); // saat pemutar baca main
```

---

## 8. Sinkronisasi tampilan

### 8.1 Sorotan rentang (satu langkah)

```js
function paintRange(st) {
  clearClass('.mw', 'mt-hl');
  for (let a = st.from; a <= st.to; a++) {
    document.querySelectorAll(`.mw[data-v="${st.surah}:${a}"]`)
      .forEach(el => el.classList.add('mt-hl'));
  }
}
```

### 8.2 Sorotan kata

Setiap kata punya `data-v="surah:ayah"` dan urutan dalam DOM sesuai nomor kata.

```js
function locateWord(steps, ms) {           // steps = langkah (dengan segs)
  let hit = null;
  for (const st of steps) {
    if (ms < st.from - 120 || ms > st.to + 250) continue;
    for (const [idx, start, end] of st.segs) {
      if (ms >= start - 60 && ms <= end + 120) hit = { vk: st.vk, w: idx };
    }
  }
  return hit;  // null jika di jeda antar ayat
}

function paintWord(stepSegments, ms) {
  const hit = locateWord(stepSegments, ms);
  clearClass('.mw', 'mt-word');
  if (!hit) return;
  // tandai di semua wadah (mushaf dan halaman per-kata)
  document.querySelectorAll('.scan-sheet, .word-page').forEach(scope => {
    scope.querySelectorAll(`.mw[data-v="${hit.vk}"]`)
      .forEach((el, i) => { if (i + 1 === hit.w) el.classList.add('mt-word'); });
  });
  emit('word', hit);
}
```

Bentuk `stepSegments`:

```js
[
  { vk: '2:6', from: 55180, to: 67660, segs: [[1,55380,56380], ...] },
  { vk: '2:7', from: 67860, to: 80900, segs: [[1,68060,68460], ...] }
]
```

### 8.3 Halaman per-kata: ayat aktif dari waktu audio

Jangan bergantung pada kelas CSS untuk menentukan ayat per-kata. Hitung
langsung dari waktu:

```js
function audioAyah(session, audio, times) {
  if (!audio.src || audio.paused) return null;
  const ms = audio.currentTime * 1000;
  const st = session.steps[session.step];
  for (let a = st.from; a <= st.to; a++) {
    const vk = `${st.surah}:${a}`;
    const t = times[vk];
    if (t && ms >= t.f - 150 && ms <= t.t + 250) return vk;
  }
  return null;
}
```

Setiap 150 ms:

1. `vk = audioAyah(...)`.
2. Bila `vk` berubah → **render/gulir** halaman per-kata ke ayat itu.
3. Bila `vk` tidak ada di halaman yang sedang dirender → cari halaman lewat
   `pageMap`, render ulang halaman tersebut.
4. Cadangan bila audio belum siap: baca `.mw.mt-word` terakhir di mushaf.

Arti per kata (opsional, multibahasa):

```
GET https://api.qurancdn.com/api/qdc/verses/by_key/<vk>
    ?words=true&word_fields=text_uthmani,translation
    &word_translation_language=<kode>
```

Pemetaan kode: `id, en, ur, tr, ...`. Jika tidak tersedia → fallback `en`.

### 8.4 Gulir

- Mushaf: bila kata aktif keluar jendela ±70 px, gulir agar di tengah.
- Per-kata: bila ayat/kata aktif keluar jendela ±80 px, gulir container
  per-kata (`scrollTo`, bukan `scrollIntoView`, agar tidak menggeser dokumen).
- Saat pindah ayat, posisi gulir per-kata direset ke atas ayat itu.

---

## 9. Kontrol pengguna

| Kontrol | Aksi |
|---|---|
| **Jeda / Lanjut** | `pause()` / `resume()` |
| **Spasi** | sama dengan Jeda/Lanjut |
| **Shift + Spasi** | langkah berikutnya |
| **Langkah berikutnya** | `goToStep(step+1)` |
| **Ulang langkah** | `restartStep()` (listens = 0) |
| **Kembali** | simpan sesi, keluar ke tab hafalan |
| **Klik 2× baris langkah** | `goToStep(index)` |
| **Klik 2× ayat/kata mushaf** | buat sesi satu ayat (repeat default) lalu mainkan |

Semua aksi harus memanggil `save(session)` dan memperbarui UI.

---

## 10. Penyimpanan & resume

Minimal (localStorage):

```json
{
  "version": 2,
  "session": {
    "surah": 2, "from": 6, "to": 7, "group": 2, "repeat": 20,
    "segments": [{ "surah": 2, "from": 6, "to": 7 }],
    "steps": [ { "kind": "ayah", "surah": 2, "from": 6, "to": 6, "repeat": 20 }, "..." ],
    "step": 2, "listens": 7, "listening": false
  }
}
```

Aturan:

- Simpan setiap perubahan `step`, `listens`, `listening`.
- `listening` **jangan** dipulihkan menjadi `true` saat load; audio harus
  dimulai ulang oleh interaksi pengguna.
- Sediakan migrasi dari versi lama (mis. `v1` → `v2`).
- Sediakan tombol “Lanjutkan sesi” yang memuat sesi dan memanggil
  `playStep(step)`.

---

## 11. Penanganan kasus khusus

| Kasus | Penanganan |
|---|---|
| Timing ayat tidak ada | tampilkan pesan, hentikan langkah, jangan memutar audio |
| Audio gagal dimuat | pesan + tombol coba lagi; jangan menandai `listening` |
| Autoplay ditolak browser | `listening=false`, minta pengguna menekan sekali lagi |
| Halaman per-kata tidak ada (satu halaman) | sembunyikan panel per-kata, jangan error |
| Ayat panjang melebihi layar | per-kata menggulir ke kata aktif |
| Langkah melewati halaman | `pageMap` menentukan halaman baru; render ulang |
| Tab disembunyikan | audio boleh lanjut; interval tetap; saat kembali, hitung ulang ayat dari `currentTime` |
| Ganti qari saat sesi | hentikan audio, muat file qari baru, seek ulang |
| Sesi selesai | tampilkan status selesai; jangan otomatis mengulang step terakhir |

---

## 12. Antarmuka modul (kontrak fungsi)

```ts
interface Times { [vk: string]: { f: number; t: number; s: [number, number, number][] } }

interface Player {
  loadSession(s: Session): void;
  playStep(index: number): Promise<void>;
  pause(): void;
  resume(): void;
  next(): void;
  restart(): void;
  goToStep(index: number): void;
  stepInfo(): Step | null;
  audio(): HTMLAudioElement;
}

interface Sync {
  onWord(handler: (vk: string, word: number) => void): void;
  onStep(handler: (step: Step) => void): void;
  currentAyahFromAudio(): string | null;
}
```

Pemisahan modul yang disarankan:

```
data/       times, pageMap, words, translations
program/    buildSteps, estimateMs
player/     audio engine, tick, loop, token
sync/       locateWord, audioAyah, scroll
ui/         mushaf, per-kata, session bar, preview modal
storage/    load/save/migrate session
```

---

## 13. Rencana pengujian & angka acuan

Gunakan surah 2 ayat 6–7, qari Alafasy (angka dari §3).

| Uji | Harapan |
|---|---|
| `buildSteps(2:6–2:7, group=2, repeat=20)` | 3 langkah: ayat 6, ayat 7, gabung 6–7 |
| `buildSteps(2:6–2:10, group=2)` | 8 langkah termasuk `all` 6–10 |
| estimasi total 3 langkah | ≈ 1.024,8 s (17 m 5 s) |
| mulai langkah gabung | `audio.currentTime` ≈ 55,19 s |
| pada 60 s | kata 2:6 tersorot |
| pada 70 s | kata 2:7 tersorot; per-kata menampilkan 2:7 |
| pada 80,9 s | putaran +1; jika < 20 → seek 55,19 s |
| putaran ke-20 | pindah ke langkah berikutnya (atau selesai) |
| pause di 70 s lalu lanjut | audio meneruskan dari 70 s, bukan dari awal |
| ulang langkah | `listens=0`, audio seek ke awal langkah |
| klik 2× ayat 2:9 | sesi baru 1 ayat, repeat 20, mulai di 2:9 |

Verifikasi UI:

- `.mt-hl` hanya pada ayat-ayat langkah.
- `.mt-word` hanya satu kata (per wadah).
- per-kata menampilkan ayat yang sama dengan `audioAyah()`.
- tidak ada timer ganda: ganti langkah 5× cepat, hanya satu audio berbunyi.

---

## 14. Tahapan implementasi

1. **Data & timing**: muat `times`, `pageMap`, `words`; fungsi `times[vk]`.
2. **Program**: `buildSteps`, pratinjau, estimasi waktu.
3. **Player inti**: load surah, seek, play, tick, repeat, advance, token.
4. **Sorotan mushaf**: `paintRange`, `locateWord`, `paintWord`.
5. **Per-kata**: render ayat/halaman, `audioAyah`, gulir.
6. **Kontrol**: tombol, spasi, klik-2×, lompat langkah.
7. **Penyimpanan**: save/resume/migrasi.
8. **Kasus khusus**: error audio, autoplay, halaman tunggal.
9. **Pengujian**: tabel §13.

---

## 15. Glosarium

| Istilah | Arti |
|---|---|
| **Segmen** | rentang ayat yang diminta pengguna |
| **Langkah (step)** | satu unit pemutaran: ayat tunggal, gabungan, atau seluruh segmen |
| **Putaran (listen)** | satu kali pemutaran penuh sebuah langkah |
| **Repeat** | jumlah putaran per langkah |
| **Seek** | melompat ke posisi waktu tertentu di file audio |
| **Timing QUL** | data `f/t/s` per ayat dan per kata |
| **Token** | penanda untuk membatalkan tick lama saat langkah berganti |
| **Per-kata** | tampilan kata Arab + arti (dan transliterasi) untuk halaman/ayat aktif |
