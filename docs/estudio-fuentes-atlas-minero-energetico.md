# Estudio de ampliación de fuentes del Atlas Mineroenergético

**Fecha de revisión:** 2027-01-01
**Alcance:** fuentes públicas para analizar operación eléctrica, proyectos minero-energéticos, variables ambientales y contexto espacial de Colombia.

> **Actualización de evaluación (2027-01-01):** este estudio fue evaluado contra el código del repo y mediante pruebas en vivo a las fuentes. La evaluación técnica, los endpoints e IDs verificados (SIMEM `e007fb`, ANM ArcGIS con 6.242 títulos, XLSX mensual UPME, IDEAM Socrata `s54a-sgyg`/`hp9r-jxuu`), el diseño de migración/API/UI y el backlog por lotes están en [`evaluacion-integracion-fuentes-atlas-2027-01-01.md`](./evaluacion-integracion-fuentes-atlas-2027-01-01.md). Los ajustes principales: UPME y ANM son los conectores más listos para implementar; IDEAM tiene vía Socrata además de DHIME; SIMEM debe ampliarse por cron/snapshots y no en el request interactivo; ANLA sigue sin servicio público de licencias confirmado.

## Hallazgos

El atlas ya trabaja con datos horarios de XM/SIMEM y variables del sistema eléctrico. La siguiente ampliación debe conectar esas series con registros de proyectos, capas mineras, licenciamiento y condiciones hidrometeorológicas. Cada dato debe conservar la fuente, identificador original, fecha de publicación, fecha de observación, unidad, periodicidad, cobertura y nivel de precisión geográfica.

| Prioridad | Fuente | Cobertura útil | Acceso y actualización | Integración recomendada |
| --- | --- | --- | --- | --- |
| P0, ampliar | XM / SIMEM | Generación y mercado: mediciones horarias, despacho, disponibilidad, intercambios, embalses, caudales y precios; metadatos de plantas y conjuntos | API pública SIMEM, consulta con `datasetId`, `startdate` y `enddate`; algunos conjuntos reciben versiones posteriores | Añadir catálogo de datasets e ID original, preservar versión/corte y registrar revisiones. Completar emisiones y combustibles únicamente con series oficiales publicadas por XM. |
| P1 | UPME, Registro de Proyectos de Generación | Tecnología, capacidad estimada, fase del registro y fechas de construcción u operación; permite analizar cartera futura frente a infraestructura | Tablero y publicaciones UPME. La página advierte que los puntos geográficos son referenciales y que el registro no equivale a aprobación o viabilidad | Importar copias fechadas. Guardar MW, tecnología, fase, fechas previstas, departamento/municipio y precisión. No tratar el punto de referencia como polígono de obra. |
| P1 | ANM, servicios geográficos | Títulos, solicitudes, restricciones y capas de interés minero; intersecciones espaciales con líneas, plantas, cuencas y comunidades | Servicios públicos WMS/WFS y visor geográfico; hay endpoints de capacidades y exportación | Consultar metadatos y capas WFS por lote. Mantener geometría original, CRS, fecha de consulta y versión de capa. La geometría muestra situación catastral, no prueba actividad en campo. |
| P1, sujeto a acceso | ANLA, SIG / ÁGIL | Licencias, expedientes, geometrías y capas asociadas con evaluación y seguimiento ambiental | El SIG publica documentación y servicios geográficos; algunas funciones de AGIL requieren sesión. Debe verificarse cuáles capas y atributos son anónimos y reutilizables | Integrar solo servicios públicos confirmados. Guardar número de expediente, acto, estado y geometría; enlazar documentos oficiales. No automatizar extracción de zonas tras autenticación. |
| P2 | IDEAM, DHIME | Series de precipitación, temperatura, nivel y caudal, junto con metadatos y ubicación de estaciones | Portal oficial de consulta y descarga; la revisión no confirmó un API público estable sin autenticación | Iniciar con catálogo de estaciones y descargas autorizadas. Controlar unidad, código de estación, estado de serie, intervalo faltante y fuente del dato. Evitar interpolar una estación como observación directa del área de un proyecto. |
| P2 | UPME / Datos Abiertos | Balance Energético Colombiano, producción mensual por fuente y combustible, precios de minerales y costos de racionamiento | Portal UPME y conjuntos de datos abiertos; la frecuencia se define por conjunto y puede ser anual, trimestral o mensual | Sincronizar por ID de conjunto de datos, conservar metadatos y fecha de actualización del catálogo. Útil para contraste sectorial y contexto nacional, no sustituye las mediciones horarias SIMEM. |
| P3 | SGC e ICDE | Geología, amenazas, cartografía base y límites para contexto acumulativo | Geoservicios y catálogos institucionales, con disponibilidad/licencia que se verifica por capa | Añadir después de confirmar servicio, escala, CRS, licencia y metadatos. Mostrar estas capas como contexto espacial, sin inferir causalidad ambiental. |

## Evaluación técnica

1. **Conectores.** Mantener una interfaz común por fuente con catálogo, extracción incremental, normalización, validación, persistencia de la respuesta original y registro de ejecución. Para REST, usar paginación y rango temporal. Para WFS, leer `GetCapabilities` y `DescribeFeatureType`, consultar por lotes y limitar geometrías por extensión. Para portales de descarga, registrar archivo, hash SHA-256, fecha y operador de la carga.
2. **Modelo de datos.** Separar `source_dataset`, `source_snapshot`, `energy_asset`, `energy_project`, `mining_title`, `environmental_licence`, `monitoring_station`, `observation`, `geometry` y tablas de relación. Nunca sobrescribir la fila de origen: guardar snapshots y enlazar una versión canónica con historial.
3. **Parámetros técnicos.** Normalizar tipo de activo y tecnología, potencia nominal/efectiva (MW), energía (MWh/GWh), tensión (kV), combustible, factor de emisiones y unidad, fecha/hora local, fase, estado, coordenadas/CRS, identificador oficial y nivel de precisión. Distinguir medición, dato calculado, valor referencial y dato ausente.
4. **Análisis acumulativo.** Calcular intersecciones y buffers configurables entre proyectos, títulos, infraestructura, cuencas/estaciones y territorios. Los resultados son señales para revisión técnica: no acreditan por sí solos afectación, impacto, causalidad o consulta previa.
5. **Calidad y auditoría.** Guardar request, código HTTP, fecha de extracción, origen, paginación, hash, conteos y errores. Comparar nuevos snapshots, identificar cambios de geometría y atributos, y publicar el último corte verificado en el atlas. Los datos corregidos por la fuente deben permanecer trazables.

## Secuencia propuesta

- **Fase 1:** catálogo y metadatos SIMEM; completar variables que ya cuentan con dataset e historial reproducible.
- **Fase 2:** UPME Registro de Proyectos de Generación y datasets de producción por combustible, con fechas de corte y precisión territorial declarada.
- **Fase 3:** catálogo ANM WMS/WFS y descarga de capas mineras públicas; crear cruces geoespaciales explicables.
- **Fase 4:** validar con ANLA la lista de capas públicas de SIG/ÁGIL y automatizar solo servicios no sujetos a sesión.
- **Fase 5:** evaluar catálogo DHIME y descarga de series IDEAM; instrumentar controles de continuidad y unidad.
- **Fase 6:** incorporar cartografía y fuentes adicionales de SGC/ICDE después de verificación de escala, licencia y compatibilidad.

## Decisión recomendada

Priorizar UPME Registro de Proyectos de Generación y servicios WFS de ANM. Son los puentes más directos entre parámetros técnicos del atlas y huella territorial. En paralelo, ampliar el catálogo SIMEM con más conjuntos, conservar revisiones de origen y registrar toda sincronización. La integración de ANLA e IDEAM debe pasar primero por validación de acceso, atributos reutilizables, términos y estabilidad del servicio.

## Fuentes consultadas

- [XM: acceso al SIMEM mediante API y librería oficial](https://www.xm.com.co/servicios-de-informacion/boletin-viaenergetica/accede-y-analiza-los-datos-del-simem-de-forma-agil-con)
- [XM: guía de acceso a la API SIMEM](https://www.xm.com.co/sites/default/files/inline-files/Preguntas%20y%20respuestas%20SiMEM_1.pdf)
- [UPME: Registro de Proyectos de Generación](https://www.upme.gov.co/simec/energia-electrica/generacion-de-energia-electrica/registro-de-proyectos-de-generacion/)
- [UPME: datos abiertos](https://www.upme.gov.co/home/datos-abiertos/)
- [UPME: Sistema de Información Geográfica](https://www.upme.gov.co/simec/sistema-de-informacion-geografica/)
- [ANM: servicios geográficos WMS/WFS](https://annamineria.anm.gov.co/)
- [ANLA: Sistema de Información Geográfica](https://www.anla.gov.co/instrumentos-permisos-y-tramites-ambientales/sistema-de-informacion-geografica)
- [IDEAM: DHIME](https://www.ideam.gov.co/dhime)
- [Datos Abiertos: UPME, producción mensual de electricidad por fuente de combustible](https://www.datos.gov.co/Minas-y-Energ-a/Producci-n-de-electricidad-por-fuente-de-combustib/tq63-itzr/about_data)

La disponibilidad y periodicidad cambian por conjunto y servicio. Este documento registra la revisión y la propuesta técnica; cada conector deberá verificar sus metadatos y respuesta antes de habilitar sincronización automática.
