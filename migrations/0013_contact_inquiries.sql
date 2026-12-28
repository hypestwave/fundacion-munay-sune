CREATE TABLE IF NOT EXISTS contact_inquiries (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  email VARCHAR(190) NOT NULL,
  organization VARCHAR(220) NULL,
  inquiry_type ENUM('API','COLLABORATION','GENERAL') NOT NULL DEFAULT 'GENERAL',
  subject VARCHAR(220) NOT NULL,
  message TEXT NOT NULL,
  read_at TIMESTAMP NULL,
  notified_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX contact_inquiries_unread_idx(read_at,created_at),
  INDEX contact_inquiries_email_idx(email,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
