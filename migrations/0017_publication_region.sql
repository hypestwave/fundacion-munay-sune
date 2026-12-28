ALTER TABLE publications ADD COLUMN region VARCHAR(220) NULL AFTER pueblo;
UPDATE publications SET pueblo='Wayuu',region='La Guajira',topic='Consulta previa · territorio · violencia · desplazamiento y movilidad' WHERE title LIKE '%territorio Wayuu%' AND (pueblo IS NULL OR region IS NULL);
UPDATE publications SET pueblo='Emberá',topic='Consulta previa · territorio · participación · desplazamiento' WHERE title LIKE '%territorios Embera%' AND pueblo IS NULL;
UPDATE publications SET region='Puerto Guzmán, Putumayo' WHERE title LIKE '%Puerto Guzmán%' AND region IS NULL;
