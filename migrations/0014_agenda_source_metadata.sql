ALTER TABLE legislative_agenda ADD COLUMN external_id VARCHAR(80) NULL AFTER bill_code;
ALTER TABLE legislative_agenda ADD COLUMN agenda_time VARCHAR(32) NULL AFTER agenda_date;
CREATE UNIQUE INDEX agenda_type_external_uq ON legislative_agenda(agenda_type,external_id);
