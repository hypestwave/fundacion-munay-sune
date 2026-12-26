CREATE TABLE IF NOT EXISTS source_documents (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  source_id INT UNSIGNED NOT NULL,
  document_key CHAR(64) NOT NULL,
  title VARCHAR(500) NOT NULL,
  original_url VARCHAR(1400) NOT NULL,
  mime_type VARCHAR(100) NOT NULL DEFAULT 'application/pdf',
  byte_size INT UNSIGNED NOT NULL,
  sha256 CHAR(64) NOT NULL,
  content LONGBLOB NOT NULL,
  source_published_on DATE NULL,
  fetched_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY source_document_key_uq(source_id,document_key),
  INDEX source_document_date_idx(source_id,source_published_on,fetched_at),
  CONSTRAINT source_document_source_fk FOREIGN KEY(source_id) REFERENCES observatory_sources(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO observatory_sources(source_key,title,publisher,category,connector,dataset_id,source_url,api_url,update_frequency,license_label,last_sync_status)
VALUES
 ('senado-agenda-legislativa','Agenda legislativa semanal del Senado','Senado de la República','Agenda legislativa','DOCUMENTAL',NULL,'https://www.senado.gov.co/index.php/documentos/senado-prensa/agenda-legislativa-actual','https://www.senado.gov.co/index.php/documentos/senado-prensa/agenda-legislativa-actual','Semanal · consulta de lunes a viernes','Publicación institucional · conservar atribución','PENDING'),
 ('corte-boletines-jurisprudencia','Boletines de jurisprudencia sobre consulta previa y pueblos indígenas','Corte Constitucional · Relatoría','Jurisprudencia indígena y consulta previa','DOCUMENTAL',NULL,'https://www.corteconstitucional.gov.co/relatoria/boletines-jurisprudencia','https://www.corteconstitucional.gov.co/relatoria/boletines-jurisprudencia','Mensual · y al publicar boletín temático','Publicación institucional · conservar atribución','PENDING'),
 ('mininterior-procedimiento-consulta-previa','Procedimiento de consulta previa y determinación de procedencia y oportunidad','Ministerio del Interior','Procedimiento de consulta previa','DOCUMENTAL',NULL,'https://www.mininterior.gov.co/proyecto-de-decreto-propone-actualizar-el-procedimiento-de-consulta-previa-para-proyectos-obras-actividades-y-medidas-administrativas-generales-de-autoridades-territoriales/','https://www.mininterior.gov.co/wp-content/uploads/2026/10/pd-procedimiento-de-consulta-previa-y-la-determinacion-de-su-procedencia-y-oportunidad_-ok-gaa-dij.pdf','Diaria · hash deduplica; revisar cambios de publicación','Publicación institucional · validar licencia antes de redistribuir','PENDING')
ON DUPLICATE KEY UPDATE title=VALUES(title),publisher=VALUES(publisher),category=VALUES(category),source_url=VALUES(source_url),api_url=VALUES(api_url),update_frequency=VALUES(update_frequency),license_label=VALUES(license_label),active=1;
