# Audit Fitur: Tarteel 5.82 vs Al-Kalam

Sumber:
- Tarteel: XAPK `com.mmmoussa.iqra` 5.82.0 (React Native). Fitur dibaca dari
  bundle `index.android.bundle`, manifest, dan nama manajer native
  `libNitroTarteel.so` (Session, SpotTest, SRS, Wird, Stats).
- Al-Kalam: aplikasi ini (PWA statis) per build `2026-12-03-modul81`.

Verdict ringkas: **Tarteel unggul di AI bacaan, retensi, dan gamifikasi;
Al-Kalam unggul di keluasan data, privasi/offline, metode hafalan 20×, dan
biaya.** Strategi terbaik: **hibrida** — pertahankan keunggulan kita,
adopsi AI/SRS/gamifikasi sebagai fitur Plus berbayar.

---

## 1. Perbandingan per area

| Area | Tarteel | Al-Kalam | Lebih baik |
|---|---|---|---|
| Teks Qur'an & layout | Mushaf standar + pemilih layout | **604 Madani, 610 IndoPak, 548 Taj** (QUL) | **Al-Kalam** |
| Terjemahan | Beberapa bahasa | **126 terjemahan / 69 bahasa** (QUL) | **Al-Kalam** |
| Tafsir | Tersedia | **20 tafsir / 6 bahasa** (QUL) | **Al-Kalam** |
| Per kata | Word-by-word + audio | Per-kata Arab + arti + transliterasi, zoom | **Al-Kalam** |
| Metode hafalan | Memorization + repeat | **20× per ayat**, kelompok 2–8, gabung, seluruh | **Al-Kalam** |
| Pengikut bacaan (ASR) | **Server STT + alignment kata** | Tilawa on-device (lite) | **Tarteel** |
| Deteksi salah/terlewat | **Word-level, confirmed/resolved** | Tilawa checker (sama-sama word-level) | **Tarteel** (akurasi) |
| Spot Test | **Ada** | Ada (baru, 3 soal acak) | **Tarteel** (lebih matang) |
| SRS / retensi | **Spaced Repetition + insight** | Program 7 hari (Sabaq/Sabqi/Manzil) | **Tarteel** |
| Program harian | Wirds, plans, goals | Target hari ini + program pekan | Tarteel (variasi) |
| Gamifikasi | **Streak, goals, challenge, leaderboard, achievement** | Rapor + streak ringan | **Tarteel** |
| Murajaah terstruktur | Review queue | **Sabaq/Sabqi/Manzil + Beriringan/Wirid/Pasca-Khatam** | **Al-Kalam** (metode) |
| Setoran | Recitation feedback | Setoran tersembunyi + mic on-device | Seimbang |
| Offline | Terbatas | **PWA offline penuh** | **Al-Kalam** |
| Privasi | Audio ke server | **On-device, tanpa akun** | **Al-Kalam** |
| Akun/sinkron | Ya | Tidak (lokal) | **Tarteel** |
| Sosial/guru | Ya (share, leaderboard) | Belum | **Tarteel** |
| Biaya | Langganan | **Gratis** | **Al-Kalam** |
| Pola UI | Sangat rapi, bottom nav | Ringkas, cepat, tapi lebih teknis | **Tarteel** |

---

## 2. Fitur Tarteel yang belum kita punya

Prioritas adopsi:

1. **SRS (spaced repetition)**
   Kartu ayat/halaman dengan interval 1, 3, 7, 14, 30 hari; nilai
   retensi dari Spot Test/setoran. → dampak besar.

2. **Mistake heatmap per kata/ayat**
   Simpan kata yang sering salah/terlewat; tampilkan di rapor.

3. **Goals & streak yang terlihat**
   Target harian (ayat/halaman/menit), streak, pencapaian.

4. **Wirds / bagian harian**
   Bagian kecil harian (mis. ¼ juz) terpisah dari program pekan.

5. **Pemilih layout mushaf di setelan**
   Madani/IndoPak/Taj + ukuran font halaman.

6. **Cloud recitation feedback (opsional)**
   Streaming mic ke server ASR Quran untuk akurasi setara Tarteel;
   butuh biaya GPU.

7. **Berbagi laporan ke guru**
   Ekspor PDF/gambar rapor + rekap kesalahan.

---

## 3. Fitur kita yang tidak dimiliki Tarteel

- 126 terjemahan + 20 tafsir QUL, termasuk per-kata multibahasa.
- Tiga edisi mushaf QUL (Madani/IndoPak/Taj) + per-kata di lembar sebelah.
- Metode **20×** dengan langkah otomatis dan preview waktu.
- Murajaah **Sabaq/Sabqi/Manzil** + metode Beriringan/Wirid/Pasca-Khatam.
- **Offline penuh**, tanpa akun, audio tidak keluar perangkat.
- Gratis dan dapat di-host sendiri (GitHub Pages).

---

## 4. Rekomendasi produk

**Posisi:** “Al-Kalam = Qur'an hafalan offline + data QUL lengkap; Plus =
AI bacaan akurat + retensi.”

| Paket | Isi | Harga usulan (Indonesia) |
|---|---|---|
| **Gratis** | 3 mushaf, 126 terjemahan, 20 tafsir, per-kata, 20×, murajaah 7 hari, setoran on-device, spot test 3 soal | **Rp 0** |
| **Plus bulanan** | Cloud recitation feedback, SRS, heatmap kesalahan, spot test tanpa batas, rapor PDF, sinkron | **Rp 29.000–39.000/bln** |
| **Plus tahunan** | Semua Plus, hemat ~50% | **Rp 249.000–299.000/thn** |
| **Lifetime** | Plus selamanya (kuota AI wajar) | **Rp 699.000–899.000** |
| **Keluarga/guru** | 5 akun + dasbor murid | **Rp 99.000/bln** |

Pembanding: langganan AI Quran global umumnya sekitar **$8–12/bulan**
(±Rp 130–190 ribu). Harga kita di bawahnya karena pasar lokal dan
sebagian fitur tetap offline/gratis.

**Biaya yang perlu ditutup:** server GPU/ASR, penyimpanan audio, sinkron,
biaya payment gateway (~2–3%).

---

## 5. Keputusan

- **Jangan mengejar Tarteel di semua hal.** Kalah di AI cloud dan
  gamifikasi; menang di data, privasi, metode, dan harga.
- **Adopsi bertahap:** SRS → heatmap → goals/streak → wird → cloud ASR
  (Plus).
- **Pertahankan gratis** untuk inti hafalan; jual **akurasi AI** dan
  **retensi**, bukan akses Qur'an.
