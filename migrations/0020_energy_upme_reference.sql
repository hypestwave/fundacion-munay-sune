INSERT INTO energy_studies_projects
  (name,sector,technology,phase,department,municipality,capacity_mw,voltage_kv,source_url,source_date)
SELECT
  'Parque Solar Fotovoltaico Tamarino','Generación eléctrica','Fotovoltaica',
  'Construcción reportada · corte 2024-06-30','Antioquia','Puerto Nare',200,220,
  'https://docs.upme.gov.co/SIMEC/Energia%20Electrica/Seguimiento_proyectos_generacion/Informe_avance_proyectos_generacion_Octubre_2024.pdf','2024-06-30'
WHERE NOT EXISTS (SELECT 1 FROM energy_studies_projects WHERE name='Parque Solar Fotovoltaico Tamarino');
