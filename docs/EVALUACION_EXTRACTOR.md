# Evaluación del extractor (CMO Cardiovascular) — diciembre de 2026

**Límites (léase primero).** 32 casos **sintéticos** redactados por el equipo de desarrollo (sin historias reales). La referencia sigue `CLINICAL_MODEL.md`, no la salida del extractor, pero comparte autoría con el extractor (riesgo de sesgo y sobreajuste). Tamaño pequeño. **No es validación clínica**: sirve como regresión y comparación relativa entre versiones.

«Dev» (12 casos) se usó para ajustar el adaptador. «Eval» (20 casos) se redactó antes de ejecutar el adaptador, pero **no es un conjunto ciego estricto**. Tras la primera ejecución se hicieron estos cambios:
- Se corrigieron dos omisiones de la referencia: D03 («bien controlada» como indicio sobre objetivos) y E01 (no hay mención de polimedicación).
- Se ajustó el adaptador: umbral de visualización del recuento de fármacos y reglas de objetivos terapéuticos.
- Se corrigió el núcleo común: «HTA no controlada» se leía como negación de HTA.

## Resultados (`npm run eval:extractor`)

| Conjunto | Versión | Sensibilidad | VPP | F1 | FN | FP | Firmes correctas/esperadas | Firmes indebidas | Valor erróneo | Errores puntuación | Prioridad sobreestimada | ms/caso |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Dev (12) | heurístico anterior | 76,7 % (23/30) | 95,8 % | 85,2 | 7 | 1 | 15/22 | 4 | 5 | 9 | 0 | 0,25 |
| Dev (12) | CMO Clinical Extractor | 100,0 % (30/30) | 100,0 % | 100,0 | 0 | 0 | 19/22 | 0 | 0 | 0 | 0 | 4,70 |
| Eval (20) | heurístico anterior | 58,5 % (31/53) | 96,9 % | 72,9 | 22 | 1 | 25/37 | 4 | 3 | 7 | 0 | 0,07 |
| Eval (20) | CMO Clinical Extractor | 100,0 % (53/53) | 100,0 % | 100,0 | 0 | 0 | 29/37 | 0 | 0 | 0 | 0 | 0,84 |
| Total (32) | heurístico anterior | 65,1 % (54/83) | 96,4 % | 77,7 | 29 | 2 | 40/59 | 8 | 8 | 16 | 0 | 0,03 |
| Total (32) | CMO Clinical Extractor | 100,0 % (83/83) | 100,0 % | 100,0 | 0 | 0 | 48/59 | 0 | 0 | 0 | 0 | 0,79 |

Definiciones:
- **Sensibilidad:** variables con información en la referencia en las que el extractor produjo algo (propuesta firme o para revisión).
- **VPP:** detecciones que tenían información en la referencia.
- **Firmes indebidas:** propuesta firme donde la referencia exige revisión o no hay dato.
- **Errores de puntuación:** propuestas firmes que cambiarían los puntos respecto a la referencia. La puntuación siempre la calcula `stratify()` original.

Lectura honesta: 100 % en un conjunto pequeño y redactado por el mismo equipo indica que no se han roto casos conocidos, no que el rendimiento real sea ese. Las propuestas firmes correctas son 48/59 porque las otras 11 quedan en ámbar (derivadas o de juicio profesional) y requieren confirmación.

## Qué cambia respecto al heurístico anterior (`heuristic-extraction.js`, conservado)

- **Falsos positivos clínicamente relevantes eliminados:** HTA controlada o negada (antes siempre «riesgo»), infarto antiguo o familiar (antes «primer año tras evento»), fármaco de la lista en alergia o suspendido (antes «alto riesgo») y «hace 3 años» leído como edad.
- **HTA:** solo se propone como riesgo si consta no controlada, porque el modelo puntúa únicamente la no controlada. Sin dato de control pasa a revisión.
- **Evento coronario:** ventana de 12 meses con la fecha de referencia aportada por quien llama (nunca el reloj). Sin fecha, revisión.
- **FEVI:** <40 % riesgo y ≥50 % conservada. De 40 a 49 % pasa a revisión (umbral del modelo `[PENDIENTE]`).
- **Estilo de vida:** combinación de tabaco (activo o exfumador <5 años) y sedentarismo como propuesta derivada. Con un solo componente documentado no se asume «ambos».
- **Sin valor propuesto:** variables sin definición operativa en el repositorio (`[PENDIENTE: definición del modelo]`). Se muestra la evidencia y pasan a entrevista. Son: sexo en situaciones específicas, patología de «mayor complejidad», comorbilidad cardiovascular de especial riesgo, gravedad, objetivo de LDL, umbral de polimedicación, lista exhaustiva de alto riesgo e instrumento de adherencia.

## Regresión de la clasificación

`assets/modules/cmo-engine.js` y `config.js` no se han modificado. `tests/fixtures/calc-snapshot.json` fija el total y la prioridad del motor para las 32 referencias (instantánea tomada con el motor sin modificar). `tests/extractor.test.js` la verifica.

## Observación de privacidad (no modificada)

`assets/modules/clinical-extraction-service.js` admite un `extractionEndpointUrl` opcional que enviaría el texto a un servidor si se configura. Está vacío por defecto y **no se ha tocado**. El adaptador nuevo funciona íntegramente en local. `[PENDIENTE: decisión del responsable sobre retirar esa vía]`.

## Pendiente

- Integración en la interfaz: `assets/app.js` sigue usando el heurístico anterior.
- Panel completo de confirmación, entrevista e incertidumbre.
- Validación clínica con textos reales desidentificados.
- Revisión farmacéutica de las listas de fármacos.

## Interfaz: panel «Extracción asistida de información clínica»
Integrado con el componente común del DS (`src/cmo-ds/cmo-extractor-panel.js` + `.css`, clases `.cmo-xp*`, sin `!important`) sobre el adaptador de esta herramienta. Se muestra en la etapa «Historia clínica»; confirmar o corregir escribe el registro como «confirmed»/«modified» del flujo existente (el motor stratify y las opciones no cambian). El endpoint remoto opcional (`extractionEndpointUrl`) no se usa en este flujo y queda sin tocar.
- Confirmar / corregir / rechazar / deshacer / limpiar; icono + texto de estado (✔ ⚠ ✖ ○, sin porcentajes); evidencia con la expresión localizada; «Pregunta sugerida» por variable no firme; entrevista farmacéutica sugerida (reglas locales); análisis de incertidumbre con el algoritmo ORIGINAL (si no es fiable, lo dice).
- Nunca sobrescribe un dato manual sin confirmación explícita; la confirmación en bloque solo incorpora propuestas explícitas ya revisadas; manuales y derivadas nunca son confirmables en bloque.
- El texto pegado se borra al analizar y no se guarda; el contenido dinámico se escapa. **[PENDIENTE]** evaluación de usabilidad con farmacéuticos.

## Servicio remoto de extracción (auditoría de diciembre de 2026)
- Hallazgo (objetivo): `assets/modules/clinical-extraction-service.js` ya no es importado por ninguna pieza de la aplicación desde la integración del panel común; el `extractionEndpointUrl` está vacío por defecto. La ruta remota es, por tanto, **código heredado inalcanzable** desde la interfaz actual.
- Prueba de regresión añadida (`tests/privacidad-red.test.js`): ninguna pieza importa el servicio, el código propio no usa fetch/XHR/sendBeacon/WebSocket/EventSource y el endpoint está vacío en `index.html`.
- No se ha modificado ni eliminado el módulo ni la documentación de privacidad/política de IA del repositorio: retirarlo o rehabilitarlo es una decisión de política. `[PENDIENTE: decisión del responsable]`
