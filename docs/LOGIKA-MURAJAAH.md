# Logika Lengkap Murajaah (Mengulang Hafalan)

Dokumen ini adalah **spesifikasi implementasi** untuk modul murajaah: mengulang
hafalan yang sudah ada, membagi seluruh hafalan ke program 1 pekan, dan
menjalankan tiga sesi harian (Sabaq, Sabqi, Manzil) beserta metode murajaah.

Isi:

1. Tujuan & istilah
2. Model data
3. Cakupan hafalan (`scope`)
4. Program mingguan (7 hari)
5. Tiga sesi harian
6. Metode murajaah: Beriringan / Wirid 7 Hari / Pasca-Khatam
7. Masa jeda otomatis
8. Penjadwalan & notifikasi
9. Menandai selesai (efek data)
10. State machine & alur UI
11. Penyimpanan, minggu, dan migrasi
12. Kasus khusus
13. Kontrak fungsi/modul
14. Rencana uji dengan angka acuan
15. Tahapan implementasi
16. Glosarium

---

## 1. Tujuan & istilah

Murajaah = mengulang hafalan lama agar tetap kuat. Berbeda dari **hafalan baru**
(metode 20×), murajaah **tidak menambah hafalan**, hanya memutar ulang halaman
yang sudah masuk cakupan.

| Istilah | Arti |
|---|---|
| **Cakupan (`scope`)** | daftar hafalan pengguna: juz, surat, atau rentang ayat |
| **Program** | pembagian seluruh halaman cakupan ke 7 hari (1 pekan) |
| **Sabaq** | hafalan baru hari ini (yang baru dihafal) |
| **Sabqi** | hafalan 1–3 hari terakhir |
| **Manzil** | hafalan lama, dirotasi 2 pekan (dibagi ke 7 hari) |
| **Metode** | cara memilih halaman: Beriringan, Wirid, Pasca-Khatam |
| **Jeda (break)** | masa istirahat otomatis setelah 10 dan 20 juz |
| **Khatam** | seluruh 30 juz sudah dihafal |

Prinsip:

- **Halaman** adalah satuan kerja (bukan ayat), karena mushaf berbasis halaman.
- Semua perhitungan memakai `pageMap` (peta halaman → ayat), bukan asumsi.
- Tanggal memakai waktu lokal perangkat; pekan memakai **ISO week**.
- Cakupan berubah → program **dibangun ulang**.

---

## 2. Model data

### 2.1 Cakupan

```ts
type Scope = {
  juz: number[];                                  // [1, 2, 30]
  surah: number[];                                // [1, 2, 18]
  ranges: { surah: number; from: number; to: number }[]; // [{surah:2,from:255,to:257}]
};
```

Kunci cakupan (untuk invalidasi program):

```js
function scopeKey(scope) {
  const j = [...scope.juz].sort((a,b)=>a-b).join(',');
  const s = [...scope.surah].sort((a,b)=>a-b).join(',');
  const r = scope.ranges
    .map(x => `${x.surah}:${x.from}-${x.to}`)
    .sort()
    .join(',');
  return `${j}|${s}|${r}`;
}
```

### 2.2 Program

```ts
type Program = {
  days: { pages: number[] }[];   // 7 elemen, indeks 0 = Ahad … 6 = Sabtu
  total: number;                 // jumlah halaman cakupan
  perDay: number;                // ceil(total / 7)
  key: string;                   // scopeKey saat program dibuat
  at: number;                    // timestamp pembuatan
};
```

### 2.3 Catatan harian & status

```ts
type DayRec = {
  pages: number[];        // halaman yang sudah dimurajaah hari ini
  ayahs?: number;
  reviewed?: boolean;
};

type PageRec = {
  status: 'lancar' | 'sedang' | 'lemah';
  perfect: number;
  mistakes: number;
  last: number;
};

type NhLog = {
  at: number; day: string; surah: number; from: number; to: number; ayahs: number;
};
```

`nhLog` = catatan hafalan baru (dipakai Sabaq/Sabqi).

### 2.4 Status sesi & program

```ts
S.sessionDone[weekKey][dayIndex][sessionKey] = timestamp;  // sabaq|sabqi|manzil
S.planDone[weekKey][dayIndex] = timestamp;                 // satu hari program selesai
```

### 2.5 State metode

```ts
type MurajaahState = {
  mode: 'beriringan' | 'wirid' | 'pascakhatam';
  cursor: number;       // posisi rotasi halaman (beriringan)
  breakUntil: number | null;
  breakSet: { '11-20'?: true; '21-30'?: true };
  khatamAt: number | null;
};
```

---

## 3. Cakupan hafalan (`scope`)

### 3.1 Menghitung halaman cakupan

Untuk setiap halaman di `pageMap`, halaman dianggap **masuk cakupan** bila
**salah satu ayat** di halaman itu memenuhi:

- `juz` ayat ada di `scope.juz`, **atau**
- `surah` ayat ada di `scope.surah`, **atau**
- ayat berada di salah satu `scope.ranges`.

```js
function computeScope(pageMap, scope) {
  const juzSet = new Set(scope.juz.map(Number));
  const surSet = new Set(scope.surah.map(Number));
  const inRange = (v) => scope.ranges.some(r =>
    Number(r.surah) === Number(v.surah) &&
    Number(v.ayah) >= r.from && Number(v.ayah) <= r.to);

  const pages = [];
  let ayahs = 0;

  for (const p of pageMap) {
    const verses = p.verses || [];
    if (!verses.length) continue;
    const hit = verses.some(v =>
      juzSet.has(Number(v.juz)) || surSet.has(Number(v.surah)) || inRange(v));
    if (hit) { pages.push(p.page); ayahs += verses.length; }
  }
  pages.sort((a, b) => a - b);
  return { pages, ayahs };
}
```

Catatan:

- Satu halaman bisa memuat ayat dari dua juz/surah; sekali masuk dihitung **satu
  halaman** (tidak dobel).
- `ayahs` hanya informasi; satuan kerja tetap halaman.
- Cakupan kosong → `pages = []`, program `null`, UI menampilkan ajakan mengisi
  cakupan.

---

## 4. Program mingguan (7 hari)

Tujuan: seluruh halaman cakupan dibagi rata ke 7 hari, **berurutan** (tidak
diacak), sehingga selesai dalam 1 pekan.

```js
function buildProgram(pages) {
  const n = pages.length;
  if (!n) return null;

  const base = Math.floor(n / 7);
  const extra = n % 7;
  const days = [];
  let cursor = 0;

  for (let d = 0; d < 7; d++) {
    const size = base + (d < extra ? 1 : 0);
    days.push({ pages: pages.slice(cursor, cursor + size) });
    cursor += size;
  }

  return { days, total: n, perDay: Math.ceil(n / 7) };
}
```

Contoh:

| Total halaman | Pembagian (Ahad…Sabtu) |
|---|---|
| 70 | 10, 10, 10, 10, 10, 10, 10 |
| 73 | 11, 11, 11, 10, 10, 10, 10 |
| 10 | 2, 2, 2, 1, 1, 1, 1 |

Aturan:

- Hari pertama (Ahad) mendapat sisa lebih dulu.
- Program disimpan beserta `key = scopeKey`.
- Bila `scopeKey` berubah → program **wajib dibangun ulang**:

```js
function ensureProgram(scope, saved) {
  if (!scope.pages.length) return null;
  if (saved && saved.key === scopeKey(scope)) return saved;
  return buildProgram(scope.pages);
}
```

---

## 5. Tiga sesi harian

Setiap hari pengguna punya tiga sesi. Isi tiap sesi dihitung dari **catatan
hafalan baru (`nhLog`)** dan **program pekan**.

### 5.1 Sabaq — hafalan baru hari ini

```js
const todayLog = nhLog.filter(x => x.day === todayKey());
let sabaq = unique(todayLog.flatMap(x => rangePages(x.surah, x.from, x.to)));

// fallback: jatah program hari ini
if (!sabaq.length) sabaq = program.days[todayIndex].pages.slice();
```

- `rangePages` = semua halaman yang memuat ayat `from..to` (dari `pageMap`).
- Jika hari ini belum menghafal, Sabaq memakai jatah program hari ini.

### 5.2 Sabqi — ulangan 1–3 hari terakhir

```js
const sabqiSet = new Set();
for (const x of nhLog) {
  if (x.day === todayKey()) continue;
  if (!dayWithin(x.day, 3)) continue;          // <= 3 hari
  for (const pg of rangePages(x.surah, x.from, x.to)) sabqiSet.add(pg);
}
for (const pg of sabaq) sabqiSet.delete(pg);   // jangan dobel dengan Sabaq

let sabqi = [...sabqiSet].sort((a,b)=>a-b);

// fallback: 3 hari program sebelumnya, minus Sabaq
if (!sabqi.length) {
  const fb = new Set();
  for (let k = 1; k <= 3; k++) {
    for (const pg of program.days[(todayIndex - k + 7) % 7].pages) fb.add(pg);
  }
  for (const pg of sabaq) fb.delete(pg);
  sabqi = [...fb].sort((a,b)=>a-b);
}
```

### 5.3 Manzil — hafalan lama, rotasi 7 hari

```js
const all = unique(program.days.flatMap(d => d.pages)).sort((a,b)=>a-b);
const used = new Set([...sabaq, ...sabqi]);
const rest = all.filter(pg => !used.has(pg));

const n = rest.length;
const idx = todayIndex;             // 0..6
const from = Math.floor((idx * n) / 7);
const to = Math.ceil(((idx + 1) * n) / 7);
const manzil = rest.slice(from, to);
```

Contoh `rest = 39` halaman, `idx = 3` (Rabu):

```
from = floor(3 × 39 / 7) = floor(16,71) = 16
to   = ceil (4 × 39 / 7) = ceil (22,28) = 23
manzil = rest[16..22] = 7 halaman
```

Catatan implementasi: rumus `floor/ceil` di atas dapat membuat **satu halaman
muncul di dua hari berurutan** ketika `n` tidak habis dibagi 7. Untuk aplikasi
baru, gunakan pembagian tanpa tumpang tindih:

```js
const from = Math.ceil((idx * n) / 7);
const to   = Math.ceil(((idx + 1) * n) / 7);
```

### 5.4 Hasil sesi harian

```ts
type DailySessions = {
  idx: number;                 // 0..6
  sabaq: number[];
  sabqi: number[];
  manzil: number[];
  done: { sabaq?: number; sabqi?: number; manzil?: number };
};
```

Total halaman hari itu = `sabaq + sabqi + manzil`.

---

## 6. Metode murajaah

Metode menentukan **halaman mana** yang dipilih pada kartu “Metode murajaah”.
Tiga mode:

### 6.1 Beriringan (rotasi)

- Kuota: **4 halaman/hari** bila `juzDone ≤ 10` dan tidak sedang jeda;
  selain itu **8 halaman/hari**.
- Kuota dibatasi `settings.maxPages` bila diisi.
- Halaman diambil dari daftar cakupan secara **melingkar**:

```js
const picked = [];
const cur = state.cursor || 0;
for (let i = 0; i < quota && i < pages.length; i++) {
  picked.push(pages[(cur + i) % pages.length]);
}
```

- Setelah ditandai selesai, `cursor` maju:

```js
state.cursor = (startCursor + picked.length) % pages.length;
```

> Penting: fungsi perencana harus **mengembalikan `startCursor`** (cursor saat
> memilih) agar penambahan cursor benar. Jika tidak, cursor bisa `NaN`/kembali 0.

- Label: `Tahap 1-10`, `Tahap 11-20`, `Tahap 21-30` (+ `· masa jeda`).

### 6.2 Wirid 7 Hari

Pemetaan hari → surat:

| Hari | Kode | Surat |
|---|---|---|
| Ahad | Fa | 1–4 |
| Senin | Mim | 5–9 |
| Selasa | Ya | 10–16 |
| Rabu | Ba | 17–25 |
| Kamis | Syin | 26–36 |
| Jumat | Wau | 37–49 |
| Sabtu | Qaf | 50–114 |

```js
const w = WIRID[new Date().getDay()];
const fromPage = pageOfSurah(w.from);
const toPage   = pageOfSurah(w.to);
for (let pg = fromPage; pg <= toPage && picked.length < 20; pg++) picked.push(pg);
```

- Maksimal **20 halaman** per hari.
- Tidak tergantung cakupan (bisa melebihi cakupan); ini pilihan sadar.

### 6.3 Pasca-Khatam

Aktif setelah 30 juz hafal. `month = floor((now − khatamAt) / 30 hari)`.

| Bulan | Halaman |
|---|---|
| 0 | 10 halaman pertama juz 1 (`half(1)`) |
| 1 | `half(11)` + 8 halaman pertama juz 1 |
| 2 | `half(21)` + 8 juz 1 + 8 juz 11 |
| ≥3 | `half(1)` + `half(2)` (2 juz/hari, ulang 3×) |

`half(j)` = 10 halaman pertama juz `j` (dari `juzPages`).

---

## 7. Masa jeda otomatis

Setelah melewati 10 dan 20 juz, pengguna diberi jeda agar tidak kelelahan:

```js
const bucket = juzDone <= 10 ? '1-10' : juzDone <= 20 ? '11-20' : '21-30';

if (bucket !== '1-10' && !breakSet[bucket]) {
  const days = bucket === '11-20' ? 30 : 60;
  breakUntil = now + days * DAY;
  breakSet[bucket] = true;
}
if (breakUntil && breakUntil <= now) breakUntil = null;
```

Efek:

- Selama `breakUntil > now`: **Sabaq disembunyikan** (ditunda), kuota Beriringan
  menjadi 8 halaman/hari, dan UI menampilkan sisa hari jeda.
- Masa jeda hanya diberikan **sekali** per bucket (`breakSet`).

---

## 8. Penjadwalan & notifikasi

Jam sesi (dapat diubah di pengaturan):

| Sesi | Default |
|---|---|
| Sabaq | 05:00 |
| Sabqi | 16:00 |
| Manzil | 19:30 |

Aturan UI:

- Badge **“waktunya”** muncul bila `sekarang >= jam sesi` dan sesi belum
  ditandai selesai.

Notifikasi (bila izin diberikan):

```js
for (const key of ['sabaq','sabqi','manzil']) {
  const pages = sess[key];
  if (!pages.length || sess.done[key]) continue;
  const diffMin = nowMin - sessionMinutes(key);
  if (diffMin < 0 || diffMin > 90) continue;      // hanya 90 menit setelah jam
  const id = `${todayKey()}:${key}`;
  if (notified[id]) continue;                     // sekali per hari per sesi
  notified[id] = true;
  new Notification(`Al-Kalam — ${name}`, { body: `${pages.length} halaman …` });
}
```

Pengingat umum (bila belum ada murajaah) dikirim setelah `remindHour`
(default 20:00), sekali per hari.

---

## 9. Menandai selesai (efek data)

### 9.1 Satu sesi selesai

```js
bucket = sessionDone()[todayIndex];
bucket[key] = Date.now();

for (const pg of sess[key]) {
  if (!dayRec.pages.includes(pg)) dayRec.pages.push(pg);
  S.pages[pg] = { ...S.pages[pg], status: 'lancar', last: Date.now() };
}
save(); render();
```

### 9.2 Satu hari program selesai

```js
planDone()[todayIndex] = Date.now();
for (const pg of program.days[todayIndex].pages) {
  dayRec.pages.push(pg);                 // tanpa duplikat
  S.pages[pg] = { ...S.pages[pg], status: 'lancar', last: Date.now() };
}
dayRec.ayahs = (dayRec.ayahs || 0) + pages.length;
```

### 9.3 Metode murajaah selesai

```js
for (const pg of plan.pages) {
  dayRec.pages.push(pg);                 // tanpa duplikat
  S.pages[pg] = { ...S.pages[pg], status: 'lancar', last: Date.now() };
}
raporBump('pages', plan.pages.length);   // statistik
cursor = (plan.startCursor + plan.pages.length) % scope.pages.length;
save(); render();
```

---

## 10. State machine & alur UI

```
┌──────────────┐   isi cakupan    ┌──────────────┐
│  SCOPE KOSONG│ ───────────────► │ PROGRAM SIAP │
└──────────────┘                  └──────┬───────┘
                                         │ ensureProgram()
                                         ▼
                              ┌─────────────────────┐
                              │  SESI HARI INI      │
                              │ Sabaq/Sabqi/Manzil  │
                              └───┬─────────┬───────┘
                       "Mulai"    │         │ "Tandai selesai"
                                  ▼         ▼
                         buka halaman   catat done
                         & putar audio  + status halaman
```

Alur pengguna:

1. Buka tab **Murajaah**.
2. Bila cakupan kosong → isi **juz / surat / rentang ayat**.
3. Aplikasi menghitung halaman, membangun program 7 hari, dan menampilkan
   **“Murajaah hari ini”**: Sabaq, Sabqi, Manzil.
4. Tekan **Mulai** pada sesi → halaman pertama dibuka dan audio halaman diputar.
5. Setelah selesai → **Tandai selesai** (status halaman menjadi `lancar`).
6. Tab **Metode** menyediakan Beriringan / Wirid / Pasca-Khatam; tombol
   **Putar halaman pertama** dan **Tandai ulangan selesai**.
7. Strip pekan menampilkan 7 hari; hari yang selesai bertanda ✓.

---

## 11. Penyimpanan, minggu, dan migrasi

### 11.1 Kunci pekan (ISO week)

```js
function weekKey(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((t - y0) / 86400000) + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}
```

- `sessionDone` dan `planDone` **direset otomatis** karena dikunci per pekan.
- `planDone` menyimpan maksimal **12 pekan** terakhir; yang lebih lama dihapus.

### 11.2 Skema penyimpanan

```json
{
  "scope": { "juz": [1], "surah": [], "ranges": [] },
  "program": { "days": [{ "pages": [1,2,3] }], "total": 20, "perDay": 3,
               "key": "1||", "at": 1730000000000 },
  "sessionDone": { "2026-W48": { "0": { "sabaq": 1730000000000 } } },
  "planDone": { "2026-W48": { "0": 1730000000000 } },
  "days": { "2026-11-29": { "pages": [1,2,3], "ayahs": 3 } },
  "pages": { "1": { "status": "lancar", "perfect": 0, "mistakes": 0, "last": 1730000000000 } },
  "methods": {
    "murajaah": { "mode": "beriringan", "cursor": 8, "breakUntil": null,
                  "breakSet": {}, "khatamAt": null }
  }
}
```

Aturan migrasi:

- Versi baru harus mempertahankan `scope` dan `program`.
- Bila `program.key !== scopeKey`, bangun ulang program (jangan pakai jadwal lama).
- Bila `pageMap` berubah (edisi mushaf), halaman bisa bergeser → bangun ulang
  program dan tampilkan peringatan.

---

## 12. Kasus khusus

| Kasus | Penanganan |
|---|---|
| Cakupan kosong | program `null`, tampilkan ajakan mengisi cakupan |
| Halaman < 7 | sebagian hari kosong (0 halaman); tetap 7 hari |
| Rentang ayat tumpang tindih | gabungkan; halaman unik (`Set`) |
| Halaman memuat 2 juz | dihitung sekali; `juzDone` dari union juz |
| `nhLog` kosong | Sabaq = jatah program hari ini |
| `nhLog` lebih dari 3 hari | tidak masuk Sabqi; bisa masuk Manzil |
| Semua halaman terpakai Sabaq+Sabqi | Manzil kosong (boleh) |
| `breakUntil` aktif | Sabaq disembunyikan; kuota 8 |
| Khatam belum 30 juz | mode Pasca-Khatam tidak ditampilkan |
| Ganti pekan | `sessionDone`/`planDone` baru; program tetap |
| `maxPages` diisi | kuota Beriringan = `min(kuota, maxPages)` |
| Mode pemula | hanya Beriringan yang ditampilkan |

---

## 13. Kontrak fungsi/modul

```ts
interface ScopeModel {
  scopeKey(): string;
  scopeEmpty(): boolean;
  computeScope(): Promise<{ pages: number[]; ayahs: number }>;
  buildProgram(): Promise<Program | null>;
  ensureProgram(): Promise<Program | null>;
  weekKey(date?: Date): string;
}

interface MurajaahModel {
  dailySessions(): Promise<DailySessions | null>;
  markSessionDone(key: 'sabaq'|'sabqi'|'manzil'): void;
  murajaahPlan(): Promise<{
    mode: string; label: string; quota: number;
    pages: number[]; startCursor: number; inBreak: boolean;
  } | null>;
  markMurajaahDone(): void;
}
```

Pemisahan modul yang disarankan:

```
data/      pageMap, days, pages, nhLog
scope/     computeScope, scopeKey, buildProgram
sessions/  dailySessions, markSessionDone
methods/   beriringan, wirid, pascakhatam
schedule/  session times, notifications
ui/        kartu sesi, strip pekan, kartu metode
```

---

## 14. Rencana uji dengan angka acuan

### 14.1 Program

| Uji | Harapan |
|---|---|
| 70 halaman | 10 halaman/hari |
| 73 halaman | 11,11,11,10,10,10,10 |
| 10 halaman | 2,2,2,1,1,1,1 |
| cakupan berubah | `ensureProgram` membangun ulang (`key` berbeda) |

### 14.2 Sesi harian (contoh)

Asumsi: program 70 halaman (1–70), hari ini Rabu (`idx=3`), `nhLog` kosong.

```
Sabaq  = program.days[3]            = 31..40   (10)
Sabqi  = hari 0,1,2                 = 1..30    (30)
used   = 31..40 ∪ 1..30
rest   = 41..70                     (30)
Manzil = rest[floor(3*30/7) .. ceil(4*30/7)]
       = rest[12..17]               (6)
```

Total hari itu = 10 + 30 + 6 = 46 halaman.

### 14.3 Beriringan

```
pages = 1..70, cursor = 0, kuota = 8
picked = 1..8
setelah selesai: cursor = (0 + 8) % 70 = 8
```

### 14.4 Jeda

```
juzDone = 9  → tidak ada jeda
juzDone = 11 → breakSet['11-20'] = true, breakUntil = now + 30 hari
juzDone = 21 → breakSet['21-30'] = true, breakUntil = now + 60 hari
```

### 14.5 Notifikasi

- Sabaq 05:00, sekarang 05:45 → notifikasi dikirim (≤90 menit), sekali.
- Sekarang 07:00 → tidak dikirim (lebih dari 90 menit).
- Sesi sudah ditandai selesai → tidak dikirim.

---

## 15. Tahapan implementasi

1. **Data**: `pageMap`, `rangePages`, `juzPages`.
2. **Cakupan**: `computeScope`, `scopeKey`, `buildProgram`.
3. **Sesi**: `dailySessions` (Sabaq → Sabqi → Manzil).
4. **UI sesi**: kartu 3 sesi, tombol Mulai/Selesai, strip pekan.
5. **Metode**: Beriringan (cursor), Wirid, Pasca-Khatam, jeda.
6. **Penjadwalan**: badge waktunya + notifikasi.
7. **Pencatatan**: `sessionDone`, `planDone`, status halaman, rapor.
8. **Pengujian**: tabel §14.

---

## 16. Glosarium

| Istilah | Arti |
|---|---|
| **Sabaq** | pelajaran baru hari ini |
| **Sabqi** | ulangan hafalan 1–3 hari terakhir |
| **Manzil** | hafalan lama yang dirotasi |
| **JuzDone** | jumlah juz yang tercakup hafalan |
| **Kuota** | jumlah halaman per hari pada metode |
| **Cursor** | posisi rotasi halaman Beriringan |
| **Break** | masa jeda setelah 10/20 juz |
| **Khatam** | 30 juz selesai |
| **Pekan ISO** | penomoran pekan Senin–Ahad untuk reset mingguan |
