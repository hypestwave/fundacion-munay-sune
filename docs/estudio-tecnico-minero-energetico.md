# Estudio técnico ambiental de proyectos minero-energéticos

## Alcance

Módulo independiente del Observatorio y del análisis jurídico. Su propósito es organizar evidencia técnica sobre infraestructura, operación y variables ambientales por proyecto y fase. La evaluación de impactos requiere línea base, área de influencia y métodos de medición documentados.

## Referentes consultados

- Croma, visor cartográfico indicado por el usuario: https://energy.usecroma.com/ . La consulta web no permitió acceder a su contenido. No se han verificado sus capas, algoritmos ni cobertura.
- XM, repositorio oficial de herramientas API: https://github.com/EquipoAnaliticaXM/API_XM . Describe consultas por métrica, entidad, fechas y frecuencia.
- XM, Sinergox: https://sinergox.xm.com.co/ . Ofrece información del mercado y la operación del sistema eléctrico.
- UPME, boletín estadístico: https://www.upme.gov.co/simec/boletin-estadistico/ . Referencia para estadísticas y registro de proyectos.
- UPME, informe de avance de octubre de 2024, p. 8: https://docs.upme.gov.co/SIMEC/Energia%20Electrica/Seguimiento_proyectos_generacion/Informe_avance_proyectos_generacion_Octubre_2024.pdf . Se incorporó Tamarino como ficha histórica con corte de auditoría al 30 de junio de 2024, 200 MW y conexión reportada a la subestación San Carlos 220 kV. No se asignaron coordenadas ni impactos sin soporte.

## Diseño metodológico

1. Identificar proyecto, tecnología, fase, municipio, coordenadas y fecha de la fuente.
2. Registrar potencia instalada en MW, tensión en kV y huella en ha cuando exista soporte.
3. Definir componentes de agua, aire, suelo, ruido, biodiversidad, energía, residuos y emisiones.
4. Registrar indicador, unidad, línea base, medición, fecha, método y soporte. Comparar únicamente observaciones compatibles.
5. Examinar la variación absoluta y documentar incertidumbres, cambios de método y condiciones de operación.
6. Contrastar los resultados con estudios de campo y criterios aplicables antes de atribuir afectaciones a un proyecto.

## Parámetros de ingeniería

Para un sistema trifásico equilibrado, P = √3 · V línea · I · cos φ. Si V se expresa en kV e I en A, P se obtiene en kW. Para potencia constante, E = P · t en kWh. La estimación no incorpora por sí sola pérdidas, armónicos ni variaciones de carga.

Para emisiones estimadas, multiplicar actividad por un factor de emisión compatible y documentado. Para intensidad hídrica, dividir el volumen por la producción del mismo periodo. Mantener explícitas las unidades y el alcance del inventario.

## Series XM

El módulo consulta generación neta (Gene), demanda real (DemaReal) y aportes hídricos (AporEner) a nivel Sistema. Las dos primeras series son horarias y la tercera diaria según el catálogo consultado. Se busca el último corte publicado en una ventana de ocho días hasta el día anterior en Colombia. La fecha mostrada corresponde a cada serie. El proceso programado almacena cortes disponibles en la base de datos y la vista puede consultar XM cuando no existe un corte completo.

Las series nacionales contextualizan la operación. No representan emisiones, generación ni afectaciones de una instalación individual. Para evaluar proyectos se requieren fuentes específicas, series comparables y verificación de ubicación.

## Límites y trabajo posterior

El mapa presenta puntos aportados en las fichas. Los polígonos de influencia, intersecciones espaciales, análisis de dispersión, evaluación de ciclo de vida y criterios normativos específicos requieren datos y métodos adicionales. La ausencia de registros no implica ausencia de impactos. Los datos de proyectos deben incorporarse con sus soportes antes de emitir conclusiones.
