ALTER TABLE fms_energy_studies_projects ADD COLUMN source_key VARCHAR(48) NULL;
ALTER TABLE fms_energy_studies_projects ADD COLUMN external_id VARCHAR(80) NULL;
ALTER TABLE fms_energy_studies_projects ADD COLUMN generation_type VARCHAR(120) NULL;
ALTER TABLE fms_energy_studies_projects ADD COLUMN resource VARCHAR(120) NULL;
ALTER TABLE fms_energy_studies_projects ADD COLUMN registered_on DATE NULL;
ALTER TABLE fms_energy_studies_projects ADD COLUMN construction_start_date DATE NULL;
ALTER TABLE fms_energy_studies_projects ADD COLUMN operation_date DATE NULL;
ALTER TABLE fms_energy_studies_projects ADD COLUMN valid_until DATE NULL;
ALTER TABLE fms_energy_studies_projects ADD COLUMN regulatory_framework VARCHAR(180) NULL;
ALTER TABLE fms_energy_studies_projects ADD COLUMN validity_reason VARCHAR(255) NULL;
ALTER TABLE fms_energy_studies_projects ADD COLUMN source_sha256 CHAR(64) NULL;
ALTER TABLE fms_energy_studies_projects ADD UNIQUE INDEX energy_project_source_external_uq (source_key, external_id);

CREATE TABLE IF NOT EXISTS fms_energy_source_sync_runs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  source_key VARCHAR(48) NOT NULL,
  source_url VARCHAR(1000) NOT NULL,
  source_date DATE NULL,
  source_sha256 CHAR(64) NOT NULL,
  file_size_bytes BIGINT UNSIGNED NOT NULL DEFAULT 0,
  imported_rows INT UNSIGNED NOT NULL DEFAULT 0,
  status VARCHAR(24) NOT NULL,
  message VARCHAR(500) NULL,
  started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finished_at TIMESTAMP NULL,
  UNIQUE KEY energy_source_run_hash_uq (source_key, source_sha256),
  INDEX energy_source_run_date_idx (source_key, source_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
