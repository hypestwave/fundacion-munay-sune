# Auditoría de migración MySQL

**Fecha:** 1 de enero de 2027
**Destino:** FreeDB `freedb_mvN9RewR`
**Resultado:** migración completada desde las fuentes locales disponibles. El origen antiguo se considera fuera de alcance por falta de acceso; se conserva el respaldo auditable de la nueva base.

## Ejecución

- Se conectó al destino con TLS y el certificado CA de FreeDB.
- Se aplicaron las migraciones `0001` a `0020` (29 tablas). El ejecutor omite únicamente columnas que ya existían al aplicar un `ADD COLUMN` repetido.
- Se importaron `POAs.xlsx` (11.840 filas) y `Análisis BD POAS DANCP.xlsx` (101.504 filas), preservando las filas de origen e historial de etapa.
- Totales verificados al terminar: 3.198 POAs, 15.150 comunidades, 20.847 relaciones POA-comunidad y 113.344 eventos de etapa.
- Los libros de origen no aportan coordenadas de proyecto; se dejaron 0 ubicaciones públicas y no se inventaron coordenadas.

## Respaldo

Se creó un respaldo cifrado AES-256-GCM de las 29 tablas, después de comprimir el volcado JSON. El manifiesto incluye conteos por tabla, tamaño y SHA-256. El archivo cifrado se conserva bajo `backups/database/`.

La clave de 256 bits se guarda fuera del repositorio en `../munay-sune-database-backup.key`. Sin esa clave el respaldo no se puede restaurar. No subirla a Git ni compartirla junto con el archivo cifrado.

Comandos disponibles:

```powershell
npm run db:backup
npm run db:restore -- .\backups\database\<respaldo>.msdb.enc
```

La restauración se niega a insertar datos en tablas que ya contienen filas.

## Alcance de la migración

Se asume que la base anterior `freedb_ExRboW7R` no está disponible. No se registran como migrados datos que no se pudieron leer. El conjunto definitivo se construyó con los dos Excel locales identificados y se conserva en la nueva base junto con el respaldo cifrado. La verificación del origen recibió `ER_ACCESS_DENIED_ERROR`; se documenta como antecedente de alcance, no como un paso pendiente.

## Separación en la base compartida

El 2 de enero de 2027 se renombraron de forma atómica las 30 tablas propias de Munay Sune con el prefijo `fms_`, incluida `fms_schema_migrations`. Se conservaron los conteos: 3.198 POAs, 15.150 comunidades, 20.847 relaciones, 113.344 eventos, 1.104 cabeceras y 79 centros poblados. La base también contiene 10 tablas `sesgral_*`; se dejaron intactas. El respaldo posterior incluye solo las 30 tablas `fms_*`.
