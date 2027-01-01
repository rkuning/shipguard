CREATE TABLE IF NOT EXISTS model_artifacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    model_key TEXT NOT NULL UNIQUE CHECK (model_key IN ('naive_bayes', 'decision_tree', 'random_forest')),
    display_name TEXT NOT NULL,
    schema_version TEXT NOT NULL,
    artifact_generated_at TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS prediction_batches (
    id TEXT PRIMARY KEY,
    model_artifact_id INTEGER NOT NULL,
    source_type TEXT NOT NULL CHECK (source_type IN ('single', 'batch_csv')),
    total_items INTEGER NOT NULL CHECK (total_items BETWEEN 1 AND 100),
    delayed_count INTEGER NOT NULL CHECK (delayed_count >= 0),
    on_time_count INTEGER NOT NULL CHECK (on_time_count >= 0),
    created_at TEXT NOT NULL,
    FOREIGN KEY (model_artifact_id) REFERENCES model_artifacts(id)
);

CREATE TABLE IF NOT EXISTS prediction_records (
    id TEXT PRIMARY KEY,
    batch_id TEXT NOT NULL,
    row_index INTEGER NOT NULL CHECK (row_index >= 0),
    warehouse_block TEXT NOT NULL CHECK (warehouse_block IN ('A', 'B', 'C', 'D', 'F')),
    mode_of_shipment TEXT NOT NULL CHECK (mode_of_shipment IN ('Flight', 'Road', 'Ship')),
    customer_care_calls INTEGER NOT NULL CHECK (customer_care_calls BETWEEN 1 AND 15),
    customer_rating INTEGER NOT NULL CHECK (customer_rating BETWEEN 1 AND 5),
    cost_of_the_product REAL NOT NULL CHECK (cost_of_the_product >= 1 AND cost_of_the_product <= 10000),
    prior_purchases INTEGER NOT NULL CHECK (prior_purchases BETWEEN 0 AND 100),
    product_importance TEXT NOT NULL CHECK (product_importance IN ('low', 'medium', 'high')),
    gender TEXT NOT NULL CHECK (gender IN ('F', 'M')),
    discount_offered REAL NOT NULL CHECK (discount_offered >= 0 AND discount_offered <= 100),
    weight_in_gms REAL NOT NULL CHECK (weight_in_gms >= 1 AND weight_in_gms <= 50000),
    prediction_code INTEGER NOT NULL CHECK (prediction_code IN (0, 1)),
    prediction_label TEXT NOT NULL CHECK (prediction_label IN ('Berisiko Terlambat', 'Diprediksi Tepat Waktu')),
    prob_terlambat REAL NOT NULL CHECK (prob_terlambat >= 0.0 AND prob_terlambat <= 1.0),
    prob_tepat_waktu REAL NOT NULL CHECK (prob_tepat_waktu >= 0.0 AND prob_tepat_waktu <= 1.0),
    risk_level TEXT NOT NULL CHECK (risk_level IN ('Tinggi', 'Sedang', 'Rendah')),
    recommendation TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (batch_id) REFERENCES prediction_batches(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_prediction_batches_created
    ON prediction_batches (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_prediction_records_batch_row
    ON prediction_records (batch_id, row_index);

CREATE INDEX IF NOT EXISTS idx_prediction_records_risk_created
    ON prediction_records (risk_level, created_at DESC);
