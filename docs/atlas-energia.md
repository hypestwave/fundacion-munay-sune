# Atlas histórico de energía

La vista `/estudios/minero-energeticos` es independiente del Observatorio de Consulta Previa. Presenta siete días históricos en hora de Bogotá, con selección horaria y reproducción. La hora 19:00 representa el intervalo 19:00–20:00.

## Fuentes y actualización

- [SIMEM](https://www.simem.co/) suministra generación por planta (`055A4D`), precio nacional (`EC6945`), demanda real por comercializador (`14fabb`) y eventos de energía no atendida (`3C77AF`). Se prioriza TX2 sobre TX1 cuando ambas versiones identifican el mismo registro.
- La [API de XM](https://github.com/EquipoAnaliticaXM/API_XM) aporta el catálogo de recursos, capacidad, volumen útil, caudales, importaciones y exportaciones por enlace, factor horario de emisión del sistema y consumo de combustible térmico cuando XM publica esos registros. También sirve de respaldo para generación, precio y eventos agregados cuando SIMEM no responde.
- El servidor consulta el último corte disponible con caché de 30 minutos y conserva cada día consultado durante una hora. El respaldo local `src/data/energy-atlas-reference.json` corresponde al 27 de diciembre de 2026 y se identifica como respaldo si se utiliza. No sustituye una serie histórica completa.
- La ausencia de demanda se presenta como «Sin dato». La demanda comercial no incluye pérdidas y no tiene por qué coincidir con la generación. Los embalses y los eventos se reportan a escala diaria.
- [OpenStreetMap](https://www.openstreetmap.org/copyright) aporta la cartografía y las referencias de ubicación incluidas en `src/data/energy-locations.json`. Las ubicaciones aproximadas se identifican en la ficha. Las plantas sin posición cuentan en los totales. La cobertura cartográfica actual es parcial.

## Series publicadas en el Atlas

La vista expone generación horaria por planta y tipo, demanda, precio de bolsa, transferencias de importación y exportación por enlace, factor de emisión de CO₂ equivalente y consumo horario de combustible térmico. Agrega indicadores diarios de embalses, aportes de ríos y energía no atendida. Los datos no disponibles se conservan como valores ausentes.

La API puede publicar series o clasificaciones adicionales a medida que XM y SIMEM las habiliten. Biomasa, biogás, geotermia, energía marina, hidrógeno, almacenamiento, nuclear y combustibles se describen en el catálogo técnico, pero el Atlas no les asigna una curva medida hasta incorporar un conjunto de datos verificable.

## Flujo de carga DC

La capa admite una red JSON cargada desde Capas. El archivo permanece en memoria del navegador. Se requieren una fecha, fuente, potencia base en MVA, nodo de referencia, nodos con coordenadas y 24 valores horarios de generación y demanda en MW, y líneas con reactancia por unidad y tensión en kV. Los trazados opcionales contienen pares latitud/longitud. Sin trazado se dibuja un segmento discontinuo.

```json
{
  "date": "2026-12-27",
  "source": "Ejemplo sintético para pruebas",
  "baseMva": 100,
  "slackNodeId": "A",
  "nodes": [
    {"id":"A","position":[4,-74],"generationMw":[100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100],"demandMw":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},
    {"id":"B","position":[4.1,-74],"generationMw":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"demandMw":[100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100,100]}
  ],
  "lines": [{"id":"AB","from":"A","to":"B","reactancePu":0.1,"voltageKv":230}]
}
```

El cálculo resuelve el sistema lineal de susceptancias con un nodo de referencia y reporta el ajuste de balance. Rechaza redes desconectadas. Los resultados son estimaciones DC sin pérdidas ni validación contra flujos medidos. Por debajo de 100 MW se omite la dirección. No se incorpora automáticamente una red nacional, intercambios internacionales ni trazados faltantes.
