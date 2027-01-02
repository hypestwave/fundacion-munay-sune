# Integración IDEAM · estaciones y precipitación en el Atlas

**Fecha:** 2027-01-02
**Fuente:** IDEAM / Datos Abiertos Colombia (Socrata)
**Licencia:** CC BY-SA 4.0 · atribución IDEAM / Datos Abiertos Colombia

## 1. Qué se integró

- **Catálogo Nacional de Estaciones IDEAM** (`hp9r-jxuu`): maestro de estaciones con categoría, tecnología, estado, departamento, municipio, altitud, coordenadas, área operativa, corriente, cuenca/zona/subzona hidrográfica, entidad, fecha de instalación y suspensión.
- **Precipitación cada 10 minutos** (`s54a-sgyg`): se consulta con agregación diaria del lado de Socrata (`sum`, `avg`, `min`, `max`, `count`, primera y última lectura) por estación, sensor, unidad, descripción y día. **No se almacenan los registros crudos de 10 minutos**; se guarda el agregado diario en milímetros.
- **Capa y panel del Atlas**: casilla “Estaciones IDEAM · precipitación” en el panel de capas, marcadores de estación consultados por ventana visible, tooltip de identificación y panel de detalle con serie diaria, huecos visibles, unidad, atribución y nota de control de calidad. La estación se presenta siempre como **observación puntual** y **nunca se interpola** al área de un proyecto.
- **Endpoints:** `GET /api/estudios/energia/hidrologia/estaciones` y `GET /api/estudios/energia/hidrologia/series`.
- **Cron diario de energía:** ejecuta la sincronización incremental de precipitación y refresca el catálogo de estaciones solo si han pasado más de 6 días desde el último éxito (o si nunca se ha cargado). Antes de ejecutar verifica en `fms_schema_migrations` la versión `0025_ideam_station_monitoring`.

## 2. Verificación en vivo de las fuentes (2027-01-02)

- `hp9r-jxuu`: `count(*)` = **19.870 filas**; **9.935 códigos únicos**. Cada código aparece duplicado con filas idénticas; **0 conflictos** entre duplicados. Las 9.935 estaciones tienen latitud y longitud. 33 departamentos. Estados observados: `Activa`, `En Mantenimiento`, `Suspendida`. Longitudes máximas de campos por debajo de las columnas definidas en la migración (p. ej. nombre 88, entidad 102, subzona 56).
- Las fechas `fecha_instalacion` y `fecha_suspension` vienen como `DD/MM/YYYY` (o vacías); el conector las normaliza a `YYYY-MM-DD` y deja nulos cuando no son fechas válidas.
- `s54a-sgyg`: para el **2026-12-31** la agregación diaria devolvió **539 filas estación-sensor-día**:
  - sensor `0240` (`PRECIPITACIÓN`): 518 grupos; mediana ≈141 lecturas/día, con 3 grupos por encima de 144 (máximo 903);
  - sensor `0257` (`GPRS - PRECIPITACIÓN`): 21 grupos; entre 511 y 716 lecturas/día;
  - unidad observada: `mm`.
- La consulta agregada de 1 día tarda ~2,5 s; ventanas de 2–3 días ~6 s y devuelven ~1.079–1.619 filas. El conector trocea la carga en bloques de 7 días y rechaza bloques que alcancen el límite de 50.000 filas agregadas.
- El catálogo se pagina en paralelo con `:id` en páginas de 5.000 (4 páginas, ~20 s y ~11 MB de respuesta). El cron solo lo ejecuta cuando corresponde por frescura; la carga inicial se hace por script local.

## 3. Modelo de datos (migración `0025_ideam_station_monitoring.sql`)

Solo tablas `fms_*`:

| Tabla | Contenido | Clave / idempotencia |
| --- | --- | --- |
| `fms_energy_ideam_stations` | Última versión normalizada de cada estación del catálogo | PK `station_code`; `record_sha256` |
| `fms_energy_ideam_station_snapshots` | Versiones históricas del registro público seguro de estación | única (`station_code`, `record_sha256`); `safe_payload` JSON |
| `fms_energy_ideam_observations` | Agregado diario de precipitación por estación, sensor y día | única (`metric_id`, `station_code`, `sensor_code`, `observed_on`); `record_sha256` |
| `fms_energy_ideam_observation_snapshots` | Versiones históricas del agregado diario | única (`metric_id`, `station_code`, `sensor_code`, `observed_on`, `record_sha256`) |

- Cada fila conserva `source_url`, `record_sha256` y `captured_at`; cada ejecución queda en `fms_energy_source_sync_runs` con `source_key` `IDEAM_STATIONS` o `IDEAM_PRECIPITATION`, URL, fecha de corte (`source_date`), hash del lote, tamaño, filas importadas, estado y mensaje de error.
- **Idempotencia:** los upserts usan las claves únicas; los snapshots usan `INSERT IGNORE` con el hash del registro; si el hash completo del lote ya existe como ejecución exitosa, la sincronización termina como `UNCHANGED` sin reescribir.
- **Catálogo:** solo se insertan/actualizan estaciones cuyo hash cambió. No se borran estaciones ausentes del catálogo (se conserva trazabilidad de estaciones retiradas).
- **Retención:** por defecto **730 días** para observaciones y sus snapshots (`IDEAM_RETENTION_DAYS` o `--retention-days`). En cada sincronización se eliminan los agregados y snapshots anteriores al corte. `--retention-days=0` desactiva la limpieza para una carga histórica explícita.
- **Volumen estimado:** ~539 filas/día → ~197.000 filas/año; 24 meses ≈ 394.000 filas, muy por debajo del riesgo de almacenar los registros crudos de 10 minutos (85.328 filas solo para un día).

## 4. Scripts y comandos

```powershell
# 1) Aplicar la migración 0025 (cuando la base actual esté configurada en .env.development.local)
npm run db:migrate

# 2) Carga inicial / refresco forzado del catálogo de estaciones (~20-30 s)
npm run atlas:sync-ideam-stations

# 3) Carga inicial de precipitación agregada diaria (por defecto últimos 30 días)
npm run atlas:sync-ideam-precipitation -- --days=30
#    o un rango explícito:
npm run atlas:sync-ideam-precipitation -- --from=2026-12-01 --to=2026-12-31
#    con retención distinta o desactivada:
npm run atlas:sync-ideam-precipitation -- --days=90 --retention-days=0

# 4) Respaldo cifrado tras la carga
npm run db:backup
```

Ambos scripts cargan `.env.development.local` si faltan variables y exigen TLS con el certificado CA (`MYSQL_SSL_CA_FILE` o `MYSQL_SSL_CA_PEM`).

## 5. API y UI

- `GET /api/estudios/energia/hidrologia/estaciones` admite `q`, `departamento`, `municipio`, `categoria`, `estado`, `zona`, `subzona`, `cuenca`, `bbox=w,s,e,n` y `limit` (máx. 1.000). Devuelve totales, metadatos de sincronización, advertencias y estaciones normalizadas.
- `GET /api/estudios/energia/hidrologia/series` exige `estacion` y acepta `desde`/`hasta` o `dias` (1–366). Devuelve series por sensor con **todos los días del rango**: los días sin dato llevan `missing: true` y valores nulos; no se rellenan. Incluye unidad `mm`, resumen por sensor, advertencias y enlaces de atribución.
- En el mapa, la capa IDEAM solo consulta cuando el zoom es ≥ 6,5 (como la capa ANM) y limita a 600 estaciones por ventana; informa si truncó y recomienda acercar.
- El panel de detalle permite 7, 30 o 90 días, dibuja barras diarias y marca los días sin dato en la base del gráfico. Incluye estado, categoría, municipio, cuenca/zona/subzona, entidad, fechas relevantes, fuente y nota de control de calidad básico OMM del IDEAM.

## 6. Cautelas de interpretación

- Una estación IDEAM es un **punto de observación**; su serie no representa la lluvia de un área, cuenca completa ni proyecto, y no debe interpolarse como medición del proyecto.
- El valor diario es la suma de lecturas cada 10 minutos; la frecuencia efectiva varía por sensor (el sensor GPRS `0257` reporta cientos de lecturas al día). Por eso la API expone `sampleCount`, primera y última lectura del día en lugar de asumir un número fijo de muestras.
- El IDEAM declara control de calidad básico OMM; para usos sensibles se recomienda validación adicional con la serie original.
- Las marcas de tiempo se conservan en la hora local reportada por la fuente (Colombia), sin conversión de zona horaria.

## 7. Estado de aplicación y pendientes

- **Código y migración listos** en el repositorio; la migración `0025` **aún no se ha aplicado** a la base de producción porque `.env.development.local` apunta a la base antigua `freedb_ExRboW7R` (credenciales rechazadas) y las variables sensibles de producción en Vercel no son legibles desde la CLI (`vercel env pull` las redacta).
- Pendiente inmediato al recuperar credenciales de `freedb_mvN9RewR`: `npm run db:migrate`, `npm run atlas:sync-ideam-stations`, `npm run atlas:sync-ideam-precipitation -- --days=30`, verificar `/api/estudios/energia/hidrologia/estaciones` y `/series`, y generar respaldo.
- Mientras la migración no esté aplicada, los endpoints IDEAM responden `503` con mensaje explícito y el cron reporta `MIGRATION_REQUIRED` para IDEAM sin afectar XM, UPME ni ANM.
