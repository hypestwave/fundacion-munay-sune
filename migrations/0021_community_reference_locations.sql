CREATE TABLE IF NOT EXISTS community_reference_locations (
  community_id INT UNSIGNED NOT NULL PRIMARY KEY,
  latitude DECIMAL(10,7) NOT NULL,
  longitude DECIMAL(10,7) NOT NULL,
  precision_level VARCHAR(40) NOT NULL DEFAULT 'POPULATED_CENTER',
  place_label VARCHAR(180) NOT NULL,
  source_url VARCHAR(500) NOT NULL,
  source_updated_on DATE NOT NULL,
  imported_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX community_reference_place_idx(place_label),
  CONSTRAINT community_reference_locations_community_fk FOREIGN KEY (community_id) REFERENCES communities(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
