# Fundación Munay Sune

Sitio institucional y Observatorio territorial de derechos humanos, consulta previa y protección ambiental.

## Vistas

- Las páginas institucionales conservan el sitio previo en `public/` y mantienen el enlace **Observatorio** en su navegación.
- `/observatorio`: tablero de POAs, filtros en vivo, resultados paginados y mapa OpenStreetMap.
- `/observatorio/reportes`: informes filtrables por territorio, comunidad, sector, etapa y periodo, con métricas, mapa, relaciones POA–comunidad y descargas CSV/JSON o impresión a PDF.
- `/observatorio/poas/[código]`: ficha de proyecto, comunidad, etapas y procedencia de cada registro.
- `/observatorio/agenda`, `/observatorio/normas` y `/observatorio/publicaciones`: catálogos de seguimiento legislativo, fuentes jurídicas e investigación.
- `/observatorio/cargas`: carga Excel por lotes, revisión de diferencias y aplicación con permisos de administración.
- `/observatorio/acceso`: autenticación institucional con roles ADMIN, EDITOR, ANALYST y READER.

## Desarrollo local

Requiere Node.js 20.9 o posterior, Python con `openpyxl`, MySQL 8 y un certificado CA de confianza para TLS.

1. Copia `.env.example` a `.env.development.local` y configura `DATABASE_URL` y `MYSQL_SSL_CA_FILE`.
2. Ejecuta `npm install`, `npm run db:migrate` y `npm run dev`.
3. Abre `http://localhost:3000/observatorio`.
4. Crea el primer administrador con `ADMIN_EMAIL`, `ADMIN_NAME` y `ADMIN_PASSWORD` como variables de entorno temporales y ejecuta `npm run admin:create`.

No se habilita recuperación de contraseña por correo en este MVP. Las contraseñas se almacenan con bcrypt; las sesiones son tokens aleatorios hasheados y las sesiones y acciones administrativas se registran en MySQL.

## Fuentes POAS y ETL

`npm run db:import-references` procesa los libros presentes en `../Referentes/POAs.xlsx` y `../Referentes/Análisis BD POAS DANCP.xlsx`. No copia los Excel al repositorio. El mapeo conserva los snapshots de 2020, 2021 y febrero de 2022 como historial; modela proyecto, comunidad, vínculo y evento de etapa por separado; normaliza firmas de comunidad de forma determinista; registra hoja, fila y fuente; y no elimina un registro por estar ausente en otra carga. Los POAs retirados se etiquetan como retirados en su fuente.

El mapa distingue coordenadas verificadas del proyecto y referencias de cabecera municipal. Estas últimas sirven para lectura regional y no se presentan como sitios de obra. Una ubicación precisa requiere coordenadas, fuente, nivel de precisión y aprobación antes de hacerse pública. No se usa LLM.

## Reportes y biblioteca documental

Los reportes incluyen cobertura, indicadores de calidad, evolución de etapas fechadas, distribución por sector y territorio, comunidades vinculadas y tabla con procedencia. La incidencia se describe como relación documentada; el sistema no infiere causalidad ni afectación jurídica.

Los PDF archivados en `public/documentos/fuentes-oficiales/` se buscan por términos y páginas. Ejecuta `npm run library:index` tras añadir o reemplazar documentos para regenerar `public/documentos/biblioteca/indice-local.json`. Cada coincidencia permite abrir el archivo local en su página; el índice conserva términos y páginas, no copia el texto extraído.

## Analítica y publicación

Google Analytics 4 se activa solo después del consentimiento de analítica. Configura `NEXT_PUBLIC_GA_MEASUREMENT_ID` para habilitar la opción. Las credenciales de MySQL y la CA van a variables secretas de Vercel; nunca a Git.

Comandos principales: `npm run build`, `npm run db:migrate`, `npm run db:import-references` y `npm run admin:create`.

## Criterios de agenda basados en la demostración ONCPLI

El registro de criterios funcionales, módulos y reglas de calidad está en [`docs/criterios-negocio-observatorio-oncpli.md`](docs/criterios-negocio-observatorio-oncpli.md).

La revisión de las narraciones y pantallas de “Explicación ONCPLI, partes 1 y 2” se tradujo en una agenda con fuentes legislativas y judiciales separadas, vistas Calendario, Tabla y Archivos, búsqueda, estados visibles, ficha del registro y acceso al documento fuente. El calendario admite mes, semana, día y lista; solo posiciona un registro cuando la fuente contiene una fecha de agenda explícita. No infiere fechas a partir de la fecha de actualización.

La demostración también agrupa POAs, agenda, publicaciones, comunicaciones, normas y jurisprudencia como módulos distintos. Los roles determinan acceso al panel y acciones; el seguimiento conserva la procedencia documental para que el análisis no confunda dato observado, estado reportado y conclusión jurídica. El video es un referente funcional, no contenido para republicación.

Los metadatos públicos de boletines y reportes ONCPLI se pueden registrar idempotentemente con `npm run db:seed-oncpli-publications`. Este comando vincula cada registro al archivo original alojado por Akubadaura; no duplica sus archivos en este sitio.

## Mapa POA y referencias municipales

La portada del observatorio prioriza el mapa OSM a pantalla completa, con una bienvenida por módulos en tarjetas, filtros geográficos y una tabla inferior DataGrid. El toolbar del DataGrid incluye búsqueda, filtros/orden de columnas, selector de columnas y exportación CSV/impresión. Las coordenadas verificadas del POA tienen un marcador distinto a las referencias de cabeceras municipales.

`npm run db:import-municipality-points` sincroniza puntos municipales de [DIVIPOLA en el Portal Nacional de Datos Abiertos](https://www.datos.gov.co/d/gdxc-w37w), atribuido a DANE y con coordenadas a corte de 30-12-2024 (licencia CC BY-SA 4.0). La carga enlaza nombres de departamento y municipio normalizados; el marcador queda rotulado como referencia municipal, no como ubicación de obra. Los registros sin municipio identificable permanecen sin georreferencia: sin coordenadas del POA ni un municipio confirmado, no se puede inferir qué ciudad queda más cerca.

## API JSON y filtros LoopBack

La referencia interactiva está en [`/api/docs`](https://fundacion-munay-sune.vercel.app/api/docs) y el contrato JSON OpenAPI 3.1 en [`/openapi.json`](https://fundacion-munay-sune.vercel.app/openapi.json). Documenta los modelos de POA, comunidad, agenda, norma, publicación, bitácora, geometría y métricas.

Las colecciones de POAs, agenda, normas y publicaciones aceptan filtros LoopBack 3/4 con allowlist por modelo. Se implementan `where`, `limit`, `skip`/`offset` y `order`; el `where` admite igualdad, `eq`, `neq`, `gt`, `gte`, `lt`, `lte`, `like`, `nlike`, `inq`, `nin`, `between`, `and` y `or`. El límite máximo depende del endpoint (POAs 100; agenda 300; normas/publicaciones 250). También siguen disponibles parámetros previos como `q`, `sector`, `department`, `status`, `category` y `kind`.

```text
/api/observatorio/poas?filter={"where":{"department":"Cauca","stage":{"neq":null}},"limit":25,"skip":0,"order":"code ASC"}
/api/observatorio/poas?filter[where][department]=Cauca&filter[where][stage][neq]=null&filter[limit]=25&filter[order]=code%20ASC
```

Los campos de filtro y orden se validan mediante listas permitidas en el servidor; los valores SQL se envían parametrizados. Bitácora y escritura de geometrías requieren cookie de sesión con rol editorial.

## Contacto API

El formulario de API y colaboración registra solicitudes en la entidad contact_inquiries. El buzón emergente se limita a la cuenta ADMIN darioalejandrovv@gmail.com; el API de bandeja valida el mismo rol y correo. Las alertas dentro del observatorio funcionan sin proveedor de correo. Para activar además aviso por email configura RESEND_API_KEY y RESEND_FROM_EMAIL como variables secretas del entorno.

La matriz de visuales contrastadas con la explicación ONCPLI, con estado implementado/parcial/pendiente, está en [docs/onicpli-visual-status.md](docs/onicpli-visual-status.md).
