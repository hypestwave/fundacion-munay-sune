# Capa geográfica ANM en el Atlas

## Implementación

- Se integraron por consulta de ventana las capas **Título Vigente** (4) y **Solicitud Vigente** (2) del servicio ArcGIS REST de la ANM.
- Leaflet solo consulta polígonos al activar la capa y acercar el mapa a zoom 6,5 o mayor. Cada capa tiene un máximo de 300 geometrías por vista, geometría simplificada según el zoom y caché de 5 minutos.
- Se solicitan los atributos necesarios para describir expediente, estado, modalidad, etapa, minerales, área y municipios. Se excluyen campos de identificación personal del servicio.
- El servicio declara SRID 4686; la consulta pide geometrías de salida en WGS84/4326 para representarlas en Leaflet.
- El tooltip identifica el registro catastral y mantiene la cautela de que el título o solicitud no prueba actividad en campo ni acredita impactos.

## Georreferenciación de proyectos UPME

Los proyectos que no traen coordenadas usan la cabecera municipal del catálogo DANE cuando hay coincidencia de departamento y municipio. El API marca la precisión como MUNICIPALITY; no la presenta como ubicación exacta de la obra.

## Alcance y siguiente paso

Los polígonos ANM se consultan en línea por el área visible; no se copian íntegramente a MySQL. Esto reduce el volumen almacenado y evita enviar miles de polígonos al mapa en el primer encuadre. El siguiente incremento puede incorporar una copia local versionada de atributos, sin datos de identificación personal, y reportes de disponibilidad/cambios. Los cruces espaciales con cuencas y comunidades quedan para después de integrar las series IDEAM.
