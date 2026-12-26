# Fuentes oficiales archivadas

Copias descargadas localmente el 26 de diciembre de 2026. El sistema de producción también conserva los documentos en la tabla `source_documents`; cada captura registra la URL original, fecha, tamaño y SHA-256.

| Documento | Publicador | Fecha del documento | Uso | URL oficial | SHA-256 |
|---|---|---|---|---|---|
| `senado-agenda-legislativa.pdf` | Senado de la República | 14–18 dic 2026 | Orden del día semanal y proyectos para discusión y votación | https://www.senado.gov.co/index.php/documentos/senado-prensa/agenda-legislativa-actual | `ECCADB0ED451E63FE431B2224A283C81EB1BC1747EB2F0C1CD67040446194107` |
| `mininterior-procedimiento-consulta-previa.pdf` | Ministerio del Interior | 10 oct 2026 (última modificación HTTP) | Procedimiento para consulta previa y determinación de procedencia y oportunidad | https://www.mininterior.gov.co/wp-content/uploads/2026/10/pd-procedimiento-de-consulta-previa-y-la-determinacion-de-su-procedencia-y-oportunidad_-ok-gaa-dij.pdf | `5031ABAB666D30F46254BD0C8244324A2F4201D175B4F9EB198B8A15F7F06D2E` |
| `corte-boletines-jurisprudencia.pdf` | Corte Constitucional, Relatoría | ago 2026 | Último boletín mensual de tutela y constitucionalidad detectado | https://www.corteconstitucional.gov.co/relatoria/boletines-jurisprudencia | `DDF0204229C40B5EFB6433375212E3679B7C370B1EC717A092FAFFA7789A718B` |

El archivo de MySQL conserva también el boletín de marzo de 2026 que resume la Sentencia C-448/25, además del boletín mensual más reciente. Ambos pueden descargarse desde «PDF locales» en el catálogo de fuentes.

## Fuentes que se revisarán periódicamente

- Senado: índice de agenda legislativa actual, que publica órdenes del día semanales en PDF. Captura diaria del PDF más reciente.
- Corte Constitucional: índice de boletines y cuadernos; captura del boletín temático de consulta previa y el boletín mensual reciente que lo menciona. Los fallos individuales se consultan en Relatoría, que publica texto HTML oficial.
- Ministerio del Interior: PDF del procedimiento de consulta previa; se revisa a diario y solo se reemplaza la copia si cambia el SHA-256.
- SUIN-Juriscol / Datos Abiertos Colombia (`fiev-nid6`): API Socrata incremental diaria para normas y sus metadatos.
- Jurisprudencia indígena del Consejo de Estado (`shrb-iwqu`): API Socrata incremental diaria.

La cronología del Senado cambia durante la semana y los portales pueden corregir sus documentos. La copia conserva procedencia; debe cotejarse con la página institucional antes de citarla. El acceso público no implica necesariamente una licencia abierta de redistribución.
