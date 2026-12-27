CREATE TABLE IF NOT EXISTS community_media (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  community_id INT UNSIGNED NOT NULL,
  description TEXT NOT NULL,
  image_url VARCHAR(1000),
  image_credit VARCHAR(220),
  image_source_url VARCHAR(1000),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY community_media_community_uq(community_id),
  CONSTRAINT community_media_community_fk FOREIGN KEY(community_id) REFERENCES communities(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
