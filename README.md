# ShipGuard

Sistem klasifikasi prediksi ketepatan waktu pengiriman paket e-commerce berbasis web untuk proyek Ujian Akhir Semester (UAS) Mata Kuliah Data Mining (Kelompok 1, Kelas TI-26R1, Universitas Duta Bangsa Surakarta).

## Anggota Kelompok 1

- Gatot Irianto (`260103128`)
- Danang Ipul Basrin (`260103125`)
- Agung Sugiono (`260103120`)

## Layanan Produksi

- **Aplikasi Web (Frontend):** `https://suva.web.id` (Cloudflare Workers Static Assets)
- **REST API (Backend):** `https://api.suva.web.id` (Cloudflare Python Workers + D1 SQLite + Upstash Redis)
- **Dokumentasi Swagger UI:** `https://api.suva.web.id/docs` (spesifikasi OpenAPI 3.1 di `/openapi.json`)

## Struktur Repositori

```txt
ShipGuard/
├── ml-notebooks/   # Eksplorasi data (EDA), pelatihan 4 model (Colab), dan ekspor artefak JSON
│   └── data/       # Dataset publik Kaggle E-Commerce Shipping Data (Train.csv, 10.999 baris)
├── backend/        # REST API Python Flask (Cloudflare Python Workers) & mesin inferensi pure-Python
└── frontend/       # Antarmuka web React 19 + Vite + TypeScript + Tailwind CSS (ID & EN)
```

## Ringkasan Arsitektur

1. **Offline ML Pipeline (`ml-notebooks/`):** Memproses dataset `Train.csv` mengikuti siklus CRISP-DM (dropping `ID`, Stratified Split 80:20, 5-Fold Cross-Validation), membandingkan empat algoritma klasifikasi (Gaussian Naive Bayes, Decision Tree CART, K-Nearest Neighbor, dan Random Forest), lalu mengekspor artefak JSON (`eda_summary.json`, `model_evaluation.json`, `inference_models.json`) beserta verifikasi paritas 100% terhadap Scikit-Learn pada 2.200 data uji.
2. **Backend REST API (`backend/`):** Layanan Python Flask yang menyajikan ringkasan EDA (`GET /v1/eda`), evaluasi 4 model (`GET /v1/models/evaluation`), prediksi tunggal (`POST /v1/predict`), skrining massal (`POST /v1/predict/batch`, maks 100 baris), dan riwayat audit (`GET /v1/predictions/history`) di Cloudflare D1 (3NF) dengan cache Upstash Redis berprefix `shipguard:*`. Inferensi real-time menjalankan pure-Python untuk Random Forest, Decision Tree, dan Naive Bayes di bawah batas CPU 10 ms Cloudflare Workers; KNN dievaluasi penuh di Colab dan ditampilkan di halaman Evaluasi.
3. **Frontend Web App (`frontend/`):** Aplikasi React 19 + TypeScript + Vite + Tailwind CSS v4 dengan komponen shadcn/ui (Radix UI), Recharts, TanStack Table, TanStack Query, dan dukungan dwibahasa (`ID` / `EN`) serta tema terang/gelap. Mencakup 5 halaman utama: Prediksi Tunggal, Batch CSV (drag-and-drop dengan pembersihan UTF-8 BOM), Riwayat Audit, Eksplorasi Data (EDA), dan Evaluasi 4 Model.

## Sumber Dataset

- Prachi Gopalani, *E-Commerce Shipping Data (Customer Analytics)*, Kaggle (`10.999` baris, `12` kolom, target biner `Reached.on.Time_Y.N` dengan `1` = Terlambat `59,67%` dan `0` = Tepat Waktu `40,33%`).

## Menjalankan Secara Lokal

### Backend (`backend/`)

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -e ".[dev]"
cp .env.example .env
PYTHONPATH=src .venv/bin/pytest
PYTHONPATH=src .venv/bin/flask --app shipguard.app:create_app run --host 127.0.0.1 --port 5000
```

### Frontend (`frontend/`)

```bash
cd frontend
npm ci
cp .env.example .env.development
npm test
npm run dev
```

## Status Pengembangan

Pipeline pelatihan Colab (4 algoritma + artefak JSON), layanan backend REST API + Cloudflare D1 + Upstash Redis, dan antarmuka frontend dwibahasa telah selesai diimplementasikan dan diverifikasi dengan rangkaian uji otomatis.
