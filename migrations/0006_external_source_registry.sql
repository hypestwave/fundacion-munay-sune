CREATE TABLE IF NOT EXISTS observatory_sources (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  source_key VARCHAR(80) NOT NULL,
  title VARCHAR(500) NOT NULL,
  publisher VARCHAR(240) NOT NULL,
  category VARCHAR(120) NOT NULL,
  connector ENUM('SOCRATA','DOCUMENTAL') NOT NULL DEFAULT 'SOCRATA',
  dataset_id CHAR(9),
  source_url VARCHAR(1000) NOT NULL,
  api_url VARCHAR(1000),
  update_frequency VARCHAR(80) NOT NULL DEFAULT 'Mensual · revisar metadatos',
  license_label VARCHAR(180),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  last_sync_at TIMESTAMP NULL,
  last_sync_status ENUM('PENDING','SUCCEEDED','PARTIAL','FAILED','MANUAL') NOT NULL DEFAULT 'PENDING',
  last_sync_count INT UNSIGNED NOT NULL DEFAULT 0,
  last_error TEXT,
  created_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY observatory_source_key_uq(source_key),
  UNIQUE KEY observatory_source_dataset_uq(dataset_id),
  INDEX observatory_source_category_idx(category),
  CONSTRAINT observatory_source_creator_fk FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS source_sync_runs (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  source_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NULL,
  status ENUM('RUNNING','SUCCEEDED','PARTIAL','FAILED') NOT NULL,
  records_received INT UNSIGNED NOT NULL DEFAULT 0,
  records_inserted INT UNSIGNED NOT NULL DEFAULT 0,
  records_updated INT UNSIGNED NOT NULL DEFAULT 0,
  started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  finished_at TIMESTAMP NULL,
  error_message TEXT,
  details TEXT,
  INDEX source_sync_history_idx(source_id,started_at),
  CONSTRAINT source_sync_source_fk FOREIGN KEY(source_id) REFERENCES observatory_sources(id) ON DELETE CASCADE,
  CONSTRAINT source_sync_user_fk FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS source_records (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  source_id INT UNSIGNED NOT NULL,
  external_key VARCHAR(190) NOT NULL,
  payload LONGTEXT NOT NULL,
  payload_hash CHAR(64) NOT NULL,
  source_updated_at VARCHAR(80),
  fetched_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sync_run_id INT UNSIGNED NOT NULL,
  UNIQUE KEY source_record_external_uq(source_id,external_key),
  INDEX source_record_fetched_idx(source_id,fetched_at),
  FULLTEXT KEY source_record_payload_ft(payload),
  CONSTRAINT source_record_source_fk FOREIGN KEY(source_id) REFERENCES observatory_sources(id) ON DELETE CASCADE,
  CONSTRAINT source_record_run_fk FOREIGN KEY(sync_run_id) REFERENCES source_sync_runs(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO observatory_sources(source_key,title,publisher,category,connector,dataset_id,source_url,api_url,update_frequency,license_label,last_sync_status)
VALUES
 ('suin-normas','Lista de normas cargadas en SUIN-Juriscol','Ministerio de Justicia y del Derecho','Normativa y jurisprudencia','SOCRATA','fiev-nid6','https://www.datos.gov.co/d/fiev-nid6','https://datos.gov.co/resource/fiev-nid6.json','Mensual · revisar metadatos','Datos Abiertos Colombia','PENDING'),
 ('jurisprudencia-indigena-consejo-estado','Jurisprudencia indígena del Consejo de Estado','Consejo de Estado · Datos Abiertos Colombia','Pueblos indígenas y jurisprudencia','SOCRATA','shrb-iwqu','https://www.datos.gov.co/d/shrb-iwqu','https://datos.gov.co/resource/shrb-iwqu.json','Mensual · revisar metadatos','Datos Abiertos Colombia','PENDING'),
 ('divipola-dane','DIVIPOLA · códigos y cabeceras municipales','DANE · Datos Abiertos Colombia','Territorio y georreferenciación','SOCRATA','gdxc-w37w','https://www.datos.gov.co/d/gdxc-w37w','https://datos.gov.co/resource/gdxc-w37w.json','Mensual · revisar metadatos','Datos Abiertos Colombia','PENDING'),
 ('mininterior-consulta-previa','Resoluciones, certificaciones y documentos de consulta previa','Ministerio del Interior','Consulta previa','DOCUMENTAL',NULL,'https://www.mininterior.gov.co/2-informacion-de-interes/',NULL,'Revisión mensual · descarga documental manual','Publicación institucional','MANUAL')
ON DUPLICATE KEY UPDATE title=VALUES(title),publisher=VALUES(publisher),category=VALUES(category),source_url=VALUES(source_url),api_url=VALUES(api_url),update_frequency=VALUES(update_frequency),license_label=VALUES(license_label);
