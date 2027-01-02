# Auditoría de georreferenciación POA

**Corte de proceso:** 2 de enero de 2027
**Fuente:** DANE, [DIVIPOLA: cabeceras municipales y centros poblados](https://www.datos.gov.co/Mapas-Nacionales/DIVIPOLA-C-digos-cabeceras-Centros-poblados/xaxy-8nri), corte publicado 30 de diciembre de 2024.

## Método

1. Se importaron los 1.104 registros DIVIPOLA identificados como cabecera municipal (`CM`) a `fms_municipality_reference_points`.
2. Se relacionaron las comunidades por departamento y municipio normalizados; los nombres municipales que no coinciden con el departamento solo se aceptan cuando el municipio existe una sola vez en el catálogo nacional. Las equivalencias de nombres conocidas están declaradas en el importador.
3. Cuando la comunidad no tiene municipio DIVIPOLA, se intentó una coincidencia exacta y única por departamento contra un centro poblado (`CP`). Se guardó en `fms_community_reference_locations`.
4. Las ubicaciones de POA verificadas conservan prioridad sobre estas referencias. El API entrega el nivel de precisión y la URL de la fuente para cada punto.

## Cobertura obtenida

- 1.104 cabeceras municipales de referencia.
- 13.616 comunidades asociadas a un código municipal.
- 79 comunidades asociadas a un centro poblado DANE por coincidencia exacta y única.
- 2.925 de 3.198 POA tienen al menos un punto de referencia municipal o de centro poblado (91,5%).
- 3.481 puntos POA–municipio y 93 relaciones POA–comunidad con centro poblado.
- 273 POA permanecen sin punto. Sus registros no identifican un municipio ni un centro poblado inequívoco; se evita asignarles la capital del departamento como si fuera el casco urbano más cercano.

## Tablas modificadas

Solo se modificaron tablas propias del Observatorio: `fms_municipality_reference_points`, `fms_community_reference_locations` y el campo `fms_communities.dane_municipality`. Las 30 tablas propias llevan el prefijo `fms_`. No se borraron filas ni tablas.

El respaldo cifrado posterior a esta carga y al prefijado incluye 30 tablas propias y 153.755 filas, contando el registro de migración `0022`. El manifiesto verifica su tamaño y SHA-256. Se excluyeron explícitamente tablas de otros sistemas presentes en la misma base compartida.
