# Criterios funcionales derivados de la demostración ONCPLI

Este documento recoge decisiones de negocio identificadas al revisar el audio y las pantallas de “Explicación ONCPLI, partes 1 y 2”, junto con el observatorio público de Akubadaura. ONCPLI se usa como referencia funcional. La Fundación Munay Sune mantiene su identidad y debe registrar fuente y procedencia en cada dato.

## Módulos y alcance

- **POAs:** explorar planes/acciones con mapa, filtros y resúmenes; abrir el detalle del registro y sus etapas/comunidades cuando la fuente las proporcione. Coordenadas son dato explícito, con origen y precisión; nunca se deducen del nombre de un territorio.
- **Agenda:** separar asuntos legislativos de los judiciales porque corresponden a fuentes, identificadores y ciclos de seguimiento distintos.
- **Normas y jurisprudencia:** mantener registros consultables con jurisdicción, autoridad, tema, estado de vigencia y enlace a la fuente. Una iniciativa o borrador no se presenta como norma vigente.
- **Publicaciones, estudios y reportes:** catálogo que permite conocer tema, pueblo/territorio cuando conste, fecha y fuente, con apertura del documento de origen.
- **Comunicaciones/denuncias:** módulo distinto para seguimiento y consulta según su nivel de acceso; el demo indica control mediante autenticación y roles.

## Flujo de agenda

1. Elegir tipo de agenda: legislativa o judicial.
2. Buscar y filtrar los registros de esa fuente.
3. Consultar en **Calendario**, **Tabla** o **Archivos**. El calendario permite mes, semana, día y lista.
4. Abrir el detalle para revisar identificador/radicado, título, cámara o autoridad, legislatura, tema, estado, síntesis y enlace documental disponibles.
5. Abrir o descargar el documento desde la fuente enlazada.

El color del estado facilita escaneo visual, pero el texto del estado sigue siendo la referencia legible. Los estados deben conservar el valor reportado por la fuente. Si no existe fecha explícita de sesión, el elemento no se coloca en una fecha inventada: queda disponible en Tabla y Archivos.

## Metadatos y gestión por módulo

La segunda narración explica que los archivos de cada grupo necesitan columnas de detalle propias. Para iniciativas legislativas, el audio enumera radicado, autoría/ponente, fecha de radicación, tema, título y estado. Para sentencias, enumera magistratura, demandado, tema y fallo. Por eso los campos específicos no se aplanan en una única plantilla de carga. La migración `0004_agenda_docket_details.sql` incorpora metadatos legislativos y judiciales separados, además de los campos compartidos.

La demostración atribuye a administración e investigación la carga y modificación de información, y menciona publicar/eliminar, con carga masiva. Las acciones de escritura requieren autorización por rol, validación de columnas y bitácora. El portal ya cuenta con roles y una ETL por lotes para POAs; la agenda cuenta con separación de tipos, calendario, tabla, archivos y ficha con campos específicos. Aún falta una interfaz y un proceso de importación masiva para agenda legislativa/judicial y acciones CRUD con permisos: no se debe confundir la importación POA existente con esos flujos todavía pendientes.

## POAs y control territorial

El flujo de demostración presenta los POAs como un conjunto que puede recorrerse por filtros, cifras y mapa. El detalle debe permitir relacionar plan, organización/comunidad, etapa, estado y evidencia fuente sin perder la granularidad del dato. Los filtros deben afectar coherentemente resultados y métricas. Una ubicación se publica solo cuando el registro de origen ofrece latitud/longitud; no se debe geocodificar automáticamente un topónimo sensible.

## Acceso, calidad y trazabilidad

- **READER:** consulta de módulos publicados.
- **ANALYST:** consulta y análisis de datos, sin modificar fuentes originales.
- **EDITOR:** mantenimiento de registros editoriales y revisión de metadatos.
- **ADMIN:** configuración, usuarios, importaciones y acciones privilegiadas.

Los cambios administrativos y cargas ETL deben mantener bitácora, persona responsable y fuente. Importar es reconciliar y normalizar, no borrar filas por ausencia en una captura posterior. La interfaz distingue datos no disponibles, sin verificar y vigentes. No se añade generación mediante LLM.

## Traducción a la app

La vista `/observatorio/agenda` implementa el selector legislativo/judicial, las tres vistas, búsqueda y ficha de detalle. Las migraciones `0003_agenda_calendar_type.sql` y `0004_agenda_docket_details.sql` añaden el tipo, fecha explícita y atributos de cada fuente. La fecha queda opcional porque la fuente debe sustentarla. El catálogo de publicaciones enlaza a Akubadaura y conserva sus archivos en el sitio de origen.
