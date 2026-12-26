# Manual de usuario · Observatorio Fundación Munay Sune

**Versión 1.1 · 26 de diciembre de 2026**

Este manual describe las vistas y acciones disponibles en el Observatorio de la Fundación Munay Sune. La estructura de entrada por módulos, la consulta cartográfica, las vistas de agenda y la organización documental toman como referencia funcional los videos explicativos ONCPLI. La navegación y los nombres de campos corresponden a Munay Sune.

> La verificación de este manual contra correos y adjuntos de Gmail está pendiente porque Gmail no está conectado en esta conversación. El texto se elaboró con las vistas del sitio, el esquema vigente y los videos de referencia.

## 1. Entrar al observatorio

Abre [fundacion-munay-sune.vercel.app/observatorio](https://fundacion-munay-sune.vercel.app/observatorio). La primera visita muestra una cortina con tarjetas que resumen POAs y territorio, agenda, normas y publicaciones. El botón **Entrar al mapa** cierra la cortina; la ayuda puede abrirse desde el ícono `?` del encabezado.

En celular, el botón de menú despliega la navegación. Los íconos del menú representan módulos; el nombre junto al ícono identifica cada destino.

### Vistas de referencia y correspondencia

Las imágenes son fotogramas de ONCPLI, a 1280 × 720. Se incluyen para explicar de dónde salen las decisiones de flujo; la interfaz de Munay conserva su marca, tipografía, componentes MUI y distribución propia.

| Referente | Vista Munay Sune | Fidelidad funcional |
|---|---|---|
| Inicio por seis módulos | Cortina inicial con cuatro tarjetas y navegación lateral | Parcial: mismo acceso por módulos, arquitectura visual propia |
| Mapa con filtros laterales | Mapa principal, filtros plegables sobre el mapa | Alta: búsqueda, filtros y puntos integrados; cambia la posición del panel |
| Calendario / Tabla / Archivos | Selector de agenda y las tres vistas MUI | Alta en estructura y navegación |
| Ficha de proyecto con documento | Ficha POA con comunidades, eventos, ubicación y fuente | Alta en patrón de ficha; campos diferentes por dominio |
| Tarjetas con miniaturas de archivos | Vista Archivos con cards y enlaces fuente | Parcial: conserva consulta de archivos; la miniatura de cada PDF no se replica |
| Matriz judicial | Campos judiciales diferenciados en el detalle de agenda | Parcial: el modelo contempla esos campos; el catálogo judicial aún no trae registros publicados |

#### Entrada por módulos

![ONCPLI: pantalla de inicio organizada por módulos](media/onicpli-reference/01-inicio-modulos.png)

#### POAs: mapa y panel de filtros

![ONCPLI: mapa OpenStreetMap con marcadores y filtros](media/onicpli-reference/04-poas-mapa-filtros.png)

La vista actual equivalente es [/observatorio](https://fundacion-munay-sune.vercel.app/observatorio). En el mapa Munay, los marcadores municipales se identifican como referencias aproximadas.

## 2. Mapa de POAs

El mapa ocupa la vista principal. El panel superior contiene el buscador. El botón de filtros abre los selectores de sector, departamento y estado. Estos filtros actualizan los registros y puntos mostrados.

Los marcadores distinguen:

- **Coordenada de proyecto:** hay coordenadas publicadas para el POA.
- **Referencia municipal:** se usa el punto de la cabecera municipal asociado a una comunidad. Sirve para contexto territorial y no confirma dónde se encuentra la obra.

Pulsa un marcador para consultar código, nombre y precisión. Desde la ficha emergente puedes abrir la ficha POA. El ícono de información `ⓘ` abre una explicación breve; el enlace de fuente lleva al origen geográfico cuando está disponible.

### Tabla y exportación

El botón inferior **Ver tabla** abre el panel DataGrid. El toolbar permite buscar, ordenar, mostrar filtros por columna, seleccionar columnas y exportar CSV o imprimir. La paginación del panel consulta al servidor y ofrece 25, 50 o 100 filas por página. El filtro rápido del toolbar opera sobre la página cargada; los filtros del panel del mapa consultan el conjunto completo.

## 3. Ficha de un POA

La ruta de una ficha es `/observatorio/poas/{código}`. Por ejemplo: [PROY-01407](https://fundacion-munay-sune.vercel.app/observatorio/poas/PROY-01407).

Desde un marcador o desde el código en la tabla, abre la ficha. La parte superior reúne el código, la clasificación de fuente, el sector, el ejecutor, la fecha registrada y el número de comunidades.

Cada comunidad se puede desplegar para consultar estado, etapa y atributos disponibles. El historial resume eventos recientes; abre **Ver eventos anteriores** para ampliar la lista. Los íconos de información explican campos y procedencia sin añadir párrafos extensos a la pantalla.

La sección **Ubicación** enlaza a OpenStreetMap y a la fuente geográfica. Lee la etiqueta de precisión antes de usar el punto: una referencia municipal no equivale a una coordenada de obra.

## 4. Agenda legislativa y judicial

Ruta: [/observatorio/agenda](https://fundacion-munay-sune.vercel.app/observatorio/agenda).

![ONCPLI: agenda en calendario](media/onicpli-reference/06-agenda-calendario.png)

![ONCPLI: detalle legislativo y documento](media/onicpli-reference/07-agenda-ficha-documento.png)

![ONCPLI: tabla con herramientas de filtro y exportación](media/onicpli-reference/08-agenda-tabla.png)

![ONCPLI: archivo documental en tarjetas](media/onicpli-reference/09-agenda-archivos.png)

![ONCPLI: campos de referencia para una matriz judicial](media/onicpli-reference/10-matriz-judicial-metadatos.png)

En [Agenda](https://fundacion-munay-sune.vercel.app/observatorio/agenda), elige el tipo de agenda y luego una vista:

1. **Calendario:** mes, semana, día o lista. Solo se sitúan registros con una fecha de agenda explícita.
2. **Tabla:** filas paginadas, búsqueda y apertura del detalle con doble clic.
3. **Archivos:** tarjetas para abrir los documentos disponibles.

La ficha legislativa organiza radicado, autoría, ponente, fecha de radicación, tema, estado y fuente. La ficha judicial usa despacho, radicado judicial, magistratura, demandado, tema y fallo. Un campo vacío se presenta como dato no disponible, no como conclusión jurídica.

## 5. Normas, jurisprudencia y publicaciones

- **Normas:** busca por título, tema o autoridad. Revisa clase, jurisdicción y estado; abre la fuente antes de citarla. Un borrador no se debe tratar como norma vigente.
- **Publicaciones:** busca reportes y boletines por su información disponible. El botón de origen abre el documento en el sitio que lo aloja.

Rutas: [/observatorio/normas](https://fundacion-munay-sune.vercel.app/observatorio/normas) y [/observatorio/publicaciones](https://fundacion-munay-sune.vercel.app/observatorio/publicaciones).

## 6. Acceso institucional y cargas

Rutas: [/observatorio/acceso](https://fundacion-munay-sune.vercel.app/observatorio/acceso) y [/observatorio/cargas](https://fundacion-munay-sune.vercel.app/observatorio/cargas).

Las consultas públicas no requieren cuenta. Para cargar datos, usa **Acceso institucional** e ingresa con credenciales activas. La sesión vence después de ocho horas. No existe recuperación de contraseña por correo configurada en esta versión.

En **Carga y validación ETL**, un usuario con rol ADMIN o EDITOR puede seleccionar un libro `.xlsx`, `.xls` o `.xlsm` de hasta 32 MB, analizar sus hojas y preparar una validación. Revisa conteos, advertencias y errores antes de continuar. La aplicación final de una carga requiere rol ADMIN. La carga conserva procedencia y no elimina automáticamente POAs ausentes del archivo.

## 7. Interpretación y límites del dato

- Los registros reflejan las fuentes incorporadas al observatorio y pueden tener datos incompletos.
- La coordenada municipal es una referencia aproximada. Si el registro no trae coordenadas ni un municipio identificable, no se asigna una ciudad por suposición.
- El estado mostrado es el reportado por la fuente cargada.
- La procedencia, fecha, precisión y jurisdicción se deben conservar al reutilizar los datos.
- No hay generación o análisis mediante LLM en esta versión.

## 8. Guion de navegación de referencia

```mermaid
flowchart TD
    A[Inicio por módulos] --> B[POAs y territorios]
    A --> C[Agenda]
    A --> D[Normas y jurisprudencia]
    A --> E[Publicaciones]
    B --> F[Mapa y filtros]
    F --> G[Marcador y ficha POA]
    F --> H[Tabla inferior y exportación]
    C --> I[Legislativa o judicial]
    I --> J[Calendario / Tabla / Archivos]
    D --> K[Buscar y abrir fuente]
    E --> L[Buscar y abrir publicación]
    A --> M[Acceso institucional]
    M --> N[ETL: preparar, validar y aplicar]
```

## Referencias de trabajo

Las 12 capturas individuales completas están en `../Referentes/Capturas ONCPLI/Vistas individuales`; su `LEEME.md` registra timestamp, descripción y resolución. Las siete capturas usadas aquí son copias ilustrativas; son referencias ONCPLI, no recursos de identidad de Munay Sune.
