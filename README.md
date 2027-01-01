# ShipGuard

Sistem klasifikasi prediksi ketepatan waktu pengiriman paket e-commerce berbasis web untuk proyek Ujian Akhir Semester (UAS) Mata Kuliah Data Mining (Kelompok 1, Kelas TI-26R1, Universitas Duta Bangsa Surakarta).

## Anggota Kelompok 1

- Gatot Irianto (`260103128`)
- Danang Ipul Basrin (`260103125`)
- Agung Sugiono (`260103120`)

## Struktur Repositori

```txt
ShipGuard/
├── ml-notebooks/   # Eksplorasi data (EDA), pelatihan 4 model (Colab), dan ekspor artefak JSON
│   └── data/       # Dataset publik Kaggle E-Commerce Shipping Data (Train.csv, 10.999 baris)
├── backend/        # REST API Python Flask (Cloudflare Python Workers) & mesin inferensi ringan
└── frontend/       # Antarmuka web React + Vite + TypeScript + Tailwind CSS
```

## Ringkasan Arsitektur

1. **Offline ML Pipeline (`ml-notebooks/`):** Memproses dataset `Train.csv` mengikuti siklus CRISP-DM, membandingkan empat algoritma klasifikasi (Naive Bayes, Decision Tree, K-Nearest Neighbor, dan Random Forest) dengan Scikit-Learn, lalu mengekspor tiga artefak JSON (`eda_summary.json`, `model_evaluation.json`, `inference_models.json`).
2. **Backend REST API (`backend/`):** Layanan Python Flask yang menyajikan data ringkasan EDA, hasil evaluasi 4 algoritma, serta endpoint prediksi tunggal (`POST /api/predict`) dan massal (`POST /api/predict/batch`) berbasis pure Python untuk model Naive Bayes, Decision Tree, dan Random Forest.
3. **Frontend Web App (`frontend/`):** Aplikasi React + TypeScript + Vite untuk menampilkan dashboard eksplorasi data, perbandingan metrik evaluasi 4 model, formulir simulasi prediksi pesanan baru, dan skrining batch CSV.

## Sumber Dataset

- Prachi Gopalani, *E-Commerce Shipping Data (Customer Analytics)*, Kaggle (`10.999` baris, `12` kolom, target biner `Reached.on.Time_Y.N` dengan `1` = Terlambat dan `0` = Tepat Waktu).

## Status Pengembangan

Tahap inisialisasi struktur repositori dan dataset acuan. Implementasi notebook pelatihan, layanan backend API, dan antarmuka frontend menyusul pada tahap pengerjaan berikutnya.
