import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {evaluate, legacy, current} from '../scripts/eval-extractor.js';
import {GOLD, REFERENCE_DATE} from './fixtures/extractor-gold.js';
import {extract, analyzeUncertainty, buildInterview} from '../assets/cmo-ds/cmo-clinical-extractor.js';
import {adapter, withCase} from '../assets/extractor/adapter.js';
import {VARIABLES} from '../assets/modules/config.js';
import {stratify} from '../assets/modules/cmo-engine.js';

const run = (t, o = {}) => extract(t, adapter, {referenceDate: REFERENCE_DATE, ...o});

test('banco sintético: ≥30 casos, conjuntos dev/eval separados, ids únicos', () => {
  assert.ok(GOLD.length >= 30); assert.equal(new Set(GOLD.map(c => c.id)).size, GOLD.length);
  assert.ok(GOLD.filter(c => c.set === 'dev').length >= 10 && GOLD.filter(c => c.set === 'eval').length >= 15);
});
for (const set of ['dev', 'eval']) test(`evaluación (${set}): sin propuestas firmes indebidas ni errores de valor/puntuación y mejor sensibilidad que el heurístico anterior`, () => {
  const cs = GOLD.filter(c => c.set === set), a = evaluate(legacy, cs).t, b = evaluate(current, cs).t;
  assert.equal(b.unsafe, 0); assert.equal(b.wrongValue, 0); assert.equal(b.scoring, 0); assert.equal(b.priorityDiff, 0);
  assert.ok(b.tp >= a.tp && b.fp <= a.fp);
});
test('regresión: el motor original da el mismo resultado para las respuestas de referencia (instantánea)', () => {
  const snap = JSON.parse(fs.readFileSync(new URL('./fixtures/calc-snapshot.json', import.meta.url), 'utf8'));
  for (const c of GOLD) {
    const recs = Object.entries(c.gold).filter(([, g]) => g !== 'review').map(([id, value]) => ({id, value, validation: 'confirmed'}));
    const r = stratify(recs); assert.deepEqual({applicable: r.applicable, total: r.total ?? null, calculated: r.calculated ?? null}, snap[c.id], c.id);
  }
});
test('las propuestas usan solo valores de opciones de config.js', () => {
  for (const c of GOLD) for (const v of Object.values(run(c.text).variables)) for (const p of v.proposals) if (p.value != null) assert.ok(VARIABLES.find(x => x.id === v.id).options.some(o => o.value === p.value), `${c.id}/${v.id}: ${p.value}`);
});
test('HTA: solo la no controlada puntúa; «controlada» y la mención sin control no son riesgo firme; negación no puntúa', () => {
  assert.equal(run('HTA no controlada.').variables.hypertension.value, 'risk');
  assert.equal(run('HTA bien controlada.').variables.hypertension.value, 'none');
  assert.notEqual(run('HTA en tratamiento.').variables.hypertension.status, 'green');
  assert.equal(run('No presenta HTA ni dislipemia, aunque sí diabetes.').variables.hypertension.value, 'none');
});
test('evento coronario: ventana de 12 meses con fecha de referencia; sin fecha ⇒ revisión', () => {
  assert.equal(run('Infarto de miocardio hace 3 meses.').variables.firstYear.value, 'risk');
  assert.equal(run('Infarto de miocardio hace 3 años.').variables.firstYear.value, 'none');
  assert.equal(run('Antecedente de infarto de miocardio.').variables.firstYear.status, 'amber');
});
test('familiar: antecedentes de la madre no se atribuyen a la paciente', () => {
  const v = run('Mujer de 50 años. Madre con TEP e infarto.').variables;
  assert.equal(v.thromboembolism.value, null); assert.equal(v.firstYear.value, null);
});
test('variables de juicio profesional nunca son verdes ni confirmables en bloque', () => {
  const r = run('Objetivos farmacoterapéuticos no alcanzados. Mala adherencia. Polimedicado.');
  for (const id of ['therapyGoals', 'adherence', 'complexity']) { assert.notEqual(r.variables[id].status, 'green'); assert.equal(r.variables[id].batchConfirmable, false); }
});
test('estilo de vida: tabaquismo sin dato de actividad se deja para confirmar (no se asume «ambos»)', () => {
  const v = run('Fumador activo.').variables.lifestyle; assert.equal(v.status, 'amber'); assert.ok(v.proposals.every(p => p.review));
});
test('incertidumbre con el motor original: cota coherente y no fiable con demasiadas pendientes', () => {
  const confirmed = Object.fromEntries(VARIABLES.filter(v => !['lifestyle', 'adherence', 'highRiskMeds'].includes(v.id)).map(v => [v.id, v.id === 'age' ? '18-64' : v.options[0].value]));
  const u = analyzeUncertainty(withCase(), confirmed);
  assert.equal(u.reliable, true); assert.equal(u.definitive, false); assert.equal(u.max >= u.min, true);
  assert.equal(analyzeUncertainty(withCase(), {}).reliable, false);
});
test('entrevista: adherencia y estilo de vida aparecen cuando no hay evidencia; sin instrumento inventado', () => {
  const r = run('Mujer de 50 años.'); const it = buildInterview(r, adapter).items;
  assert.ok(it.some(x => x.variableId === 'adherence') && it.some(x => x.variableId === 'lifestyle'));
  assert.match(it.find(x => x.variableId === 'adherence').text, /PENDIENTE/);
});
test('privacidad: el adaptador no usa red, almacenamiento, consola, eval, reloj ni innerHTML', () => {
  const src = fs.readFileSync(new URL('../assets/extractor/adapter.js', import.meta.url), 'utf8');
  for (const re of [/\bfetch\s*\(/, /XMLHttpRequest/, /localStorage|sessionStorage|indexedDB/, /console\./, /\beval\s*\(/, /innerHTML/, /new Date\(|Date\.now/, /https?:\/\//]) assert.ok(!re.test(src), String(re));
});
