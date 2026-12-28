import fs from 'node:fs';
const path='public/openapi.json',spec=JSON.parse(fs.readFileSync(path,'utf8'));
spec.tags.push({name:'Contacto',description:'Solicitudes públicas para API, colaboración y consultas generales'});
spec.paths['/contacto']={
  post:{tags:['Contacto'],operationId:'createContactInquiry',summary:'Envía una solicitud de acceso o contacto',requestBody:{required:true,content:{'application/json':{schema:{$ref:'#/components/schemas/ContactInquiryInput'}}}},responses:{201:{description:'Solicitud registrada',content:{'application/json':{schema:{type:'object',properties:{ok:{type:'boolean'},message:{type:'string'}}}}}},400:{$ref:'#/components/responses/BadRequest'},503:{$ref:'#/components/responses/ServiceUnavailable'}}},
+  get:{tags:['Contacto'],operationId:'listContactInquiries',summary:'Lista los mensajes para administración',description:'Restringido al usuario ADMIN darioalejandrovv@gmail.com. Devuelve mensajes y total de no leídos.',security:[{MunaySession:[]}],responses:{200:{description:'Bandeja de entrada',content:{'application/json':{schema:{type:'object',properties:{unreadCount:{type:'integer'},rows:{type:'array',items:{$ref:'#/components/schemas/ContactInquiry'}}}}}}},403:{$ref:'#/components/responses/Forbidden'}}}
+};
spec.paths['/contacto/{id}/read']={post:{tags:['Contacto'],operationId:'markContactInquiryRead',summary:'Marca un mensaje como leído',security:[{MunaySession:[]}],parameters:[{name:'id',in:'path',required:true,schema:{type:'integer',minimum:1}}],responses:{200:{description:'Estado actualizado'},403:{$ref:'#/components/responses/Forbidden'},400:{$ref:'#/components/responses/BadRequest'}}}};
+spec.components.schemas.AgendaItem.properties.externalId={type:['string','null'],description:'Identificador del registro en la fuente (por ejemplo, id de evento del Senado). No se debe tratar como radicado del proyecto.'};
+spec.components.schemas.AgendaItem.properties.agendaTime={type:['string','null'],description:'Hora publicada por la fuente para la agenda'};
+spec.components.schemas.ContactInquiryInput={type:'object',required:['name','email','subject','message'],properties:{name:{type:'string',minLength:2,maxLength:160},email:{type:'string',format:'email',maxLength:190},organization:{type:['string','null'],maxLength:220},inquiryType:{type:'string',enum:['API','COLLABORATION','GENERAL']},subject:{type:'string',minLength:3,maxLength:220},message:{type:'string',minLength:20,maxLength:5000},website:{type:'string',description:'Campo anti-spam oculto; mantener vacío.'}}};
+spec.components.schemas.ContactInquiry={allOf:[{$ref:'#/components/schemas/ContactInquiryInput'},{type:'object',properties:{id:{type:'integer'},readAt:{type:['string','null'],format:'date-time'},notifiedAt:{type:['string','null'],format:'date-time'},createdAt:{type:'string',format:'date-time'}}}]};
+fs.writeFileSync(path,JSON.stringify(spec,null,2)+'\n');
+'@ | node --input-type=module; @'
# Matriz de visuales ONCPLI y correspondencia Munay Sune

La explicación ONCPLI y sus capturas en `docs/media/onicpli-reference` se usan como referencia de navegación y datos. La identidad, paleta, textos y prioridades del sitio de Fundación Munay Sune se mantienen propios.

| Visual / flujo observado en ONCPLI | Estado en Munay Sune | Implementación actual | Trabajo pendiente |
|---|---|---|---|
| Entrada por módulos y cortina explicativa | Implementado, ampliado | Al abrir el módulo aparece un carrusel de seis diapositivas con imagen de fondo, icono, explicación y enlace por ruta: POAs/territorio, agenda, normas, publicaciones, modelo relacional y enfoque jurídico-legislativo. | Añadir ilustraciones más específicas a biblioteca/jurisprudencia cuando existan recursos licenciados adicionales. |
| Menú lateral con módulos | Implementado | Resumen, procesos, agenda, normas, publicaciones y documentación API; fuentes/ETL solo aparecen a ADMIN. | Ninguno funcional. |
| Mapa territorial con filtros y puntos | Implementado | Leaflet/OpenStreetMap, filtros, marcadores agrupados, distinción de coordenada de proyecto y punto de cabecera municipal. | Aumentar cobertura de coordenadas de sitio con fuentes verificadas. |
| Tabla inferior exportable | Implementado | DataGrid MUI con paginación, búsqueda, orden, filtros, columnas y exportación. | Los filtros locales del toolbar operan sobre la página cargada; ampliar búsqueda server-side de DataGrid. |
| Ficha POA con relación a comunidad, etapas y evidencia | Implementado | Comunidad, etapa, eventos, ubicación, bitácora autorizada y geometrías publicadas. | Incorporar más documentos por registro cuando fuentes/licencias lo permitan. |
| Reporte territorial tipo informe | Implementado para registros disponibles | Resumen, cobertura de datos, serie anual de eventos fechados, distribución por etapa/estado/sector/territorio, mapa, tabla de POAs y exportación CSV/JSON/impresión-PDF. | Incluir más variables ambientales y rutas geográficas únicamente al obtener registros fuente estructurados y validados. |
| Agenda legislativa y judicial separadas | Implementado | Selector legislativo/judicial y vistas Calendario, Tabla y Archivos. Calendario usa fechas explícitas. | Incorporar mantenedor/ETL masivo de iniciativas con radicado, autoría, ponente y fecha de radicación. Los eventos del Senado son agenda, no radicados. |
| Modal de detalle legislativo/judicial | Implementado en estructura | Diferencia campos de proyecto y decisión judicial; muestra ID de origen, hora de agenda, fuente y metadatos. Cuando hay PDF local o directo, lo previsualiza en un panel integrado; si no existe, lo declara y enlaza a la fuente. | El conjunto abierto judicial actual no trae magistrados, demandado ni texto del fallo; integrarlos desde relatorías con metadatos verificables. |
| Matriz de jurisprudencia con campos propios | Parcial | El modelo reserva despacho, radicado, magistratura, demandado y fallo. | Poblar magistratura, demandado y fallo desde providencias oficiales; no vienen completos en el índice de 283 registros del dataset abierto. |
| Vista de Archivos con tarjetas y origen | Parcial | Catálogo de fichas, enlaces locales y originales, con previsualización integrada de los PDF locales asociados. | Miniaturas/capturas individuales por documento y filtros de tipo dentro de la vista Archivos. |
| Boletines, reportes y biblioteca | Implementado | Catálogo con tema, pueblo, territorio, archivo local y vista previa PDF. Índice local por términos y página permite buscar el contenido archivado sin reproducirlo en resultados. | Ampliar fuentes publicadas por pueblos y regiones, manteniendo atribución. |
| Fuentes y sincronización | Implementado para fuentes configuradas | Índice, capturas, hashes, API pública y sincronización documental/Socrata. | Añadir más conectores y calendario de revisión por entidad. |
| Comunicaciones del observatorio | Parcial | Entidad de contacto pública para API/colaboración, alerta emergente/badge y bandeja ADMIN. | Un módulo de denuncias/casos requiere esquema de confidencialidad, roles y protocolo institucional distinto. |
| Autenticación y roles | Implementado | Sesión segura, acciones editoriales, ETL privilegio ADMIN. | Aplicar CRUD y auditoría por módulo de agenda conforme se incorpore su mantenedor. |
| API y documentación interactiva | Implementado | OpenAPI 3.1, Swagger UI y filtros LoopBack. | Añadir ejemplos de uso real por cada cliente de integración. |

## Nota para revisar la fidelidad

Se mantiene el patrón de navegación de ONCPLI —módulos, mapa/tabla, calendario/tabla/archivos, ficha de detalle y metadata específica— sin copiar contenido protegido ni presentar como datos reales los campos que las fuentes no suministran. Para capturas usadas en la investigación, ver `docs/media/onicpli-reference/` y el manual de usuario.
