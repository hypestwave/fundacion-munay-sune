ALTER TABLE legislative_agenda ADD COLUMN agenda_type ENUM('LEGISLATIVE','JUDICIAL') NOT NULL DEFAULT 'LEGISLATIVE' AFTER bill_code;
ALTER TABLE legislative_agenda ADD COLUMN agenda_date DATE NULL AFTER status;
