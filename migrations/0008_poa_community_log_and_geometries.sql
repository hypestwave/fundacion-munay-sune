CREATE TABLE IF NOT EXISTS poa_interaction_logs (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  poa_id INT UNSIGNED NOT NULL,
  community_id INT UNSIGNED NULL,
  interaction_kind ENUM('REUNION','INTERCAMBIO','VISITA','SEGUIMIENTO','ACUERDO','OTRO') NOT NULL DEFAULT 'INTERCAMBIO',
  occurred_on DATE NOT NULL,
  title VARCHAR(220) NOT NULL,
  summary TEXT NOT NULL,
  source_url VARCHAR(1000),
  visibility ENUM('INTERNAL','PUBLIC') NOT NULL DEFAULT 'INTERNAL',
  created_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX poa_log_timeline_idx(poa_id,occurred_on),
  CONSTRAINT poa_log_poa_fk FOREIGN KEY(poa_id) REFERENCES poas(id) ON DELETE CASCADE,
  CONSTRAINT poa_log_community_fk FOREIGN KEY(community_id) REFERENCES communities(id) ON DELETE SET NULL,
  CONSTRAINT poa_log_creator_fk FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS poa_geometries (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  poa_id INT UNSIGNED NOT NULL,
  community_id INT UNSIGNED NULL,
  label VARCHAR(240) NOT NULL,
  geometry_type ENUM('Polygon','MultiPolygon') NOT NULL,
  geojson_payload LONGTEXT NOT NULL,
  source_url VARCHAR(1000),
  precision_note VARCHAR(220) NOT NULL,
  visibility ENUM('INTERNAL','PUBLIC') NOT NULL DEFAULT 'INTERNAL',
  created_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX poa_geometry_timeline_idx(poa_id,created_at),
  CONSTRAINT poa_geometry_poa_fk FOREIGN KEY(poa_id) REFERENCES poas(id) ON DELETE CASCADE,
  CONSTRAINT poa_geometry_community_fk FOREIGN KEY(community_id) REFERENCES communities(id) ON DELETE SET NULL,
  CONSTRAINT poa_geometry_creator_fk FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
