# Evaluación técnica: integración de nuevas fuentes del Atlas Mineroenergético

**Fecha de evaluación:** 2027-01-01
**Repositorio:** `fundacion-munay-sune-publicacion` (Next.js 16, MySQL en FreeDB, Vercel)
**Documento evaluado:** [`estudio-fuentes-atlas-minero-energetico.md`](./estudio-fuentes-atlas-minero-energetico.md) (revisión 2027-01-01)
**Método:** lectura del código y las migraciones del repo + pruebas HTTP en vivo a las fuentes el 2027-01-01 (XM, SIMEM, Socrata/Datos Abiertos, ArcGIS/ANM, UPME). No se modificó código ni base de datos.

---

## 1. Conclusión ejecutiva

El estudio original está bien orientado en el nivel estratégico (primero SIMEM/UPME/ANM, después ANLA/IDEAM, al final SGC/ICDE), pero quedó **genérico en endpoints, identificadores y esfuerzo real**, y no está contrastado con la arquitectura que el repo ya tiene construida. La verificación de hoy permite aterrizarlo:

1. **Hay tres conectores de alto retorno y bajo/medio riesgo que pueden construirse ya**, sobre tablas, dependencias y patrones existentes:
   - **UPME · Registro de Proyectos de Generación:** se publica como **XLSX mensual descargable sin autenticación**, con URL predecible y patrón de descubrimiento por la página. La tabla `energy_studies_projects` ya existe y la vista `/estudios/minero-energeticos/fichas` ya la consume; el repo ya depende de `xlsx`. Hoy solo contiene **una fila semilla** (proyecto Tamarino, migración `0020`).
   - **ANM · títulos y solicitudes mineras:** el servicio ArcGIS REST está activo y responde JSON paginado (la capa `Titulo Vigente` tiene **6.242 polígonos** hoy; 18 capas; SRID 4686; máximo 1.000 registros por página). Es más simple que el WFS para el backend. El repo ya guarda GeoJSON como `LONGTEXT` en `poa_geometries`, con lo que hay un precedente directo de almacenamiento.
   - **IDEAM · hidrometeorología por Datos Abiertos:** además de DHIME (que sigue sin API pública estable), existe el conjunto Socrata **`s54a-sgyg` de precipitación cada 10 minutos**, actualizado diariamente, con estación, municipio, zona hidrográfica, latitud/longitud y unidad; y el **catálogo nacional de estaciones `hp9r-jxuu`**. El conector Socrata del observatorio (`src/lib/source-sync.ts`) ya resuelve paginación, hash, cursor incremental y auditoría.

2. **La ampliación de SIMEM es la más costosa operativamente**, no por falta de datos (el catálogo `e007fb` expone **401 conjuntos** y el diccionario de variables referencia **215 variables** con su `dataset_id`), sino por latencia y límites: la consulta directa de un dataset puntual excedió 20 s en la prueba y el propio servicio documenta un máximo de 31 días para series horarias. **No debe ampliarse su uso en el request interactivo**: debe hacerse por cron + snapshots, como ya hace parcialmente `/api/cron/energia`.

3. **ANLA sigue sin tener un conjunto público de licencias en Datos Abiertos**: solo aparecen el catálogo de activos de información (`s2my-4tjy`), el índice de información clasificada (`qgqm-84gb`) y el diccionario geográfico federado (`87gf-2mb9`). Se confirma la cautela del estudio original: no automatizar sesiones autenticadas.

4. **Brecha transversal más importante:** el atlas consulta XM/SIMEM **en vivo en cada request** (con caché de Next) y **no persiste la mayoría de las respuestas**; el cron de energía solo guarda 3 de las 14 métricas que el atlas usa. Antes de añadir fuentes conviene un **Lote 0 de auditoría/persistencia** que generalice el registro de fuentes y los snapshots. Es trabajo pequeño y evita repetir deuda con cada conector nuevo.

**Decisión recomendada:** aprobar el **Lote 0 (base de conectores y persistencia)** y el **Lote 1 (UPME proyectos)** como primer incremento visible; seguir con **ANM** (mayor valor territorial) e **IDEAM/Socrata**; dejar la ampliación fina de SIMEM para cuando exista el runner de sincronización; mantener ANLA y SGC/ICDE en validación manual.

---

## 2. Estado actual del atlas (verificado en el código)

### 2.1 Flujo de datos que realmente corre hoy

| Componente | Ubicación | Qué hace |
| --- | --- | --- |
| Página del atlas | `app/estudios/minero-energeticos/atlas.tsx` | Cuatro paneles: Buscar, Capas, Fuentes (`SourceExplorer` estático), Datos/metodología; mapa Leaflet dinámico. |
| API del día | `app/api/estudios/energia/atlas/route.ts` → `src/lib/energy-atlas.ts` | Consulta **14 métricas XM** (`servapibi.xm.com.co`, POST) + catálogo `ListadoRecursos`, y **4 datasets SIMEM** (`055A4D`, `EC6945`, `14fabb`, `3C77AF`). Cachés `unstable_cache`: día 1 h, fecha más reciente 30 min, catálogo 24 h. |
| Cliente SIMEM | `src/lib/simem-atlas.ts` | GET a `PublicData` con timeout de 30 s; prioriza versión TX2 sobre TX1; normaliza hora de Bogotá. |
| Respaldo estático | `src/data/energy-atlas-reference.json` | Corte único del **2026-12-27**; solo se usa si la fecha pedida coincide exactamente con esa fecha y no hay plantas. No es serie histórica. |
| Ubicaciones | `src/data/energy-locations.json` | Puntos de plantas derivados de OSM; varios son aproximados (embalse próximo). |
| Fichas técnicas | `app/estudios/minero-energeticos/study.tsx` → `GET/POST /api/estudios/energia` | Lee y escribe `energy_studies_projects` y `energy_environment_observations` con validación Zod (`src/lib/energy-studies.ts`). |
| Cron XM | `app/api/cron/energia/route.ts` (10:30 UTC diario, `CRON_SECRET`, `maxDuration=60`) | Descarga **3 métricas** (`Gene`, `DemaReal`, `AporEner`, ver `src/lib/energy-xm.ts`) y las guarda en `energy_xm_snapshots`. |
| API XM histórica | `app/api/estudios/energia/xm/route.ts` | Lee snapshots de 7 días y, si faltan métricas, consulta XM en vivo. **La página principal del atlas no usa esta ruta**: usa `/atlas`. |
| Cron de fuentes | `app/api/cron/sources/route.ts` (10:00 UTC diario) | Recorre `observatory_sources` y ejecuta `syncExternalSource`. |
| Sincronizador Socrata | `src/lib/source-sync.ts` | Paginación de 5.000 filas, backfill por cursor (`backfill_offset`), incremental por `:updated_at` con solape de 2 min, hash SHA-256, `source_sync_runs`, auditoría y estados. |
| Admin de fuentes | `app/observatorio/fuentes/page.tsx` y `POST /api/sources/[id]/sync` | Sync manual protegido: sesión **ADMIN** o `Bearer CRON_SECRET`. |
| Programación | `vercel.json` | Tres crons diarios/mensuales ya configurados. |

### 2.2 Capacidades reutilizables (no hace falta construir desde cero)

- **Registro y auditoría de fuentes:** tablas `observatory_sources`, `source_sync_runs`, `source_records` (migraciones `0006`, `0007`), con hash, conteos, estado, error y cursor.
- **Conector Socrata probado en producción** para el observatorio (SUIN `fiev-nid6`, Consejo de Estado `shrb-iwqu`, DIVIPOLA `gdxc-w37w`).
- **Tabla de proyectos energéticos** `energy_studies_projects` (migración `0019`) y vista de fichas que ya la filtra por sector y permite observaciones.
- **Precedente de geometría GeoJSON:** `poa_geometries` guarda `geometry_type` + `geojson_payload LONGTEXT` + `precision_note` + visibilidad.
- **Puntos de cabecera municipal:** `municipality_reference_points` (migración `0005`, clave DANE) para geocodificar de forma aproximada proyectos que solo traen municipio.
- **Dependencias ya instaladas:** `xlsx` 0.18.5 (lectura de los libros UPME), `zod` 4 (validación), `mysql2`, Leaflet/react-leaflet.
- **Patrón de cargas por script:** `scripts/*.mjs|*.ts` ejecutados con `tsx`/Node y documentados en `package.json`; útil para cargas iniciales pesadas que no caben en el timeout de un cron serverless.

### 2.3 Brechas que la integración debe cerrar

1. **Trazabilidad del atlas:** el objeto `provenance` de `AtlasDay` es un texto fijo `"XM"`/`"SIMEM"`; no guarda run, hash, versión del dataset ni fecha de corte por fuente. Los warnings solo nombran métricas fallidas.
2. **Persistencia incompleta:** 14 métricas XM + 4 datasets SIMEM se consultan en vivo; solo 3 métricas XM se snapshot en cron. Una caída prolongada de XM/SIMEM deja solo el JSON de un día.
3. **Registro de fuentes acoplado al observatorio:** `observatory_sources.connector` es un `ENUM('SOCRATA','DOCUMENTAL')` y el sincronizador solo implementa esos dos conectores; no hay dominio energía/territorio ni configuración por fuente.
4. **Sin modelo para territorio:** no existen tablas para títulos mineros, estaciones hidrometeorológicas ni series ambientales.
5. **Sin capa de polígonos en el mapa:** el atlas dibuja puntos de plantas y una red opcional cargada por el navegador; no consume capas GeoJSON del servidor.
6. **Riesgo de volumen en FreeDB:** las series 10-min de IDEAM y los GeoJSON de ANM requieren política de retención y simplificación; hoy no hay nada que la defina.
7. **El catálogo de "Fuentes energéticas" es descriptivo:** `src/data/energy-sources.ts` (15 recursos/tecnologías) no se cruza con datasets reales; varias fichas dicen «Sin serie horaria en este atlas». La integración debería enlazar cada ficha con el dataset que sí aporte datos cuando exista.

---

## 3. Verificación en vivo de las fuentes (2027-01-01)

Pruebas HTTP directas desde el entorno de trabajo. Los tiempos y tamaños son de la prueba; la disponibilidad puede cambiar.

| # | Fuente / URL | Resultado | Lectura para la integración |
| --- | --- | --- | --- |
| 1 | XM `POST servapibi.xm.com.co/hourly` (`Gene`, Sistema, 2026-12-20→27) | **200**, JSON con `Items[].HourlyEntities[].Values.Hour01..24` | El conector actual funciona; confirma el formato que ya parsea `energy-atlas.ts`. |
| 2 | SIMEM catálogo `datasetId=e007fb`, rango `1990-01-01..2027-01-01` | **200**, `success:true`, **401 registros** con `idDataset`, `nombreConjuntoDatos`, `fechaActualizacion`, `inicioDato`, `finDato`, `urlConexionAPI`, `tipoPublicacion` | El catálogo de datasets se puede sincronizar; el rango con fecha antigua es necesario para que el catálogo devuelva filas (lo documenta también la librería oficial). |
| 3 | SIMEM `datasetId=055A4D` para un día reciente | **Timeout a 20 s** (el cliente del repo usa 30 s) | Refuerza: SIMEM fuera del request interactivo; usar cron, snapshots y timeouts/ reintentos. |
| 4 | `simem.co/backend-datos/vars/listado_variables.json` | **200**, **215 variables** con `name`, `dataset_id`, `value_column`, `dimensions`. Ojo: el payload es un JSON string codificado dentro de JSON: hay que parsear dos veces. | Permite descubrir el dataset correcto por variable sin adivinar IDs. |
| 5 | Socrata `tq63-itzr` (UPME generación por combustible) | **200**, filas desde `2000-01`; columnas `ano,mes,fuente,promedio_mensual_gwh,maximo_gwh,minimo_gwh,generacion_total_gwh,porcentaje_participacion` | Conector Socrata existente; frecuencia mensual; contexto nacional, no serie horaria. |
| 6 | Socrata `s54a-sgyg` (IDEAM precipitación) | **200**, actualizado el mismo día; columnas `codigoestacion,codigosensor,fechaobservacion,valorobservado,nombreestacion,departamento,municipio,zonahidrografica,latitud,longitud,descripcionsensor,unidadmedida` | Serie 10-min con coordenadas; integrable incremental con SoQL por `fechaobservacion` y estación. |
| 7 | Socrata `hp9r-jxuu` (catálogo de estaciones IDEAM) | **200**; columnas `codigo,nombre,categoria,tecnologia,estado,departamento,municipio,altitud,longitud,latitud,fecha_instalacion,area_operativa,area_hidrografica,zona_hidrografica,subzona_hidrografica,entidad` | Tabla maestra de estaciones; permite filtrar por cuenca/zona y geocodificar. |
| 8 | ArcGIS ANM `geo.anm.gov.co/.../MapServer?f=json` | **200**, **18 capas** (ver §5.3) | Servicio JSON paginado; alternativa preferida al WFS para el backend. |
| 9 | ArcGIS ANM capa 4 `.../MapServer/4/query?returnCountOnly=true` | **200** `{"count":6242}` | Volumen manejable para una sincronización completa paginada (7 páginas de 1.000). |
| 10 | ArcGIS ANM capa 4, 1 entidad | **200**, ejemplo `TDG-08281`, Activo, Norte de Santander, Sardinata, 1.173,6383 ha, polígono en SRID 4686 | Atributos y geometría completos; lista de campos confirmada. |
| 11 | Portal viejo `annamineria.anm.gov.co` | **406** al fetch sin cabeceras de navegador | El estudio original enlaza el portal viejo; la integración debe usar `geo.anm.gov.co`, no hacer scraping del portal. |
| 12 | Página UPME Registro de Proyectos | **200**, enlaces a XLSX mensuales `Informe_registros_activos_de_proyectos_generacion_electrica_{mes}_{año}.xlsx` (feb–nov 2026 visibles) y `Tablero_informativo_..._{mes}_{año}.xlsx` | Descarga directa; descubrir el enlace desde la página (no construir la URL a ciegas). |
| 13 | XLSX UPME nov 2026 (Range `bytes=0-200`) | **206**, `application/vnd.openxmlformats...sheet`, tamaño total **57.529 bytes** | Archivo pequeño; el conector `xlsx` del repo puede leerlo en memoria. |
| 14 | Búsqueda Socrata "ANLA licencias ambientales" | Sin dataset de licencias; aparecen `s2my-4tjy`, `qgqm-84gb`, `87gf-2mb9` (federado), `7tuy-kmpb` (POMCAS federado) | No hay vía Socrata para licencias; mantener validación manual/servicios SIG confirmados. |
| 15 | Búsqueda Socrata "caudal ríos IDEAM" | `jxnq-r3i9`, `gih4-w7rj`, `yvp6-pqhh`, `k7qg-5zes`, `79gx-f3v5` tipo **`href`** (enlaces externos, no filas) | Los caudales siguen en DHIME/descargas IDEAM; no hay tabla Socrata directa como la precipitación. |

---

## 4. Evaluación punto por punto del estudio original

| Fuente del estudio | Juicio de esta evaluación | Corrección o precisión |
| --- | --- | --- |
| **XM/SIMEM (P0, ampliar)** | Correcto. | El atlas ya consume 14 métricas XM y 4 datasets SIMEM, no solo "datos horarios de XM/SIMEM". La ampliación debe apoyarse en el catálogo `e007fb` (401 conjuntos) y el diccionario de variables (215 con ID), respetar el límite de 31 días horarios y mover la carga a cron. La persistencia actual (`energy_xm_snapshots`) solo cubre 3 métricas. |
| **UPME Registro de Proyectos (P1)** | Correcto, pero se subestimó la vía técnica. | No depende solo de "tablero y publicaciones": hay **XLSX mensuales directos y versionados en la URL**, con un segundo libro "Tablero". La tabla de destino y el parser ya existen. Es el conector de menor esfuerzo y mayor visibilidad inmediata (las fichas ya muestran proyectos). |
| **ANM servicios geográficos (P1)** | Correcto en prioridad; incompleto en endpoint. | El endpoint útil es `https://geo.anm.gov.co/webgis/rest/services/ANM/ServiciosANM/MapServer` (ArcGIS REST JSON) y el WFS `.../WFSServer`. El portal `annamineria.anm.gov.co` da 406 a clientes simples. Confirmados 6.242 títulos vigentes, 18 capas, SRID 4686, paginación de 1.000 y actualización cada ~3 días según el manual de geoservicios. |
| **ANLA SIG/ÁGIL (P2, acceso)** | Se confirma la cautela. | No existe dataset de licencias en Datos Abiertos; los activos ANLA son catálogos/enlaces federados. Cualquier automatización requiere verificar servicios anónimos, términos y estabilidad. No invertir en conector hasta esa validación. |
| **IDEAM DHIME (P2)** | La prioridad puede subirse por otra vía. | DHIME sigue siendo descarga/portal, pero **Datos Abiertos ya expone precipitación 10-min (`s54a-sgyg`) y el catálogo de estaciones (`hp9r-jxuu`)**, ambos con el mismo conector Socrata del observatorio. DHIME queda para caudal/nivel y series históricas largas. |
| **UPME/Datos Abiertos (P2)** | Confirmado y con IDs. | `tq63-itzr` (generación mensual por combustible), `ptj2-kj7i` (costos de racionamiento), `vy9n-w6hc` (metas FNCER). Aportan contexto nacional y contraste mensual; no sustituyen la operación horaria. |
| **SGC/ICDE (P3)** | Sin cambios. | Verificar capa, escala, CRS, licencia y metadatos antes de integrar; mostrar solo como contexto. |
| **Ausencia en el estudio** | — | (a) El catálogo de variables SIMEM y sus IDs concretos; (b) la vía Socrata de IDEAM; (c) los datasets Socrata de ANM (RUCOM/anotaciones) como complemento tabular al WFS; (d) **la deuda de persistencia/trazabilidad del propio atlas**; (e) el uso de `municipality_reference_points` y DIVIPOLA para geocodificación aproximada; (f) el precedente GeoJSON de `poa_geometries`. |

---

## 5. Catálogo concreto de fuentes para el backlog

### 5.1 SIMEM: datasets priorizados (IDs verificados hoy en `e007fb` / diccionario de variables)

| Dataset | Nombre | Uso en el atlas | Estado |
| --- | --- | --- | --- |
| `055A4D` | Generación real | Generación por planta (ya integrado) | En uso |
| `EC6945` | Precio de bolsa horario | Precio (ya integrado) | En uso |
| `14fabb` | Demanda real | Demanda por comercializador (ya integrado) | En uso |
| `3C77AF` | Energía no atendida | Eventos (ya integrado) | En uso |
| `0bfc9d` | Parámetros técnicos de las plantas de generación | Potencia, parámetros de planta; mejora fichas y capacidades | Verificado en catálogo |
| `670221` | Listado de unidades de generación | Maestro planta/unidad | Verificado en catálogo |
| `7F18B1` | Listado de plantas en pruebas | Detección de capacidad nueva antes del registro UPME | Verificado en catálogo |
| `A0CF2A` | Listado de embalses del SIN | Maestro de embalses y códigos | Verificado en catálogo |
| `138ED1` | Capacidad útil del embalse | Completar indicadores de embalses | ID desde diccionario de variables |
| `71a7b9` / `c51127` | Niveles mínimos operativos (inferior/superior) | Contexto de embalses | ID desde diccionario |
| `f138b6` | Aportes hídricos en caudal (informe diario) | Caudales y medias históricas por serie/río | Verificado en catálogo y variables |
| `BA1C55` | Aportes hídricos en energía | Aportes en energía y media multianual | ID desde diccionario |
| `C41FE8` | Consumo de combustible por agente/planta (`ValorTexto`) | Detalle de combustible; requiere parseo de texto | ID desde diccionario |
| `b9f2ec` / `7f16cb` | Energía importada / exportada por enlace | Contraste de intercambios XM | ID desde diccionario |
| `E055B4` | Generación programada en despacho | Brecha programado vs real | Verificado en catálogo |
| `AB7D7F` | Generación ideal por planta | Comparación de despacho | Verificado en catálogo |
| `972263` | Listado de agentes registrados | Maestro agente | Verificado en catálogo |
| `e007fb` | Catálogo de datos y API | Sincronización del catálogo (401 filas) | Verificado |

Notas de acceso SIMEM: GET a `https://www.simem.co/backend-files/api/PublicData?datasetId=...&startDate=YYYY-MM-DD&endDate=YYYY-MM-DD`; sin autenticación; límites documentados de 31 días para granularidad horaria/diaria, 731 para semanal/mensual, 1.827 anual. El catálogo y el inventario de variables no tienen las mismas restricciones. La librería oficial de referencia es `EquipoAnaliticaXM/API_XM` (`pydataxm`), útil como documentación de comportamiento aunque el conector del repo sea TypeScript nativo.

### 5.2 Datos Abiertos Colombia (Socrata)

| ID | Conjunto | Editorial / frescura | Integración |
| --- | --- | --- | --- |
| `tq63-itzr` | Producción de electricidad por fuente de combustible (mensual, desde 2000) | UPME / mensual | Conector Socrata existente; tabla de contexto nacional. |
| `ptj2-kj7i` | Costos de racionamiento de energía eléctrica | UPME / actualizado dic-2026 | Indicador de contexto. |
| `vy9n-w6hc` | Meta FNCER de capacidad instalada | UPME | Seguimiento de transición energética. |
| `s54a-sgyg` | Precipitación cada 10 min por estación | IDEAM / diario | Serie ambiental; incremental por fecha y estación. |
| `hp9r-jxuu` | Catálogo Nacional de Estaciones IDEAM | IDEAM / continuo | Maestro de estaciones con coordenadas y cuencas. |
| `jxnq-r3i9` … `79gx-f3v5` | Caudales medios diarios/mensuales/anuales, máximos, horarios | IDEAM | Tipo `href`: enlazan a recursos IDEAM; no son filas Socrata. Requieren conector de descarga/DHIME. |
| `si2v-pbq5` | ANM · Anotaciones RMN de títulos activos | ANM / nov-2025 | Complemento tabular al título minero. |
| `42ha-fhvj` | ANM RUCOM · explotador autorizado–título | ANM / mar-2026 | Cruce titular/explota. |
| `gdxc-w37w` | DIVIPOLA códigos y cabeceras | DANE | Ya registrado en `observatory_sources`; usar para normalizar municipios. |
| `s2my-4tjy`, `qgqm-84gb`, `87gf-2mb9` | Activos / índice / diccionario geográfico ANLA | ANLA | Solo descubrimiento; no son datos de licencias. |

### 5.3 ANM · capas ArcGIS verificadas

Servicio base: `https://geo.anm.gov.co/webgis/rest/services/ANM/ServiciosANM/MapServer`
WFS: `.../WFSServer` · WMS: `.../WMSServer` · CRS declarado: **4686** (equivalente geográfico WGS84 para estos datos). Paginación: `resultOffset` + `resultRecordCount` (máx. 1.000); soporta `where`, `outFields`, `returnGeometry`, `orderByFields`, `returnCountOnly`, `f=json`.

| ID | Capa | Geometría | Prioridad |
| --- | --- | --- | --- |
| 4 | **Titulo Vigente** (6.242 hoy) | Polígono | Alta: capa principal de huella minera. |
| 2 | Solicitud Vigente | Polígono | Alta: presión futura sobre territorio. |
| 1 | Solicitud Área de Reserva Especial | Punto | Media. |
| 3 | Subcontrato | Polígono | Media. |
| 6, 7 | Área Indígena Restringida / Zonas Mineras Étnicas | Polígono | Alta para cruce territorial sensible (mostrar con cuidado y atribución). |
| 9–15 | Áreas Estratégicas Mineras, Inversión del Estado, Reservas (declarada/en trámite), Susceptibles, Zona Reservada, Banco de Área | Polígono | Media. |
| 17 | Punto de Atención Regional | Polígono/Punto | Baja. |

Atributos clave de título: `CODIGO_EXPEDIENTE`, `AREA_HA`, `FECHA_DE_INSCRIPCION`, `ESTADO`, `MODALIDAD`, `ETAPA`, `MINERALES`, `NOMBRE_DE_TITULAR`, `NUMERO_IDENTIFICACION`, `TIPO_DE_IDENTIFICACION`, `DEPARTAMENTOS`, `MUNICIPIOS`, `GRUPO_DE_TRABAJO`, `FECHA_TERMINACION`.

**Privacidad/minimización:** `NUMERO_IDENTIFICACION` y `TIPO_DE_IDENTIFICACION` son datos públicos del registro minero, pero el atlas no necesita mostrarlos en el popup ni enviarlos al cliente; el conector puede persistirlos en crudo para auditoría y excluirlos de la API pública.

### 5.4 UPME · Registro de Proyectos de Generación

- Índice: `https://www.upme.gov.co/simec/energia-electrica/generacion-de-energia-electrica/registro-de-proyectos-de-generacion/`
- Libros mensuales observados (ejemplo):
  `https://docs.upme.gov.co/SIMEC/Energia%20Electrica/Informes_Registro_Proyectos_Generacion/Informe_registros_activos_de_proyectos_generacion_electrica_noviembre_2026.xlsx`
- Libro de tablero:
  `.../Informes_Registro_Proyectos_Generacion/Tablero_informativo_sobre_informe_registros_activos_noviembre_2026.xlsx` (patrón observado para meses anteriores).
- Guía de registro (PDF, sep-2025) y formulario XLSX (oct-2025) en la misma página.
- Estrategia: **descubrir el enlace vigente parseando la página** (los nombres de mes están en español y pueden variar), guardar el archivo con hash SHA-256 en `backups/` o registro de documento (patrón de `sync-official-documents.ts`), parsear hojas con `xlsx`, y mapear encabezados por versión de formato. No construir la URL del mes actual a ciegas.
- Precisión territorial: la UPME advierte que los puntos son referenciales y que el registro no equivale a aprobación/viabilidad. Si el libro trae municipio, usar `municipality_reference_points` (o DIVIPOLA) como **ubicación aproximada de cabecera**, nunca como ubicación exacta del proyecto; si trae coordenadas propias, conservarlas con `approximate=false` solo si el libro las declara como tales.

### 5.5 IDEAM · precipitación y estaciones

- `s54a-sgyg`: datos cada 10 min con control de calidad básico OMM; la propia ficha recomienda validaciones adicionales para usos sensibles. El atlas debe mostrar la serie de la estación y **no interpolarla** como lluvia del área de un proyecto.
- Volumen: 144 observaciones/día/estación. Antes de sincronizar todo, decidir alcance: estaciones de las cuencas con proyectos/títulos del atlas, o catálogo completo con retención corta. El catálogo `hp9r-jxuu` permite filtrar por `zona_hidrografica`/`subzona_hidrografica` y estado.
- Los caudales (`jxnq-r3i9`, etc.) son enlaces `href` a recursos IDEAM; su integración real requiere DHIME o descarga de archivos, y queda después de la precipitación.

---

## 6. Matriz de priorización

| Fuente / vía | Autenticación | Frescura | Volumen | Esfuerzo | Valor para el atlas | Riesgo principal | Prioridad |
| --- | --- | --- | --- | --- | --- | --- | --- |
| UPME proyectos (XLSX mensual) | No | Mensual | Miles de filas/año; libro de prueba 57 KB | **S** | Alto: cartera de generación vs plantas operativas; fichas ya existen | Cambio de encabezados/formato entre meses; geografía referencial | **1** |
| ANM ArcGIS (títulos/solicitudes) | No | ~3 días | 6,2 k polígonos + capas | **M** | Alto: huella territorial y cruces | Geometrías pesadas; interpretación legal de capas | **2** |
| IDEAM precipitación (Socrata) | No | Diaria (10-min) | Millones de filas si es nacional | **M** | Medio-alto: contexto hídrico de cuencas | Volumen FreeDB; calidad; no interpolar | **3** |
| Lote 0: registro/snapshots de energía | No | Diario | Bajo-medio | **S-M** | Alto: trazabilidad y respaldo | Tocar tablas/cron existentes | **0 (habilitador)** |
| SIMEM catálogo + datasets nuevos | No | Diaria | 401 datasets; series 31 días/llamada | **M** | Medio: completar parámetros, embalses, caudales, combustible | Latencia, límites, versiones TX | **4** |
| UPME Socrata mensual (`tq63-itzr`, etc.) | No | Mensual | Bajo | **S** | Medio: contexto nacional | No es serie horaria | **5** |
| ANM Socrata (RUCOM/anotaciones) | No | Periódica | Medio | **S** | Medio: atributos de titularidad | Duplica parcialmente ArcGIS | **5** |
| ANLA licencias | Por confirmar | — | — | **L** | Medio | Acceso/términos/estabilidad | **6 (validación)** |
| IDEAM DHIME caudal/nivel | Por confirmar | — | Alto | **L** | Medio-alto | API no estable; descargas | **6** |
| SGC/ICDE | Por capa | — | — | **M** | Bajo-medio (contexto) | Licencia/escala/CRS | **7** |

Esfuerzo S ≈ 1–2 días, M ≈ 3–5 días, L ≈ 1–2 semanas, incluyendo pruebas y UI mínima, para una persona desarrolladora.

---

## 7. Diseño de integración propuesto

### 7.1 Estrategia de conectores

Crear `src/lib/connectors/` con una interfaz común, inspirada en el flujo ya probado de `source-sync.ts` pero desacoplada de Socrata:

```ts
export type SourceDomain = "OBSERVATORIO" | "ENERGIA" | "TERRITORIO";

export interface SourceConnector<TCfg = unknown> {
  key: string;                                  // "UPME_PROJECTS_XLSX"
  domain: SourceDomain;
  /** Descubre/actualiza metadatos del dataset (opcional). */
  discover?(): Promise<SourceCatalogEntry[]>;
  /** Extrae un lote usando el cursor persistido. */
  extract(cfg: TCfg, cursor: SourceCursor | null): Promise<RawBatch>;
  /** Normaliza al modelo canónico del dominio. */
  normalize(batch: RawBatch): NormalizedRecord[];
  /** Valida con Zod y separa filas válidas de cuarentena. */
  validate(rows: NormalizedRecord[]): { valid: unknown[]; invalid: InvalidRow[] };
}

export interface RawBatch {
  records: unknown[];
  cursor?: SourceCursor | null;
  rawRef?: { table: string; key: string; hash: string };
  fetchedAt: string;
}
```

- Un orquestador `runEnergySource(sourceKey, { mode, actor })` crea el run, ejecuta conector, persiste crudo/referencia + hash, upserta lo normalizado, actualiza cursor y escribe auditoría. Reutilizar la forma de `source_sync_runs` (RUNNING/SUCCEEDED/PARTIAL/FAILED, conteos, error, detalles).
- **No guardar el payload crudo masivo en `source_records`** para series IDEAM ni geometrías ANM: esa tabla está pensada para documentos/filas Socrata del observatorio. Para energía/territorio se guarda (a) el dato normalizado en tablas de dominio y (b) una referencia de lote con hash y conteo; el crudo completo puede ir a `energy_source_snapshot` solo para respuestas pequeñas (XM/SIMEM/metadatos) o a archivos en `backups/` para XLSX/GeoJSON.
- Extender el registro actual en lugar de crear otro sistema:

```sql
-- Migración 0021 (propuesta; no aplicada en esta evaluación)
ALTER TABLE observatory_sources
  ADD COLUMN domain ENUM('OBSERVATORIO','ENERGIA','TERRITORIO')
    NOT NULL DEFAULT 'OBSERVATORIO' AFTER category,
  ADD COLUMN config_json LONGTEXT NULL AFTER api_url;

ALTER TABLE observatory_sources
  MODIFY COLUMN connector
    ENUM('SOCRATA','DOCUMENTAL','XM_POST','SIMEM','ARCGIS','XLSX')
    NOT NULL DEFAULT 'SOCRATA';
```

  Las columnas `backfill_offset`/`backfill_complete` (migración `0007`) ya sirven de cursor genérico; para cursores complejos (fecha/estación, `resultOffset` de ArcGIS) usar `config_json` o una columna `cursor_json` adicional.

- Registrar cada fuente nueva como fila en `observatory_sources` con su `source_key`, `connector`, `api_url`, frecuencia, licencia y `domain`, de modo que la página de fuentes y el endpoint de sync existentes las operen (conviene que la UI de fuentes filtre por dominio o crear una vista de estado dentro de `/estudios/...` que consuma los mismos endpoints).

### 7.2 Modelo de datos de dominio (propuesta de migración `0021`)

```sql
-- Catálogo de datasets de energía/territorio (SIMEM, Socrata, ArcGIS, XLSX)
CREATE TABLE IF NOT EXISTS energy_dataset_catalog (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  source_key VARCHAR(80) NOT NULL,
  publisher VARCHAR(160) NOT NULL,
  dataset_id VARCHAR(80) NULL,
  title VARCHAR(500) NOT NULL,
  granularity VARCHAR(60) NOT NULL,          -- horaria, diaria, mensual, geometría...
  unit VARCHAR(60) NULL,
  coverage VARCHAR(240) NULL,
  license_label VARCHAR(180) NULL,
  source_url VARCHAR(1000) NOT NULL,
  api_url VARCHAR(1000) NULL,
  config_json LONGTEXT NULL,
  verified_at DATE NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE KEY energy_dataset_uq(source_key, dataset_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Snapshots de respuestas pequeñas (XM/SIMEM/metadatos), generaliza energy_xm_snapshots
CREATE TABLE IF NOT EXISTS energy_source_snapshot (
  source_key VARCHAR(80) NOT NULL,
  dataset_id VARCHAR(80) NOT NULL,
  cutoff_date DATE NOT NULL,
  payload LONGTEXT NOT NULL,
  payload_hash CHAR(64) NOT NULL,
  sync_run_id INT UNSIGNED NULL,
  collected_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (source_key, dataset_id, cutoff_date),
  KEY energy_snapshot_run_idx(sync_run_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- UPME: extender la tabla de proyectos existente en vez de duplicar
ALTER TABLE energy_studies_projects
  ADD COLUMN external_key VARCHAR(160) NULL AFTER id,
  ADD COLUMN source_run_id INT UNSIGNED NULL AFTER source_date,
  ADD COLUMN raw_json LONGTEXT NULL AFTER source_run_id,
  ADD COLUMN geo_precision ENUM('EXACTA','CABECERA_MUNICIPAL','REFERENCIAL','DESCONOCIDA')
    NOT NULL DEFAULT 'DESCONOCIDA' AFTER longitude,
  ADD COLUMN record_status VARCHAR(40) NOT NULL DEFAULT 'ACTIVO' AFTER geo_precision,
  ADD COLUMN first_seen_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN last_seen_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  ADD UNIQUE KEY energy_project_external_uq(external_key);

-- ANM: títulos/solicitudes con GeoJSON (patrón poa_geometries)
CREATE TABLE IF NOT EXISTS energy_mining_title (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  external_code VARCHAR(40) NOT NULL,         -- CODIGO_EXPEDIENTE
  layer_id INT NOT NULL,                      -- 4 título, 2 solicitud...
  layer_name VARCHAR(120) NOT NULL,
  status VARCHAR(60) NULL,
  modality VARCHAR(60) NULL,
  stage VARCHAR(100) NULL,
  minerals VARCHAR(4000) NULL,
  holder_name VARCHAR(4000) NULL,             -- sin número de identificación en API pública
  departments VARCHAR(4000) NULL,
  municipalities VARCHAR(4000) NULL,
  area_ha DECIMAL(18,4) NULL,
  inscribed_on DATE NULL,
  expires_on DATE NULL,
  geometry_type ENUM('Polygon','MultiPolygon') NOT NULL,
  geojson_payload LONGTEXT NOT NULL,
  bbox_min_lat DECIMAL(10,7) NULL, bbox_max_lat DECIMAL(10,7) NULL,
  bbox_min_lng DECIMAL(10,7) NULL, bbox_max_lng DECIMAL(10,7) NULL,
  payload_hash CHAR(64) NOT NULL,
  source_run_id INT UNSIGNED NULL,
  first_seen_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY energy_mining_title_uq(layer_id, external_code),
  KEY energy_mining_status_idx(status),
  KEY energy_mining_dept_idx(departments(80))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- IDEAM: estaciones y observaciones
CREATE TABLE IF NOT EXISTS energy_monitoring_station (
  station_code VARCHAR(30) PRIMARY KEY,
  name VARCHAR(240) NOT NULL,
  category VARCHAR(80) NULL,
  technology VARCHAR(80) NULL,
  status VARCHAR(40) NULL,
  department VARCHAR(120) NULL,
  municipality VARCHAR(120) NULL,
  hydro_area VARCHAR(160) NULL,
  hydro_zone VARCHAR(160) NULL,
  hydro_subzone VARCHAR(160) NULL,
  latitude DECIMAL(10,7) NULL,
  longitude DECIMAL(10,7) NULL,
  altitude DECIMAL(10,2) NULL,
  installed_on VARCHAR(20) NULL,
  entity VARCHAR(160) NULL,
  last_seen_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS energy_hydro_observation (
  station_code VARCHAR(30) NOT NULL,
  sensor_code VARCHAR(30) NOT NULL,
  observed_at DATETIME NOT NULL,
  variable VARCHAR(60) NOT NULL DEFAULT 'PRECIPITACION',
  value DECIMAL(18,4) NULL,
  unit VARCHAR(30) NOT NULL,
  quality_note VARCHAR(240) NULL,
  source_run_id INT UNSIGNED NULL,
  fetched_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (station_code, sensor_code, observed_at),
  KEY energy_hydro_time_idx(observed_at),
  KEY energy_hydro_station_time_idx(station_code, observed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

Decisiones de almacenamiento:

- **GeoJSON completo en `LONGTEXT`**, como ya hace `poa_geometries`; las consultas por ventana usan las columnas `bbox_*` y los filtros de departamento. Si el volumen o las consultas espaciales crecen, se puede añadir una columna `GEOMETRY` con índice espacial en una migración posterior (verificar soporte de la versión MySQL de FreeDB antes de usar tipos espaciales).
- **Series IDEAM con clave primaria compuesta** para upsert idempotente y retención por `observed_at` (evento programado de depuración o particionado futuro). No guardar el crudo de cada lote en MySQL.
- **No sobrescribir historia de proyecto:** el upsert por `external_key` actualiza el registro canónico y `raw_json` conserva el último libro; si se requiere auditoría de cambios entre cortes mensuales, añadir `energy_project_snapshot(project_id, source_run_id, raw_json, captured_at)` en el Lote 1.

### 7.3 API propuesta

Reutilizar el prefijo existente `/api/estudios/energia` y el patrón de `/api/sources/[id]/sync`:

- `GET /api/estudios/energia/fuentes` → catálogo `energy_dataset_catalog` + último run por fuente (estado, conteos, fecha, hash). Alimenta el panel "Datos" y una vista de estado.
- `POST /api/estudios/energia/fuentes/[sourceKey]/sync` → ADMIN o `CRON_SECRET`; invoca el conector.
- `GET /api/estudios/energia/proyectos?fuente=UPME&departamento=&tecnologia=` → extender el GET actual (hoy devuelve todos los proyectos sin filtro) incluyendo `geoPrecision`, `recordStatus`, `sourceDate`.
- `GET /api/estudios/energia/mineria?bbox=w,s,e,n&capa=4&departamento=` → GeoJSON `FeatureCollection` simplificado para el viewport; excluye números de identificación.
- `GET /api/estudios/energia/hidrologia/estaciones?cuenca=&departamento=` y `GET /api/estudios/energia/hidrologia/series?estacion=&desde=&hasta=`.
- `GET /api/cron/fuentes-energia` (nuevo cron escalonado en `vercel.json`) o extender `/api/cron/sources` para que recorra también `domain<>'OBSERVATORIO'`. Mantener `maxDuration` y dividir trabajos pesados por fuente/dataset.

### 7.4 UI propuesta (sin romper el atlas actual)

- **Panel "Capas" (`layers`)**: añadir grupo "Territorio" con casillas:
  - Títulos mineros vigentes (ANM) y Solicitudes;
  - Proyectos de generación UPME (cartera);
  - Estaciones IDEAM con datos recientes.
- **Capa ANM**: polígonos Leaflet con estilo por `estado`/`etapa`, popup con código de expediente, minerales, titular (nombre), área, departamento/municipio, fechas y enlace a la fuente ANM; aviso fijo: *"La capa refleja la situación catastral/minera publicada por la ANM en la fecha de corte; no prueba actividad en campo, ni impacto, ni consulta previa."*
- **Capa UPME**: marcadores diferenciados de las plantas operativas (XM) por forma/color; popup con fase, MW, tecnología, fechas previstas, precisión de la ubicación y enlace al XLSX del corte. Los puntos de cabecera municipal se muestran con patrón visual de "ubicación aproximada", igual que las plantas aproximadas actuales.
- **Capa IDEAM**: marcador de estación + sparkline de precipitación del rango; mostrar huecos y unidad; nunca interpolar.
- **Panel "Datos" (`sources`)**: tabla de fuentes con editorial, corte, frecuencia, último sync, registros, enlace y advertencia; sustituir la lista actual de enlaces estáticos por una combinación de metadatos de `energy_dataset_catalog` y el texto metodológico existente.
- **Fichas (`/fichas`)**: como ya leen `energy_studies_projects`, los proyectos UPME aparecen de inmediato; añadir etiqueta de fuente/corte y filtros por fuente y fase. Las observaciones editoriales existentes se mantienen.
- **`SourceExplorer`**: cuando una ficha de recurso (biomasa, geotermia, etc.) tenga un dataset verificado, enlazarlo al dataset/capa correspondiente en lugar de solo el enlace genérico UPME.

### 7.5 Reglas de calidad y normalización

- Metadatos obligatorios por registro: `source_key`, `dataset_id`/archivo, `external_key`, fecha de observación/corte, `fetched_at`, unidad, periodicidad, cobertura, precisión geográfica, licencia/atribución y URL de origen.
- Unidades: la API XM entrega kWh y el atlas convierte a potencia media horaria (MW) dividiendo entre 1.000; conservar esa convención documentada. UPME MW; ANM hectáreas; IDEAM mm; caudales m³/s cuando se integren.
- Geografía: normalizar a WGS84 lat/lng; ANM declara SRID 4686. Cruzar municipios con DIVIPOLA (`gdxc-w37w` ya registrado) y `municipality_reference_points`.
- Validación Zod por lote: rangos de coordenadas, pares lat/lng, fechas válidas, enumeraciones; las filas inválidas van a una tabla/registro de cuarentena con el error, no se pierden ni contaminan el lote válido.
- Idempotencia: `external_key` + hash; upsert; los snapshots y archivos originales son inmutables.
- Versiones SIMEM: conservar la regla TX2 > TX1 ya implementada en `latestRecords`.

---

## 8. Plan de entregas

### Lote 0 — Base de fuentes y persistencia (habilitador, ~2–3 días)

1. Migración `0021`: `domain`, `config_json`, extensión de enum, `energy_dataset_catalog`, `energy_source_snapshot`.
2. Runner genérico de conectores + adaptador del `source-sync` actual para no duplicar lógica de runs.
3. Endpoint de sync por `sourceKey` y cron de energía; página/estado de fuentes por dominio.
4. Persistir en `energy_source_snapshot` las 14 métricas XM y los 4 datasets SIMEM de cada día consultado (o al menos el último corte exitoso por día), y usar el snapshot como segundo respaldo después del JSON estático.
5. **Criterio de aceptación:** el sync Socrata existente sigue funcionando sin cambios; un fallo de fuente queda registrado en `source_sync_runs` y visible; el atlas sigue operando si XM/SIMEM caen mientras exista snapshot del día.

### Lote 1 — UPME Registro de Proyectos (~2–3 días)

1. Conector XLSX: descubrir enlace del mes en la página UPME, descargar con hash, parsear hojas, mapear encabezados con versión de formato.
2. Upsert a `energy_studies_projects` con `external_key`, `geo_precision`, `raw_json`; geocodificación aproximada por municipio con la tabla de cabeceras.
3. Registrar la fuente en `observatory_sources` (dominio ENERGIA, conector XLSX) y programar sync mensual.
4. Etiqueta de fuente/corte y filtros en fichas; capa de proyectos en el mapa.
5. **Criterios:** segunda ejecución sin duplicados (mismo `external_key`); conteo de proyectos comparable con el libro UPME; ningún proyecto sin coordenadas inventadas (o usa cabecera marcada como aproximada); enlace al XLSX original en cada ficha.

### Lote 2 — ANM títulos y solicitudes (~3–5 días)

1. Conector ArcGIS con paginación de 1.000, reintentos y guardado GeoJSON + bbox; capas 4 y 2 primero; resto configurable.
2. API por bbox/departamento con simplificación en servidor (tolerancia ajustada al zoom) y exclusión de números de identificación.
3. Capa de polígonos en Leaflet, popups y avisos de interpretación; sync semanal (la fuente actualiza cada ~3 días).
4. **Criterios:** el total sincronizado se acerca al `count` del servicio (6.242 para capa 4 en la prueba); re-ejecución idempotente; la API responde por ventana sin leer todos los GeoJSON; el aviso legal acompaña siempre a la capa.

### Lote 3 — IDEAM precipitación y estaciones (~3–5 días)

1. Sincronizar `hp9r-jxuu` como maestro de estaciones; definir alcance de cuencas.
2. Conector Socrata incremental de `s54a-sgyg` por `fechaobservacion` y códigos de estación, con ventana de solape.
3. API de series con huecos y unidad; capa de estaciones y sparkline en el panel/ ficha de cuenca.
4. Política de retención (sugerida: 13–24 meses de 10-min; agregar agregados diarios si se necesita historia larga).
5. **Criterios:** serie verificable contra el portal IDEAM; los huecos se muestran, no se rellenan; atribución y nota de control de calidad visibles; el tamaño de tabla y el tiempo de sync entran en el presupuesto de FreeDB.

### Lote 4 — Ampliación SIMEM (~2–4 días)

1. Sincronizar catálogo `e007fb` y diccionario de variables a `energy_dataset_catalog`; buscador de datasets en el panel Datos.
2. Incorporar 2–3 datasets de alto valor con sync diario por cron: parámetros de plantas (`0bfc9d`), embalses (`A0CF2A`/`138ED1`), caudales (`f138b6`), combustible (`C41FE8`) o intercambios (`b9f2ec`/`7f16cb`).
3. Cada dataset nuevo se publica en el atlas solo si pasa validación de unidades/cobertura; si no, queda como catálogo y warning.
4. **Criterios:** ningún llamado SIMEM en el render interactivo; cada serie nueva tiene run, hash y versión; se respetan los 31 días por llamada horaria con particionado de fechas.

### Lote 5 — Contexto UPME/Socrata y ANM tabular (~1–2 días)

- `tq63-itzr`, `ptj2-kj7i`, `vy9n-w6hc` y `si2v-pbq5`/`42ha-fhvj` con el conector Socrata existente; visualizaciones mensuales en fichas o en una sección de contexto.

### Lote 6 — ANLA, DHIME caudales, SGC/ICDE (sin fecha comprometida)

- Solo después de confirmar por escrito o con pruebas anónimas: capas/servicio, licencia, estabilidad, volumen y términos de redistribución. No automatizar sesiones autenticadas.

---

## 9. Riesgos, cumplimiento y costos

- **Términos y atribución.** Los datos son públicos, pero cada fuente conserva sus condiciones: UPME (datos derivados de XM adaptados por UPME), ANM (datos abiertos con atribución), IDEAM (control de calidad básico y cláusulas de uso), OSM (licencia ODbL, ya atribuida). La UI debe mostrar editorial y enlace original; no asumir que el acceso web autoriza redistribución de documentos (para PDFs seguir el criterio del `README` de `docs/fuentes-oficiales`).
- **Datos personales.** Los títulos ANM incluyen identificación del titular. Persistir para auditoría si hace falta, pero no exponer esos campos en la API pública ni en el cliente.
- **Volumen en FreeDB.** IDEAM 10-min es el riesgo principal: con 100 estaciones son ~5,2 M filas/año. Definir alcance por cuencas, retención y, si hace falta, agregados diarios. ANM es manejable (miles de polígonos), pero los GeoJSON completos pueden pesar decenas de MB: simplificar por zoom y no enviarlos completos al navegador.
- **Límites de Vercel.** Los crons actuales usan `maxDuration=60`; SIMEM y las cargas iniciales de IDEAM/ANM pueden superarlo. Para la carga inicial usar scripts `tsx`/Node ejecutados localmente (patrón ya usado para catálogos y documentos) y dejar el cron solo para incrementales pequeños. Revisar el plan de Vercel y la cuota de crons antes de añadir horarios.
- **Disponibilidad y cambios de forma.** SIMEM fue lento en la prueba; UPME puede cambiar nombres/hojas; ANM puede versionar el servicio. Los conectores deben descubrir metadatos, validar y fallar en estado `FAILED` con mensaje visible, nunca romper el atlas (el patrón de `Promise.allSettled` + warnings de `energy-atlas.ts` debe mantenerse).
- **Interpretación territorial.** Cruces y buffers son señales para revisión técnica; no acreditan afectación, impacto, causalidad ni consulta previa. Los avisos ya presentes en el estudio original y en el flujo DC deben replicarse en cada capa nueva.
- **Seguridad.** Los endpoints de sync quedan solo para ADMIN o `CRON_SECRET` (como `/api/sources/[id]/sync`); validar `bbox`, fechas y parámetros de estación con Zod; no aceptar URLs arbitrarias del cliente.
- **Compatibilidad del framework.** El repo advierte en `AGENTS.md` que usa una versión de Next.js con cambios de API; antes de escribir rutas/componentes nuevos hay que consultar `node_modules/next/dist/docs/` y seguir las convenciones de las rutas existentes (route handlers con `runtime="nodejs"` y `dynamic="force-dynamic"` donde ya se usa).

---

## 10. Recomendación de decisión

1. **Aprobar el Lote 0 y el Lote 1 (UPME)** como primer incremento: es el de menor riesgo, reutiliza tabla, dependencia, vista y patrón de sync, y entrega proyectos reales en las fichas existentes.
2. **Continuar con ANM (Lote 2)** por el salto cualitativo que da al mapa territorial, usando ArcGIS REST y el patrón GeoJSON ya existente.
3. **Integrar IDEAM por Socrata (Lote 3)** con alcance de cuencas y retención definida; dejar DHIME/caudales para después.
4. **Ampliar SIMEM (Lote 4)** solo sobre el runner de cron/snapshots, usando el catálogo `e007fb` y el diccionario de variables.
5. **No comprometer ANLA ni SGC/ICDE** hasta completar la validación de acceso, licencia y estabilidad.
6. Actualizar el estudio original con los endpoints e IDs verificados y dejar este documento como anexo de evaluación y backlog priorizado.

---

## 11. Anexo · Evidencia de las pruebas (2027-01-01)

URLs consultadas directamente (sin autenticación):

- `https://servapibi.xm.com.co/hourly` (POST, métrica `Gene`)
- `https://www.simem.co/backend-files/api/PublicData?datasetId=e007fb&startDate=1990-01-01&endDate=2027-01-01`
- `https://www.simem.co/backend-files/api/PublicData?datasetId=055A4D&startDate=2026-12-27&endDate=2026-12-27` (timeout en la prueba)
- `https://www.simem.co/backend-datos/vars/listado_variables.json`
- `https://www.datos.gov.co/resource/tq63-itzr.json?$limit=2`
- `https://www.datos.gov.co/resource/s54a-sgyg.json?$limit=1`
- `https://www.datos.gov.co/resource/hp9r-jxuu.json?$limit=2`
- `https://www.datos.gov.co/catalog/v1?domains=datos.gov.co&q=...` (búsquedas ANM, UPME, IDEAM, ANLA, caudales)
- `https://geo.anm.gov.co/webgis/rest/services/ANM/ServiciosANM/MapServer?f=json`
- `https://geo.anm.gov.co/webgis/rest/services/ANM/ServiciosANM/MapServer/4/query?where=1=1&returnCountOnly=true&f=json` → `6242`
- `https://geo.anm.gov.co/webgis/rest/services/ANM/ServiciosANM/MapServer/4/query?...&resultRecordCount=1&f=json`
- `https://www.upme.gov.co/simec/energia-electrica/generacion-de-energia-electrica/registro-de-proyectos-de-generacion/`
- `https://docs.upme.gov.co/SIMEC/Energia%20Electrica/Informes_Registro_Proyectos_Generacion/Informe_registros_activos_de_proyectos_generacion_electrica_noviembre_2026.xlsx` (respuesta 206, 57.529 bytes)

Referencias documentales:

- Estudio previo: [`estudio-fuentes-atlas-minero-energetico.md`](./estudio-fuentes-atlas-minero-energetico.md)
- Metodología del atlas: [`atlas-energia.md`](./atlas-energia.md)
- Auditoría MySQL y estado de migraciones: [`auditoria-migracion-mysql-2027-01-01.md`](./auditoria-migracion-mysql-2027-01-01.md)
- API XM / SIMEM (librería oficial): <https://github.com/EquipoAnaliticaXM/API_XM>
- Manual de geoservicios ANM: <https://www.anm.gov.co/sites/default/files/DocumentosAnm/manual-de-usuario-geoservicios-17022021-V2.pdf>
- IDEAM DHIME: <https://www.ideam.gov.co/dhime>
- ANLA SIG: <https://www.anla.gov.co/instrumentos-permisos-y-tramites-ambientales/sistema-de-informacion-geografica>

*Esta evaluación registra el estado verificado el 2027-01-01. Los servicios externos cambian; cada conector debe revalidar metadatos, respuesta y términos antes de activar sincronización automática.*
