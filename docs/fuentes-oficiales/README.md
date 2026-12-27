# Fuentes del Observatorio Munay Sune

Copias de fuentes institucionales y del ONCPLI, versionadas bajo `public/documentos/fuentes-oficiales` y expuestas como archivos estáticos del sitio. Se usan en agenda, normas, jurisprudencia y publicaciones. El importador conserva hashes SHA-256 y puede repetirse sin duplicar registros.

| Archivo | Bytes | SHA-256 |
|---|---:|---|
| `akubadaura-oncpli-boletin-1.pdf` | 8023822 | `7EF12F83A06957796CC02587DC5E1D533D232632957CF3E45237254E00C3C912` |
| `akubadaura-oncpli-boletin-2.pdf` | 12701161 | `E59119DF7E0A0F65FE667AAD9095355D7F6BBD2011756563DEDE70D07C1A998F` |
| `akubadaura-oncpli-boletin-3.pdf` | 12423745 | `E599B173D3D3B5C6CFFD100024A32DEA4D70D1DFE8CEFCB7E85C69E8A1ADBE41` |
| `akubadaura-reporte-legislatura-2024-2025.pdf` | 19794389 | `47F9CDCA7133E88240D1E39B62C0E51C4AC5BB1632DDF6C64F017692D46B981E` |
| `akubadaura-reporte-pueblo-embera.pdf` | 20377613 | `7B2D91AC74DAB481D599664D58469EAE2330A87AC348D49CF7D87543D787E1F6` |
| `akubadaura-reporte-puerto-guzman.pdf` | 589201 | `9195C06D1263961E3580024DBEA1D10FCC2E79531E6D8D54249F5E67105D145C` |
| `akubadaura-reporte-territorio-wayuu.pdf` | 16205329 | `D3E0DE97F815E80380AE1EAD9718DF80DB02E702580A788A0E704FAA0EA0E60C` |
| `corte-boletin-marzo-2026.pdf` | 3615766 | `FDC174A2290A833606509016573A67B9F84BF9F72AF76BF592AE8757C34687BF` |
| `corte-boletines-jurisprudencia.pdf` | 1918596 | `DDF0204229C40B5EFB6433375212E3679B7C370B1EC717A092FAFFA7789A718B` |
| `corte-constitucional-C-448-25.html` | 541991 | `BF1FF5D7A5DAF8E92B1A0C88EA26FD01562CA9D2094EE9964BE82645A283C5E3` |
| `ley-21-de-1991-convenio-169-oit.pdf` | 105674 | `8231EA2E1BEA894580FCC6ECE7CF9AE9619CA63471A9957D847DD394B7EA3ED5` |
| `ley-70-de-1993.pdf` | 103057 | `5230D53795ACDA37FD04B65FB022B6CF49A9651CE293628B07D99013DFF3103B` |
| `mininterior-procedimiento-consulta-previa.pdf` | 438933 | `5031ABAB666D30F46254BD0C8244324A2F4201D175B4F9EB198B8A15F7F06D2E` |
| `senado-agenda-legislativa.pdf` | 907034 | `ECCADB0ED451E63FE431B2224A283C81EB1BC1747EB2F0C1CD67040446194107` |
| `senado-eventos-agenda-2026.json` | 203418 | `886BA703CB456C1BE5E2ACBC153FF8EAC6B49C868D0E9EDC1E191D70E06719EA` |

## Procedencia y alcance

- Senado de Colombia: API pública de agenda y PDF semanal. La agenda es un calendario publicado por el Senado; no se presenta como estado de trámite de cada proyecto.
- SUIN-Juriscol en Datos Abiertos Colombia (`fiev-nid6`): el repositorio local tenía 10.500 filas al importar; este corte es parcial respecto al catálogo nacional. Los registros retienen el enlace a SUIN/Datos Abiertos.
- Consejo de Estado, Datos Abiertos (`shrb-iwqu`): 283 providencias indexadas en la descarga; verificar texto y alcance en el despacho de origen.
- Corte Constitucional: boletín mensual y ficha HTML de C-448/25. La ficha invita a consultar la providencia original para interpretar el alcance.
- Ministerio del Interior: documento alojado como proyecto/borrador de procedimiento; no se califica como norma vigente.
- Akubadaura/ONCPLI: tres boletines y cuatro reportes archivados con sus autorías, fuentes y enlaces originales.

El acceso web a una publicación no implica una licencia de redistribución. Se conserva la atribución y el enlace de origen. Para mantener los catálogos, ejecutar `npm run catalog:import`; el proceso descarga los documentos faltantes, obtiene el JSON del Senado y refresca las tablas correspondientes. Los PDFs se publican en el observatorio como copias locales mediante `/documentos/fuentes-oficiales/<archivo>`.

## Frecuencia recomendada

- Agenda del Senado: semanal; capturar eventos al iniciar cada semana y conservar el PDF vigente.
- SUIN-Juriscol y Consejo de Estado: diaria o semanal según disponibilidad del API; revisar paginación y cambios antes de afirmar cobertura total.
- Corte Constitucional y Ministerio del Interior: revisión diaria de sus índices; descargar por hash solo si hay un cambio.
- Boletines y reportes ONCPLI: al publicarse una nueva edición.
