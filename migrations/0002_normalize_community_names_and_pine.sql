ALTER TABLE communities MODIFY name TEXT NOT NULL;
ALTER TABLE poa_communities ADD COLUMN pine VARCHAR(120) NULL AFTER total_communities;
