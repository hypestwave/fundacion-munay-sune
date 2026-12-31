CREATE TABLE IF NOT EXISTS energy_studies_projects (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(220) NOT NULL,
  sector VARCHAR(40) NOT NULL,
  technology VARCHAR(120) NOT NULL,
  phase VARCHAR(80) NOT NULL,
  department VARCHAR(120) NOT NULL,
  municipality VARCHAR(120) NOT NULL,
  latitude DECIMAL(10,7) NULL,
  longitude DECIMAL(10,7) NULL,
  capacity_mw DECIMAL(16,4) NULL,
  voltage_kv DECIMAL(16,4) NULL,
  footprint_ha DECIMAL(16,4) NULL,
  source_url VARCHAR(1000) NOT NULL,
  source_date DATE NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX energy_project_sector_idx (sector)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS energy_environment_observations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  project_id INT UNSIGNED NOT NULL,
  component VARCHAR(80) NOT NULL,
  indicator VARCHAR(120) NOT NULL,
  unit VARCHAR(40) NOT NULL,
  baseline_value DECIMAL(20,6) NULL,
  measured_value DECIMAL(20,6) NOT NULL,
  observed_on DATE NOT NULL,
  method TEXT NOT NULL,
  source_url VARCHAR(1000) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES energy_studies_projects(id),
  INDEX energy_observation_date_idx (project_id, observed_on)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS energy_xm_snapshots (
  metric_id VARCHAR(40) NOT NULL,
  observation_date DATE NOT NULL,
  payload LONGTEXT NOT NULL,
  collected_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (metric_id, observation_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
