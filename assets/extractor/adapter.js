// Adaptador CMO Cardiovascular para el CMO Clinical Extractor (núcleo común, DS 0.4.0).
// Los valores propuestos son EXACTAMENTE los de las opciones de config.js; no se asigna ninguna puntuación aquí:
// el único motor es stratify() de cmo-engine.js (sin cambios). Donde el modelo no define un umbral en el repositorio
// (polimedicación, objetivo LDL, «mayor complejidad», «gravedad», «situación específica de sexo») NO se propone valor:
// se muestra la evidencia para revisión y la variable pasa a entrevista [PENDIENTE: criterio del modelo].
import {VARIABLES} from '../modules/config.js';
import {stratify} from '../modules/cmo-engine.js';
import {evidenceOf, contextOf as coreContextOf, evalWindow} from '../cmo-ds/cmo-extractor-core.js';

export const ADAPTER_VERSION = '1.0.0';
const NUM_WORDS = {un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10};
const toNumber = s => { if (s == null) return null; const k = String(s).trim(); if (k in NUM_WORDS) return NUM_WORDS[k]; const n = Number(k.replace(',', '.')); return Number.isFinite(n) ? n : null; };
const sentenceText = (doc, i) => { const s = doc.sentenceAt(i); return doc.t.slice(s.start, s.end); };
const fn = (f) => (m, doc, opts) => f(m, doc, opts, sentenceText(doc, m.index));

const rev = (reason, value = null) => ({review: true, value, reason});
const ok = (value, reason) => ({value, reason});

const RULES = {
  age: [{id: 'age.1', ignoreNegation: true, description: 'Edad explícita',
    re: /(?:\bedad\s*(?:de|:|=)?\s*(\d{1,3})\b|\b(?:varon|mujer|hombre|paciente|senor|senora)\s*,?\s*(?:de\s+)?(\d{1,3})\s*(?:anos|a)\b|\b(\d{1,3})\s*anos\s+de\s+edad\b|\b(\d{1,3})\s*(?:anos|a)\s*,?\s*(?:varon|mujer|hombre)\b)/,
    value: (m) => { const n = toNumber(m.slice(1).find(Boolean)); if (n === null || n > 120) return rev('Edad fuera de rango plausible'); return ok(n < 18 ? '<18' : n < 65 ? '18-64' : n < 75 ? '65-74' : '75+', `Edad ${n} años`); }}],
  pregnancy: [
    {id: 'pregnancy.1', ignoreNegation: true, description: 'Prueba de embarazo negativa', re: /\b(?:test|prueba) de embarazo negativ[oa]\b/, value: 'none'},
    {id: 'pregnancy.2', ignoreNegation: true, description: 'Mención obstétrica no actual', re: /\b(?:embarazos? previos?|gestaciones previas|deseo gestacional|planifica(?:ndo)? embarazo|diabetes gestacional previa)\b/, reviewOnly: true},
    {id: 'pregnancy.3', description: 'Embarazo o puerperio documentado', re: /\b(?:embarazada|gestante|embarazo|gestacion|semanas de gestacion|puerperio|puerpera|posparto|postparto)\b/, value: 'risk'}],
  nutrition: [
    {id: 'nutrition.1', description: 'Obesidad o desnutrición explícitas', whenNegated: 'review', re: /\b(?:obesidad|obes[oa]|desnutricion|malnutricion|caquexia)\b/, value: 'risk'},
    {id: 'nutrition.2', description: 'Sobrepeso explícito', whenNegated: 'review', re: /\bsobrepeso\b/, value: 'overweight'},
    {id: 'nutrition.3', description: 'Normopeso explícito', whenNegated: 'review', re: /\b(?:normopeso|peso normal)\b/, value: 'normal'},
    {id: 'nutrition.4', ignoreNegation: true, ignoreFamily: true, description: 'IMC → categoría (criterio OMS; derivado)', re: /\b(?:imc|indice de masa corporal|bmi)\s*(?:actual\s*)?(?:de|:|=)?\s*(\d{1,2}(?:[.,]\d{1,2})?)\b/,
      value: (m) => { const n = toNumber(m[1]); if (n < 10 || n > 80) return rev('IMC fuera de rango plausible'); const c = n < 18.5 ? 'risk' : n < 25 ? 'normal' : n < 30 ? 'overweight' : 'risk'; return rev(`IMC ${String(n).replace('.', ',')}: categoría derivada por criterio OMS (<18,5 o ≥30 = riesgo). [PENDIENTE: confirmar el criterio del modelo]`, c); }}],
  basePathology: [{id: 'basePathology.1', ignoreNegation: true, re: /\b(?:insuficiencia cardiaca|cardiopatia isquemica|fibrilacion auricular|valvulopatia|miocardiopatia|hipertension pulmonar|infarto|sindrome coronario|arteriopatia periferica|aneurisma)\b/, reviewOnly: true,
    description: 'Diagnóstico cardiovascular mencionado: la «mayor complejidad» la define el modelo, no el texto [PENDIENTE: definición operativa]'}],
  nonCvComorbidity: [{id: 'nonCvComorbidity.1', ignoreNegation: true, re: /\b(?:diabetes|\bdm ?[12]\b|enfermedad renal cronica|\berc\b|\bepoc\b|neoplasia|cancer|hepatopatia|cirrosis|demencia)\b/, reviewOnly: true,
    description: 'Comorbilidad no cardiovascular mencionada: «relevante» es un juicio profesional'}],
  lipids: [
    {id: 'lipids.1', ignoreNegation: true, description: 'Objetivo LDL explícito', re: /\bobjetivo (?:de )?ldl (?:no )?(?:alcanzado|conseguido|cumplido|logrado)\b/,
      value: fn((m) => ok(/\bldl no\b|ldl no /.test(m[0]) ? 'risk' : 'none', m[0]))},
    {id: 'lipids.2', ignoreNegation: true, ignoreFamily: false, re: /\b(?:ldl|c-?ldl|colesterol ldl)\b[^.;\d\n]{0,20}(\d{2,3})(?:\s*mg\/dl)?/, description: 'LDL',
      value: (m) => rev(`LDL ${m[1]} mg/dL: el objetivo depende del riesgo del paciente [PENDIENTE: objetivo del modelo]`)}],
  lvef: [
    {id: 'lvef.1', ignoreNegation: true, description: 'FEVI numérica', re: /\b(?:fevi|fraccion de eyeccion(?: del ventriculo izquierdo)?|fe)\b[^.;\d\n]{0,15}?(\d{1,2})\s*%/,
      value: (m) => { const n = toNumber(m[1]); return n < 40 ? ok('risk', `FEVI ${n} % (<40 %)`) : n >= 50 ? ok('none', `FEVI ${n} % (≥50 %)`) : rev(`FEVI ${n} %: franja 40–49 % (rango intermedio): el umbral de «reducida» del modelo no está documentado [PENDIENTE]`); }},
    {id: 'lvef.2', description: 'FEVI cualitativa reducida', re: /\b(?:fevi|fe)\s+(?:severamente\s+)?(?:reducida|deprimida|disminuida)\b|\bdisfuncion sistolica (?:severa|moderada|grave)\b/, whenNegated: 'none', value: 'risk'},
    {id: 'lvef.3', description: 'FEVI cualitativa conservada', re: /\b(?:fevi|fe)\s+(?:conservada|preservada|normal)\b/, whenNegated: 'review', value: 'none'}],
  thromboembolism: [{id: 'thromboembolism.1', description: 'Tromboembolismo (antecedente o evento)', re: /\b(?:tromboembolismo|tromboembolica|embolia pulmonar|\btep\b|\btvp\b|\betv\b|trombosis venosa(?: profunda)?)\b/,
    value: 'risk', whenNegated: 'none', whenHistorical: 'risk', whenResolved: 'risk'}],
  hypertension: [{id: 'hypertension.1', re: /\b(?:hta|hipertension arterial|hipertension|hipertenso|hipertensa)\b(?!\s+pulmonar)/, description: 'HTA según control', whenNegated: 'none',
    value: fn((m, doc, o, s) => /(no controlad|mal controlad|descontrolad|refractari|resistente|mal control|control (?:inadecuado|insuficiente|deficiente)|cifras elevadas)/.test(s) ? ok('risk', 'HTA no controlada') : /(bien controlad|controlad[ao]|buen control|control adecuado|cifras (?:normales|controladas))/.test(s) ? ok('none', 'HTA controlada') : rev('HTA sin información de control: el modelo solo puntúa la HTA no controlada'))}],
  firstYear: [{id: 'firstYear.1', ignoreTemporal: true, description: 'Evento coronario (ventana de 12 meses)', whenNegated: 'none',
    re: /\b(?:infarto(?: agudo)?(?: de miocardio)?|\biam\b|sindrome coronario agudo|\bsca(?:cest|sest)?\b|angioplastia|\bicp\b|stent|bypass|revascularizacion|evento coronario)\b/, value: 'risk', window: {months: 12, whenOut: 'none'}}],
  regimenChanges: [
    {id: 'regimenChanges.1', ignoreNegation: true, ignoreTemporal: true, description: 'Sin cambios desde la última visita', re: /\bsin cambios (?:en |de )?(?:el |del )?(?:tratamiento|medicacion|regimen)[^.;]{0,40}(?:ultima (?:visita|consulta|revision)|desde la ultima)\b/, value: 'none'},
    {id: 'regimenChanges.2', ignoreNegation: true, ignoreTemporal: true, description: 'Sin cambios: periodo no especificado', re: /\b(?:sin cambios (?:en |de )?(?:el |del )?(?:tratamiento|medicacion)|tratamiento estable)\b/, reviewOnly: true},
    {id: 'regimenChanges.3', ignoreNegation: true, ignoreTemporal: true, description: 'Cambio de medicación',
      re: /\b(?:se (?:inicia|anade|suspende|suspendio|retira|cambia|modifica|ajusta|aumenta|reduce|sustituye|introduce)|cambio de (?:tratamiento|dosis|pauta|anticoagulante|antihipertensivo)|ajuste de (?:dosis|tratamiento)|nueva prescripcion)\b/,
      value: fn((m, doc, o, s) => /(hace (?:\d+|un|dos|tres|cuatro|cinco|diez) anos|en (?:19|20)\d\d|anos previos|previamente)/.test(s) ? rev('Cambio fuera de la última visita o sin fecha clara', 'risk') : /(desde la ultima|esta consulta|hoy|en la visita|en la consulta|tras la visita)/.test(s) ? ok('risk', 'Cambio desde la última visita') : rev('Cambio de medicación sin referencia a la última visita: verificar', 'risk'))}],
  complexity: [{id: 'complexity.1', description: 'Término de polimedicación', whenNegated: 'review', re: /\b(?:polimedicad[oa]|polimedicacion|polifarmacia)\b/,
    value: rev('Polimedicación mencionada: el modelo no fija umbral en este repositorio [PENDIENTE: criterio]', 'risk')}],
  therapyGoals: [
    {id: 'therapyGoals.1', ignoreNegation: true, description: 'Objetivos no alcanzados', re: /\b(?:objetivos? (?:farmacoterapeuticos? |terapeuticos? )?no (?:alcanzados?|conseguidos?|cumplidos?)|no (?:alcanza|ha alcanzado|consigue) (?:los )?objetivos)\b/, value: 'risk'},
    {id: 'therapyGoals.2', description: 'Objetivos alcanzados', whenNegated: 'review', re: /\bobjetivos? (?:farmacoterapeuticos? |terapeuticos? )?(?:alcanzados?|cumplidos?|conseguidos?)\b/, value: 'none'},
    {id: 'therapyGoals.3', ignoreNegation: true, description: 'Control insuficiente de un problema concreto: no equivale a objetivos globales no alcanzados', re: /\b(?:mal control|fracaso terapeutico|bien controlad[ao]|buen control)\b/, reviewOnly: true}],
  adherence: [
    {id: 'adherence.1', description: 'Expresión clínica de adherencia inadecuada', whenNegated: 'none', re: /\b(?:(?:mala|baja|escasa|irregular|deficiente|pobre) adherencia|no adherente|falta de adherencia|incumplimiento(?: terapeutico)?|no cumplidor|olvidos (?:frecuentes|habituales)|abandono (?:del|de su) tratamiento|abandono)\b/, value: 'risk'},
    {id: 'adherence.2', description: 'Adherencia adecuada documentada', whenNegated: 'review', re: /\b(?:(?:buena|correcta|adecuada|optima) adherencia|adherente al tratamiento|\badherente\b|buen cumplimiento|cumplidor[a]?)\b/, value: 'none'}],
  lifestyle: []
};

const MANUAL = new Set(['sexRisk', 'basePathology', 'cvComorbidity', 'nonCvComorbidity', 'lipids', 'severity', 'complexity', 'therapyGoals', 'adherence']);
const DERIVABLE = new Set(['nutrition', 'acuteCare', 'lifestyle', 'highRiskMeds']);
const IV = {
  age: ['other', 'Confirme la edad actual.', 'Define la banda de edad (<18: modelo no aplicable).'],
  pregnancy: ['clinical', '¿Está embarazada actualmente?', 'Embarazo confirmado fuerza prioridad 1.'],
  nutrition: ['other', 'Confirme peso y talla recientes.', 'Sobrepeso/obesidad/desnutrición.'],
  sexRisk: ['clinical', 'Valore si existe una situación cardiovascular específica según el modelo.', 'Definición no disponible en el repositorio [PENDIENTE].'],
  basePathology: ['clinical', 'Valore si la patología de base es de «mayor complejidad» según el modelo.', 'Juicio profesional [PENDIENTE: definición operativa].'],
  cvComorbidity: ['clinical', 'Valore comorbilidad cardiovascular/combinación de especial riesgo.', 'Juicio profesional [PENDIENTE: definición operativa].'],
  nonCvComorbidity: ['clinical', '¿Qué otras enfermedades crónicas relevantes tiene?', '«Relevante» es juicio profesional.'],
  lipids: ['clinical', 'Compruebe el último LDL frente al objetivo individual.', 'Objetivo según riesgo [PENDIENTE: objetivo del modelo].'],
  severity: ['clinical', 'Valore la gravedad de la afectación según el modelo.', 'Juicio profesional [PENDIENTE: definición operativa].'],
  lvef: ['clinical', 'Confirme la última FEVI y su fecha.', 'Umbral de «reducida» del modelo [PENDIENTE].'],
  thromboembolism: ['clinical', '¿Ha tenido trombosis o embolia (antecedente o evento actual)?', 'Antecedente o evento puntúa.'],
  hypertension: ['clinical', 'Confirme el control tensional reciente (consulta/automedida).', 'Solo puntúa la HTA no controlada.'],
  acuteCare: ['clinical', '¿Ha tenido ingresos o urgencias relacionados en los últimos 12 meses?', 'Ventana de 12 meses.'],
  firstYear: ['clinical', '¿Ha tenido un evento coronario en el último año?', 'Ventana de 12 meses.'],
  regimenChanges: ['clinical', '¿Se ha cambiado algún tratamiento desde la última visita?', 'Referencia: última visita.'],
  complexity: ['clinical', 'Revise la complejidad de la pauta y el número de principios activos.', 'Umbral de polimedicación [PENDIENTE: criterio del modelo].'],
  highRiskMeds: ['clinical', 'Revise la medicación completa en busca de medicamentos de alto riesgo.', 'Lista exhaustiva del modelo no incorporada [PENDIENTE].'],
  therapyGoals: ['preferencesBarriers', 'Valore los objetivos farmacoterapéuticos acordados.', 'Juicio profesional.'],
  adherence: ['adherence', 'Valore adherencia/persistencia con el método de su servicio [PENDIENTE: el modelo no especifica instrumento en este repositorio].', 'Requiere entrevista si no hay evidencia (CLINICAL_MODEL.md).'],
  lifestyle: ['other', '¿Fuma o ha fumado en los últimos 5 años? ¿Realiza actividad física regular?', 'Requiere entrevista si no hay evidencia (CLINICAL_MODEL.md).']
};

export const variables = VARIABLES.map(v => ({
  id: v.id, label: v.label, dimension: v.block,
  resolution: MANUAL.has(v.id) ? 'manual' : DERIVABLE.has(v.id) ? 'derivable' : 'extractable',
  pickOne: undefined,
  interview: {category: IV[v.id][0], question: IV[v.id][1], why: IV[v.id][2]},
  windowMonths: v.id === 'firstYear' || v.id === 'acuteCare' ? 12 : undefined,
  rules: RULES[v.id] || []
}));

// ---- Ingresos / urgencias relacionados (12 meses) ----------------------------------------------------------------------
const IN_P = /(ultimo ano|ultimos (?:12|doce) meses|este ano|ultimos (?:6|seis|\d) meses|ultimo semestre)/;
const OUT_P = /(hace (?:\d+|un|dos|tres|cuatro|cinco) anos|en (?:19|20)\d\d|anos previos|anos anteriores|en el pasado)/;
const CV_CAUSE = /(cardiac|cardio|coronari|angina|infarto|\biam\b|arritmia|fibrilacion|descompensacion|ictus|hipertensiv|sincope|embolia|tromboembol|taquicardia|bradicardia|edema agudo)/;
const OTHER_CAUSE = /(fractura|traumat|cirugia|quirurgic|neumonia|urolog|abdominal|respiratori)/;

function acuteCareProposals(doc, api, referenceDate) {
  const t = doc.t, out = [];
  const zero = [...t.matchAll(/\b(?:sin|no ha (?:presentado|requerido|tenido|precisado)|ningun|ninguna|no precisa|no requiere)\s+(?:ingresos?|hospitalizacion(?:es)?|visitas? a urgencias|urgencias)(?: ni (?:visitas? a )?(?:urgencias|ingresos?|hospitalizacion(?:es)?))?/g)];
  const pos = [...t.matchAll(/\b(?:(\d+|un|uno|una|dos|tres|cuatro|cinco)\s+)?(?:ingresos?|ingres(?:o|ado|ada)|hospitalizacion(?:es)?|visitas? a urgencias|urgencias)\b/g)].filter(m => !zero.some(z => m.index >= z.index && m.index < z.index + z[0].length));
  const ev = (m) => evidenceOf(doc, m.index, m.index + m[0].length, null);
  const mk = (m, value, review, reason) => api.derived('acuteCare', {rule: 'acuteCare.recuento', value, review, reason, derived: false, evidence: ev(m)});
  for (const z of zero) { const s = sentenceText(doc, z.index); if (IN_P.test(s) || !OUT_P.test(s)) out.push(mk(z, 'none', !IN_P.test(s), IN_P.test(s) ? 'Sin ingresos ni urgencias en el último año.' : 'Sin ingresos/urgencias: periodo no especificado, verificar que abarca 12 meses.')); }
  for (const m of pos) {
    const c = coreContextOf(doc, m.index, m.index + m[0].length, {referenceDate});
    if (c.family || c.negated || c.noInfo) continue;
    const s = sentenceText(doc, m.index);
    let period = IN_P.test(s) ? 'in' : OUT_P.test(s) ? 'out' : 'unknown';
    if (period === 'unknown' && c.date) { const w = evalWindow(c.date, 12, referenceDate); if (w === 'in' || w === 'out') period = w; }
    if (period === 'out') continue;
    const cause = CV_CAUSE.test(s) ? 'cv' : OTHER_CAUSE.test(s) ? 'other' : 'unknown';
    if (cause === 'other') continue;
    if (period === 'in' && cause === 'cv' && !c.uncertain) out.push(mk(m, 'risk', false, '≥1 ingreso/urgencia relacionado en los últimos 12 meses.'));
    else out.push(mk(m, 'risk', true, `Ingreso/urgencia: ${period === 'unknown' ? 'periodo no especificado' : 'causa no especificada'}; verificar que es relacionado y de los últimos 12 meses.`));
  }
  return out;
}

// ---- Estilo de vida: tabaquismo (activo o exfumador <5 años) + sedentarismo -------------------------------------------
function lifestyleProposals(doc, api, referenceDate) {
  const t = doc.t, out = [];
  const find = (re) => [...t.matchAll(new RegExp(re.source, 'g'))].map(m => ({m, c: coreContextOf(doc, m.index, m.index + m[0].length, {referenceDate})}));
  const smokeActive = find(/\b(?:fumador(?:a)? activ[oa]|tabaquismo activo|(?<!ex)(?<!ex-)(?<!ex )fumador(?:a)?|fuma\b|fumando|cigarrillos?)/).filter(x => !x.c.family && !x.c.negated && !x.c.uncertain);
  const smokeNo = find(/\b(?:no fuma|no fumador(?:a)?|nunca (?:ha )?fumad[oa]|niega (?:habito )?tabaquic\w*|niega tabaquismo)\b/).filter(x => !x.c.family);
  const exSmoker = find(/\b(?:ex-?\s?fumador(?:a)?|extabaquismo|dejo de fumar)\b[^.;]{0,60}/).filter(x => !x.c.family);
  const sedentary = find(/\b(?:sedentari[oa]|sedentarismo|no realiza (?:actividad|ejercicio)(?: fisic[oa])?|vida sedentaria)\b/).filter(x => !x.c.family && !x.c.negated);
  const active = find(/\b(?:realiza|hace|practica|camina)\b[^.;]{0,40}\b(?:actividad fisica|ejercicio|andar|caminar|minutos|deporte)\b/).filter(x => !x.c.family && !x.c.negated);
  const exRisk = exSmoker.filter(x => { const m = /(?:hace|desde hace)\s+(\d+|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+(anos?|meses)/.exec(sentenceText(doc, x.m.index)); if (!m) return null; const n = toNumber(m[1]); return m[2].startsWith('mes') || n < 5; });
  const exUnknown = exSmoker.filter(x => !/(?:hace|desde hace)\s+\S+\s+(anos?|meses)/.test(sentenceText(doc, x.m.index)));
  const ev = x => evidenceOf(doc, x.m.index, x.m.index + x.m[0].length, null);
  const smokeRisk = smokeActive.length || exRisk.length; const noSmokeRisk = (smokeNo.length || (exSmoker.length && !exRisk.length && !exUnknown.length)) && !smokeRisk;
  const first = smokeActive[0] || exRisk[0] || smokeNo[0] || exSmoker[0] || sedentary[0] || active[0];
  if (!first) return out;
  const sup = [...smokeActive, ...exRisk, ...smokeNo, ...exSmoker, ...sedentary, ...active].map(x => ({text: ev(x).text, rule: 'lifestyle'}));
  const add = (value, review, reason) => out.push(api.derived('lifestyle', {rule: 'lifestyle.combinacion', value, review, reason, evidence: ev(first), supporting: sup}));
  if (smokeRisk && sedentary.length) add('both', false, 'Tabaquismo activo/exfumador <5 años y sedentarismo documentados.');
  else if (smokeRisk && active.length) add('one', false, 'Tabaquismo activo/exfumador <5 años; actividad física documentada.');
  else if (smokeRisk) add('one', true, 'Tabaquismo documentado; actividad física no documentada (podría ser «ambos»): confirmar por entrevista.');
  else if (sedentary.length && noSmokeRisk) add('one', false, 'Sedentarismo documentado; no fuma.');
  else if (sedentary.length) add('one', true, 'Sedentarismo documentado; tabaquismo no documentado (podría ser «ambos»): confirmar.');
  else if (noSmokeRisk && active.length) add('healthy', false, 'No fuma y realiza actividad física.');
  else if (exUnknown.length && !smokeRisk) add(null, true, 'Exfumador sin fecha de abandono: el modelo puntúa <5 años; confirmar.');
  else add(null, true, 'Información parcial (solo tabaquismo negado o solo actividad): confirmar el otro componente por entrevista.');
  return out;
}

const HIGH_RISK_EXPLICIT = new Set(['acenocumarol', 'warfarina', 'digoxina', 'insulina']);
const HIGH_RISK_CLASSES = /(ACOD|heparina|antiarritmico|antiagregante|antivitamina)/i;

export const adapter = {
  id: 'cmo-riesgo-cardiovascular', name: 'CMO Cardiovascular', version: ADAPTER_VERSION,
  vocabulary: ['hipertension', 'insuficiencia', 'tromboembolismo', 'sedentarismo', 'fumador', 'exfumador', 'tabaquismo', 'diabetes', 'infarto', 'polimedicado', 'adherencia', 'angioplastia', 'revascularizacion', 'fibrilacion', 'embarazada', 'urgencias', 'ingresos'],
  variables,
  derive({doc, opts}, api) { return [...acuteCareProposals(doc, api, opts.referenceDate), ...lifestyleProposals(doc, api, opts.referenceDate)]; },
  fromMeds(meds, api) {
    const out = [], active = meds.entries.filter(e => e.status === 'active');
    const ev = e => evidenceOf(api.doc, e.start, e.end, null);
    for (const e of active) {
      const ids = e.principles || [];
      if (ids.some(id => HIGH_RISK_EXPLICIT.has(id)) || /insulina/i.test(e.class || '')) out.push(api.derived('highRiskMeds', {rule: 'highRiskMeds.lista-herramienta', value: 'risk', evidence: ev(e), reason: `${e.product}: figura en la lista de alto riesgo de esta herramienta (acenocumarol, warfarina, digoxina, insulina).`}));
      else if (HIGH_RISK_CLASSES.test(e.class || '')) out.push(api.derived('highRiskMeds', {rule: 'highRiskMeds.clase', value: null, review: true, evidence: ev(e), reason: `${e.product} (${e.class}): posible medicamento de alto riesgo; la lista exhaustiva del modelo no está incorporada [PENDIENTE].`}));
    }
    if (meds.counts?.activePrinciples >= 5 && active.length) out.push(api.derived('complexity', {rule: 'complexity.recuento', value: null, review: true, evidence: ev(active[0]), reason: `${meds.counts.activePrinciples} principio(s) activo(s) con estado activo en el texto; el modelo no fija umbral de polimedicación en este repositorio; se muestra el recuento solo como ayuda (≥5) [PENDIENTE].`}));
    return out;
  },
  uncertainty: null
};

/** Incertidumbre con el motor ORIGINAL (stratify). 20 variables: con muchas pendientes devuelve reliable:false. */
export function withCase() {
  const domain = Object.fromEntries(VARIABLES.map(v => [v.id, v.options.map(o => o.value)]));
  return {...adapter, uncertainty: {domain, levelOrder: ['3', '2', '1'],
    constraints: values => values.age !== '<18',
    evaluate: values => { const r = stratify(Object.entries(values).map(([id, value]) => ({id, value, validation: 'confirmed'}))); return {score: r.total, level: r.calculated}; }}};
}
