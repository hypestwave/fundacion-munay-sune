CREATE TABLE IF NOT EXISTS fms_energy_ideam_stations (
  station_code VARCHAR(32) NOT NULL PRIMARY KEY,
  station_name VARCHAR(240) NULL,
  category VARCHAR(120) NULL,
  technology VARCHAR(160) NULL,
  status VARCHAR(120) NULL,
  department VARCHAR(120) NULL,
  municipality VARCHAR(160) NULL,
  altitude_m DECIMAL(12,3) NULL,
  latitude DECIMAL(10,7) NULL,
  longitude DECIMAL(10,7) NULL,
  operating_area VARCHAR(180) NULL,
  stream_name VARCHAR(180) NULL,
  hydrological_area VARCHAR(180) NULL,
  hydrological_zone VARCHAR(180) NULL,
  hydrological_subzone VARCHAR(240) NULL,
  managing_entity VARCHAR(240) NULL,
  installed_on DATE NULL,
  suspended_on DATE NULL,
  source_url VARCHAR(1000) NOT NULL,
  record_sha256 CHAR(64) NOT NULL,
  captured_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX energy_ideam_dept_muni_idx (department, municipality),
  INDEX energy_ideam_location_idx (latitude, longitude),
  INDEX energy_ideam_zone_idx (hydrological_zone, hydrological_subzone),
  INDEX energy_ideam_status_idx (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS fms_energy_ideam_station_snapshots (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  station_code VARCHAR(32) NOT NULL,
  record_sha256 CHAR(64) NOT NULL,
  safe_payload JSON NOT NULL,
  source_url VARCHAR(1000) NOT NULL,
  captured_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY energy_ideam_station_snapshot_uq (station_code, record_sha256),
  INDEX energy_ideam_station_snapshot_date_idx (captured_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS fms_energy_ideam_observations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  metric_id VARCHAR(32) NOT NULL,
  station_code VARCHAR(32) NOT NULL,
  sensor_code VARCHAR(48) NOT NULL,
  observed_on DATE NOT NULL,
  unit VARCHAR(32) NULL,
  sensor_description VARCHAR(160) NULL,
  aggregate_value DECIMAL(20,6) NULL,
  mean_value DECIMAL(20,6) NULL,
  minimum_value DECIMAL(20,6) NULL,
  maximum_value DECIMAL(20,6) NULL,
  sample_count INT UNSIGNED NOT NULL DEFAULT 0,
  first_sample_at DATETIME NULL,
  last_sample_at DATETIME NULL,
  source_url VARCHAR(1000) NOT NULL,
  record_sha256 CHAR(64) NOT NULL,
  captured_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY energy_ideam_observation_uq (metric_id, station_code, sensor_code, observed_on),
  INDEX energy_ideam_observation_date_idx (metric_id, observed_on),
  INDEX energy_ideam_observation_station_idx (station_code, observed_on)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS fms_energy_ideam_observation_snapshots (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  metric_id VARCHAR(32) NOT NULL,
  station_code VARCHAR(32) NOT NULL,
  sensor_code VARCHAR(48) NOT NULL,
  observed_on DATE NOT NULL,
  record_sha256 CHAR(64) NOT NULL,
  safe_payload JSON NOT NULL,
  source_url VARCHAR(1000) NOT NULL,
  captured_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY energy_ideam_observation_snapshot_uq (metric_id, station_code, sensor_code, observed_on, record_sha256),
  INDEX energy_ideam_observation_snapshot_date_idx (metric_id, observed_on, captured_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
