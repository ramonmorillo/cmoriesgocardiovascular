# Arquitectura

Aplicación ES Modules sin compilación, desplegable desde la raíz en GitHub Pages.

- `config.js`: única matriz clínica y metadatos.
- `cmo-engine.js`: función pura de suma, bloques, excepciones y override.
- ~~`clinical-extraction-service.js`~~: retirado (diciembre de 2026); no hay ruta remota.
- `heuristic-extraction.js`: patrones conservadores con evidencia.
- `needs-mapper.js`: trazabilidad variable→necesidad.
- `interventions-catalog.js`: catálogo acumulativo y recursos.
- `data-layer.js`: memoria de pestaña; sin `localStorage`.
- `assessment.js`: adaptador al flujo común (pendientes, alcance máximo, necesidades potenciales, informe `cmo-report/1`, exportación/importación `cmo-rcv-case/1`). Sin reglas clínicas.
- `assets/cmo-ds/`: copia fijada del CMO Design System y del núcleo común (`cmo-report.js`, `cmo-pdf.js`, `cmo-flow.js`).
- `app.js`: controlador de siete etapas y eventos UI.

No existe endpoint remoto de extracción (retirado en diciembre de 2026): el texto clínico no sale del navegador. `[PENDIENTE: revisión del autor]`
