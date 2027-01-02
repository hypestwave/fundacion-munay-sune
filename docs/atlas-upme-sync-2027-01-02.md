# Integración UPME para el Atlas

## Alcance implementado

- El cron energético descubre el XLSX más reciente enlazado desde la página oficial de UPME, calcula SHA-256 y procesa el libro por código de proyecto.
- Las fichas conservan fase, tipo de generación, recurso, tecnología, capacidad, municipio, marco normativo y fechas de registro, obra, operación y vigencia.
- La tabla de proyectos hace `upsert` por `(source_key, external_id)`. Un hash ya sincronizado no vuelve a insertar filas.
- `fms_energy_source_sync_runs` registra URL, corte, hash, tamaño, conteo, estado y fecha de la sincronización.
- La ruta de fichas sigue respondiendo con el esquema anterior hasta que se aplique la migración 0023.

## Fuente archivada

El archivo local `data/atlas/upme/informe-registros-proyectos-generacion-2026-11.xlsx` corresponde al corte UPME del 30 de noviembre de 2026. La importación conserva 52 códigos de proyecto únicos y su SHA-256 es `df762c45a94903b29535675394df90f7fabdb8d8f33ba2e39ac4123b70cd9626`.

## Activación en la base

La sincronización está incorporada al cron diario `/api/cron/energia`. La migración 0023 y la importación inicial del corte UPME se aplicaron el 2 de enero de 2027. El importador registra el hash y omite libros ya procesados. La migración agrega columnas y una tabla de auditoría `fms_*`; no elimina ni modifica tablas de otros servicios.

La UPME describe su registro como informativo. El municipio del libro no se presenta como coordenada del proyecto ni como evidencia de viabilidad ambiental.
