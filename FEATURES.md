# Al-Kalam — Peta Fitur

Dokumen ini adalah daftar resmi fitur aplikasi, lokasi kode, dan fungsinya.
Perbarui setiap kali fitur ditambah/digabung.

## 1. Membaca Qur'an
| Fitur | Lokasi | Fungsi |
|---|---|---|
| Mushaf halaman | `js/app.js` (`renderPage`) | Merender halaman QUL (Madani/IndoPak/KFGQPC) |
| Tiga edisi mushaf | `js/app.js`, `js/config.js` | 604 Madani, 610 IndoPak, 548 Taj |
| Per-kata | `js/modules/word-page.js` | Panel per-kata (Arab, arti, transliterasi) |
| Terjemahan | `js/app.js`, `js/data.js` | 126 terjemahan QUL |
| Tafsir | `js/app.js` | 20 tafsir QUL |
| Tajwid | `js/app.js` | Warna tajwid & ringkasan halaman |
| Audio ayat/surah | `js/app.js` | Putar, jeda, ulang, kecepatan |
| Cari ayat | `js/app.js` | Pencarian Arab/Indonesia/Inggris |
| Penanda | `js/app.js` | Bookmark halaman/ayat |
| Juz | `js/app.js` | Daftar 30 juz |
| Ukuran font halaman | `js/app.js` (`pageZoom`) | A−/A+ halaman mushaf |
| Tema & tata letak | `js/app.js`, `css/style.css` | Terang/gelap, skin |

## 2. Hafalan
| Fitur | Lokasi | Fungsi |
|---|---|---|
| Metode 20× | `js/hifz.js`, `js/method-player.js` | Ayat → gabungan → seluruh, 20× |
| Metode Repeat | `js/modules/repeat.js` | Ulang halaman/rentang mengikuti bacaan |
| Pemilih metode | `js/hifz.js` (`methodChooserHtml`) | Pilih 20× atau Repeat |
| Hafal dari mushaf | `js/modules/mushaf-hafal.js` | Hafal halaman/rentang/juz langsung |
| Target hari ini | `js/hifz.js` | Halaman/ayat target |
| Cakupan hafalan | `js/modules/scope.js` | Juz/surah/halaman |
| Sesi & langkah | `js/hifz.js`, `js/method-player.js` | Progres, ulang, lanjut |
| Tes Kilat | `js/hifz.js` (`startSpotTest`) | 3 ayat acak, skor |
| Rapor & progres | `js/hifz.js` | Riwayat, grafik retensi |

## 3. Murajaah & retensi
| Fitur | Lokasi | Fungsi |
|---|---|---|
| Program 7 hari | `js/modules/scope.js`, `js/hifz.js` | Sabaq/Sabqi/Manzil |
| SRS | `js/hifz.js` (`srs*`) | Jadwal 1/3/7/14/30/60 hari |
| Wird harian | `js/hifz.js` (`wird*`) | Bagian harian otomatis |
| Retensi | `js/hifz.js` | Risiko lupa per halaman |
| Beriringan/Wirid/Pasca-Khatam | `js/modules/scope.js` | Metode murajaah |

## 4. Setoran & AI
| Fitur | Lokasi | Fungsi |
|---|---|---|
| Setoran halaman/rentang | `js/modules/setoran.js` | Sembunyikan ayat, buka per kata |
| Rekaman mikrofon | `js/tilawa.js`, `js/modules/setoran.js` | Tilawa on-device (lite) |
| Deteksi salah | `js/modules/setoran.js` | Kata salah/terlewat |
| Uji speaker | `js/modules/setoran.js` | Putar ayat target |
| Lanjut menghafal | `js/modules/setoran.js` | Dari setoran ke program 20× |

## 5. Aplikasi & data
| Fitur | Lokasi | Fungsi |
|---|---|---|
| PWA/offline | `sw.js`, `manifest.json` | Cache aset |
| Pengaturan | `js/app.js`, `index.html` | Tema, font, bahasa, qari |
| Bahasa antarmuka | `js/app.js` | ID/EN/MS |
| Gaya transliterasi | `js/modules/word-page.js` | Indonesia vs akademik |
| Pemulihan layar terakhir | `js/app.js` (`saveLastRead`) | Refresh kembali ke posisi |
| Penyimpanan | `js/core/storage.js` | Wrapper localStorage |
| APK Android | `C:\CO\pemrograman\AL KALAM\apk` | WebView build |

## 6. Dokumentasi
| Dokumen | Isi |
|---|---|
| `docs/ARSITEKTUR-MODUL.md` | Arsitektur modul |
| `docs/LOGIKA-PEMUTAR-QURAN.md` | Spesifikasi pemutar |
| `docs/LOGIKA-MURAJAAH.md` | Spesifikasi murajaah |
| `docs/AUDIT-FITUR-TARTEEL-VS-ALKALAM.md` | Perbandingan & roadmap |
