ALTER TABLE legislative_agenda ADD COLUMN decision_date DATE NULL AFTER filed_on;
UPDATE legislative_agenda SET decision_date=filed_on WHERE agenda_type='JUDICIAL' AND decision_date IS NULL;
