# CMO Cardiovascular

Herramienta estática de apoyo a la decisión para el farmacéutico hospitalario: identificación profesional → elección de itinerario manual o asistido → validación → estratificación → necesidades → intervenciones → informe.

> No sustituye el juicio profesional. La transcripción clínica debe cotejarse con el documento autorizado antes del uso asistencial; consulte `CLINICAL_MODEL.md`.

## Uso local

```bash
python3 -m http.server 8000
# abrir http://localhost:8000
npm test
```

No requiere instalación ni build. GitHub Pages puede publicar la rama principal desde `/ (root)`. Todos los enlaces son relativos.

## Flujo y garantías

1. Identificación inicial del hospital/centro y del farmacéutico responsable.
2. Elección entre estratificación manual o análisis asistido de texto pseudonimizado.
3. Revisión de evidencia/confianza; confirmación, modificación o descarte.
4. Completar pendientes y calcular solo con validaciones humanas.
5. Necesidades trazables, objetivos compartidos e intervenciones según factibilidad.
6. Informe Markdown, portapapeles, descarga, impresión/PDF y trazabilidad.

El estado solo vive en memoria. No se usan dependencias externas, trackers ni persistencia. “Nueva estratificación” solicita confirmación y borra todo.

## Extracción

La extracción de datos clínicos es **exclusivamente local** (sin endpoint remoto, sin APIs de IA). Se retiró en diciembre de 2026 la ruta remota opcional; el módulo remoto `clinical-extraction-service.js` se eliminó; la extracción es exclusivamente local (`extractor/` + panel común). `[PENDIENTE: revisión del autor de este texto]`

## Limitaciones

- La heurística local no comprende plenamente negaciones, temporalidad ni contexto.
- El acceso «Analizar el texto clínico» no implica IA generativa: sin un endpoint seguro configurado se ejecuta exclusivamente la heurística local (aviso visible junto al botón).
- No existe validación clínica/regulatoria ni integración HCE.
- Las alertas exhaustivas de anexos quedan pendientes de cotejo con el documento fuente redistribuible.
- La exactitud de la matriz y actuaciones requiere firma del responsable clínico antes de despliegue asistencial.
