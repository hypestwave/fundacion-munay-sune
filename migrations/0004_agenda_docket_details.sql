ALTER TABLE legislative_agenda ADD COLUMN author VARCHAR(255) NULL AFTER chamber;
ALTER TABLE legislative_agenda ADD COLUMN rapporteur VARCHAR(255) NULL AFTER author;
ALTER TABLE legislative_agenda ADD COLUMN filed_on DATE NULL AFTER rapporteur;
ALTER TABLE legislative_agenda ADD COLUMN court VARCHAR(255) NULL AFTER chamber;
ALTER TABLE legislative_agenda ADD COLUMN case_code VARCHAR(180) NULL AFTER court;
ALTER TABLE legislative_agenda ADD COLUMN magistrates VARCHAR(500) NULL AFTER case_code;
ALTER TABLE legislative_agenda ADD COLUMN defendant VARCHAR(255) NULL AFTER magistrates;
ALTER TABLE legislative_agenda ADD COLUMN ruling TEXT NULL AFTER defendant;
