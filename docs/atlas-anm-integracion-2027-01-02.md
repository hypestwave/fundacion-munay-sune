# Capa geográfica ANM en el Atlas

## Implementación

- Se integraron por consulta de ventana las capas **Título Vigente** (4) y **Solicitud Vigente** (2) del servicio ArcGIS REST de la ANM.
- Leaflet solo consulta polígonos al activar la capa y acercar el mapa a zoom 6,5 o mayor. Cada capa tiene un máximo de 300 geometrías por vista, geometría simplificada según el zoom y caché de 5 minutos.
- Se solicitan los atributos necesarios para describir expediente, estado, modalidad, etapa, minerales, área y municipios. Se excluyen campos de identificación personal del servicio.
- El servicio declara SRID 4686; la consulta pide geometrías de salida en WGS84/4326 para representarlas en Leaflet.
- El tooltip identifica el registro catastral y mantiene la cautela de que el título o solicitud no prueba actividad en campo ni acredita impactos.
- Las capas de solicitudes y títulos tienen esquemas distintos. Las consultas usan campos públicos propios de cada capa; se omiten titulares, nombres de solicitantes e identificadores personales.

## Espejo local versionado de atributos

- La migración `0024_anm_mining_metadata` crea únicamente `fms_energy_anm_mining_records` y `fms_energy_anm_mining_snapshots`.
- El proceso descarga atributos sin geometría de las capas 2 (solicitudes vigentes) y 4 (títulos vigentes), pagina a 1.000 filas, contrasta los conteos de origen y guarda una huella SHA-256 por registro. Solo crea una nueva versión cuando cambian los atributos públicos; el catálogo actual se reconcilia tras verificar la carga completa.
- El cron de energía revisa la ANM una vez al día y actualiza el espejo cuando han pasado 72 horas desde la última sincronización exitosa. El endpoint `/api/estudios/energia/mineria/catalog` expone búsqueda, conteos y fecha de la última captura.
- La primera sincronización guardó 8.557 solicitudes y 6.242 títulos (14.799 registros) y creó 14.799 versiones iniciales. Estos conteos cambian conforme la ANM actualiza sus capas.
- Se generó un respaldo cifrado de las 32 tablas FMS después de la carga. El archivo y su manifiesto quedan en `backups/database`; la clave AES está fuera del repositorio.
- No se guardan geometrías nacionales en MySQL. Leaflet continúa solicitando solamente los polígonos que intersectan la ventana visible.

## Georreferenciación de proyectos UPME

Los proyectos que no traen coordenadas usan la cabecera municipal del catálogo DANE cuando hay coincidencia de departamento y municipio. El API marca la precisión como MUNICIPALITY; no la presenta como ubicación exacta de la obra.

## Alcance y siguiente paso

Los polígonos ANM se consultan en línea por el área visible; no se copian íntegramente a MySQL. El siguiente bloque de fuentes prioriza IDEAM para variables hidrológicas y ambientales. Los cruces espaciales con cuencas y comunidades se plantearán cuando exista una fuente ambiental con resolución y licenciamiento verificables.
