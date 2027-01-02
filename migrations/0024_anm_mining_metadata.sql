CREATE TABLE IF NOT EXISTS fms_energy_anm_mining_records (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  layer_id SMALLINT UNSIGNED NOT NULL,
  external_id VARCHAR(80) NOT NULL,
  area_ha DECIMAL(16,4) NULL,
  status VARCHAR(180) NULL,
  modality VARCHAR(180) NULL,
  stage VARCHAR(180) NULL,
  minerals TEXT NULL,
  departments TEXT NULL,
  municipalities TEXT NULL,
  registered_on DATE NULL,
  termination_on DATE NULL,
  source_url VARCHAR(1000) NOT NULL,
  source_date DATE NULL,
  record_sha256 CHAR(64) NOT NULL,
  captured_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY energy_anm_layer_external_uq (layer_id, external_id),
  INDEX energy_anm_layer_status_idx (layer_id, status),
  INDEX energy_anm_record_hash_idx (record_sha256)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS fms_energy_anm_mining_snapshots (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  layer_id SMALLINT UNSIGNED NOT NULL,
  external_id VARCHAR(80) NOT NULL,
  record_sha256 CHAR(64) NOT NULL,
  safe_payload JSON NOT NULL,
  source_url VARCHAR(1000) NOT NULL,
  source_date DATE NULL,
  captured_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY energy_anm_snapshot_record_uq (layer_id, external_id, record_sha256),
  INDEX energy_anm_snapshot_date_idx (layer_id, captured_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
