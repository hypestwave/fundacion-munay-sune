CREATE TABLE IF NOT EXISTS municipality_reference_points (
  dane_municipality VARCHAR(5) NOT NULL PRIMARY KEY,
  department VARCHAR(180) NOT NULL,
  municipality VARCHAR(180) NOT NULL,
  latitude DECIMAL(10,7) NOT NULL,
  longitude DECIMAL(10,7) NOT NULL,
  source_url VARCHAR(500) NOT NULL,
  source_updated_on DATE NOT NULL,
  imported_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX municipality_reference_name_idx(department, municipality)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
ALTER TABLE communities ADD INDEX communities_dane_municipality_idx(dane_municipality);
