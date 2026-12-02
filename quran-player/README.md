# Qur'an Player (scaffold)

Implementasi contoh dari **[docs/LOGIKA-PEMUTAR-QURAN.md](../docs/LOGIKA-PEMUTAR-QURAN.md)**:
pemutar audio Qur'an dengan program pengulangan (ayat, gabungan, seluruh rentang).

## Menjalankan

Aplikasi ini memakai data milik Al-Kalam di `../data`, jadi harus disajikan dari
**root repositori**, bukan dari folder ini.

```bash
python tools/serve.py 8080 --no-browser
# buka http://127.0.0.1:8080/quran-player/index.html
```

Butuh koneksi untuk audio surah (Tarteel CDN).

## Fitur

- pilih surah + rentang ayat,
- kelompok 2/4/6/8 dan ulangan 3/5/10/20,
- **Lihat rencana**: daftar langkah + perkiraan waktu,
- pemutar: seek ke awal ayat, berhenti di akhir rentang, ulang N kali,
- sorotan rentang (`.hl`) dan kata aktif (`.word`) dari timing QUL,
- tombol Jeda / Langkah berikut / Ulang langkah, serta **Spasi**.

## Struktur

```
index.html          UI
css/style.css       tampilan
js/app.js           data, buildSteps, player, sinkron kata
```

Data yang dipakai:

- `../data/qul/<qari>.json.gz` — timing `f/t/s` per ayat + URL audio surah
- `../data/words.json.gz` — kata Arab/transliterasi/arti

## Batasan scaffold

- Belum ada penyimpanan sesi, mushaf halaman, atau murajaah.
- Audio memakai satu file surah; seek membutuhkan dukungan HTTP Range.
- Belum ada penanganan offline/service worker.

Untuk versi lengkap (mushaf, halaman per-kata, setoran, murajaah), lihat
aplikasi utama Al-Kalam.
