// Banco sintético de 32 casos (TOTALMENTE FICTICIOS; ningún dato procede de historias reales) con referencia manual.
// 'dev' (12) se usó para ajustar el adaptador; 'eval' (20) se redactó antes de ejecutar el adaptador sobre ellos.
// Codificación: valor de opción de config.js (p. ej. 'risk', 'none', '65-74'), 'review' (debe quedar para revisión: dudoso,
// derivado, de juicio profesional o solo familiar), ausente = sin información en el texto. La referencia se fijó por criterio
// clínico y por las definiciones de CLINICAL_MODEL.md, no por la salida del extractor. No es validación clínica externa.
const c = (set, id, title, text, gold) => ({id, set, title, text, gold});
export const REFERENCE_DATE = '2026-12-21'; // fecha fija de la evaluación (nunca el reloj)
export const GOLD = [
  c('dev', 'D01', 'Negación con enumeración y adversativa', 'Varón de 58 años. No presenta HTA ni dislipemia, aunque sí diabetes mellitus.', {age: '18-64', hypertension: 'none', nonCvComorbidity: 'review'}),
  c('dev', 'D02', 'Solo antecedentes familiares', 'Mujer de 80 años. Antecedentes familiares: madre con infarto y padre con HTA.', {age: '75+', firstYear: 'review', hypertension: 'review', basePathology: 'review'}),
  c('dev', 'D03', 'HTA controlada', 'Varón de 66 años. HTA bien controlada con enalapril.', {age: '65-74', hypertension: 'none', therapyGoals: 'review'}),
  c('dev', 'D04', 'Infarto antiguo (fuera de la ventana)', 'Varón de 70 años. Infarto agudo de miocardio en 2018.', {age: '65-74', firstYear: 'none', basePathology: 'review'}),
  c('dev', 'D05', 'Evento coronario reciente', 'Mujer de 61 años. Síndrome coronario agudo hace 5 meses con angioplastia y stent.', {age: '18-64', firstYear: 'risk', basePathology: 'review'}),
  c('dev', 'D06', 'Tromboembolismo negado', 'Varón de 75 años. Descartado TEP. Sin antecedentes de trombosis venosa profunda.', {age: '75+', thromboembolism: 'none'}),
  c('dev', 'D07', 'Antecedente de TVP y anticoagulante suspendido', 'Mujer de 63 años. TVP hace 8 años en tratamiento previo con acenocumarol, suspendido.', {age: '18-64', thromboembolism: 'risk'}),
  c('dev', 'D08', 'FEVI reducida', 'Varón de 59 años. FEVI 35 %.', {age: '18-64', lvef: 'risk'}),
  c('dev', 'D09', 'FEVI en rango intermedio', 'Varón de 62 años. FEVI 45 %.', {age: '18-64', lvef: 'review'}),
  c('dev', 'D10', 'FEVI conservada', 'Mujer de 64 años. FEVI 60 %.', {age: '18-64', lvef: 'none'}),
  c('dev', 'D11', 'Tabaquismo y sedentarismo', 'Mujer de 68 años, fumadora activa y sedentaria.', {age: '65-74', lifestyle: 'both'}),
  c('dev', 'D12', 'Exfumador de larga data y activa', 'Varón de 55 años. Exfumador desde hace 10 años. Camina 40 minutos al día.', {age: '18-64', lifestyle: 'healthy'}),

  c('eval', 'E01', 'Informe completo', 'Varón de 78 años. IMC 31,2. HTA no controlada con cifras elevadas. Cardiopatía isquemica. FEVI 38 %. DM2 y ERC. Toma acenocumarol, bisoprolol, atorvastatina. Se suspende furosemida desde la última visita. Ingresó por insuficiencia cardiaca descompensada en el último año. Fumador activo. Mala adherencia.',
    {age: '75+', nutrition: 'review', hypertension: 'risk', basePathology: 'review', lvef: 'risk', nonCvComorbidity: 'review', highRiskMeds: 'risk', regimenChanges: 'risk', acuteCare: 'risk', lifestyle: 'review', adherence: 'risk'}),
  c('eval', 'E02', 'Informe mínimo', 'Mujer, 45 años.', {age: '18-64'}),
  c('eval', 'E03', 'Embarazo', 'Gestante de 30 semanas. Cardiopatía congénita.', {pregnancy: 'risk'}),
  c('eval', 'E04', 'Prueba de embarazo negativa', 'Test de embarazo negativo. Mujer de 34 años.', {pregnancy: 'none', age: '18-64'}),
  c('eval', 'E05', 'Menor de edad', 'Varón de 17 años con miocardiopatía hipertrófica.', {age: '<18', basePathology: 'review'}),
  c('eval', 'E06', 'Hábitos saludables', 'Niega tabaquismo. Realiza actividad física a diario, camina 45 minutos.', {lifestyle: 'healthy'}),
  c('eval', 'E07', 'Sospecha no confirmada', 'Varón de 70 años. Posible embolia pulmonar pendiente de TC.', {age: '65-74', thromboembolism: 'review'}),
  c('eval', 'E08', 'Ingreso no relacionado', 'Mujer de 66 años. Ingresos por neumonía el último año.', {age: '65-74'}),
  c('eval', 'E09', 'Ingreso antiguo', 'Varón de 72 años. Un ingreso hace 3 años por angina.', {age: '65-74'}),
  c('eval', 'E10', 'Ingresos por causa cardiaca en el último año', 'Mujer de 69 años. Dos ingresos por insuficiencia cardiaca en el último año.', {age: '65-74', acuteCare: 'risk', basePathology: 'review'}),
  c('eval', 'E11', 'Ingreso sin periodo', 'Varón de 74 años. Un ingreso por angina.', {age: '65-74', acuteCare: 'review'}),
  c('eval', 'E12', 'Sin cambios desde la última visita', 'Mujer de 60 años. Sin cambios en el tratamiento desde la última visita.', {age: '18-64', regimenChanges: 'none'}),
  c('eval', 'E13', 'Tratamiento estable sin periodo', 'Varón de 60 años. Tratamiento estable.', {age: '18-64', regimenChanges: 'review'}),
  c('eval', 'E14', 'Insulina activa', 'Varón de 64 años. Insulina glargina. Apixaban.', {age: '18-64', highRiskMeds: 'risk'}),
  c('eval', 'E15', 'Anticoagulante oral directo (no en la lista de la herramienta)', 'Mujer de 71 años. Tratamiento con apixaban 5 mg.', {age: '65-74', highRiskMeds: 'review'}),
  c('eval', 'E16', 'Alergia a fármaco', 'Mujer de 77 años. Alergia a digoxina.', {age: '75+'}),
  c('eval', 'E17', 'LDL sin objetivo definido', 'Varón de 62 años. LDL 98 mg/dl.', {age: '18-64', lipids: 'review'}),
  c('eval', 'E18', 'Objetivos y adherencia', 'Mujer de 67 años. Objetivos farmacoterapéuticos no alcanzados. Buena adherencia.', {age: '65-74', therapyGoals: 'risk', adherence: 'none'}),
  c('eval', 'E19', 'Informe largo con apartados', 'ANTECEDENTES FAMILIARES: padre con IAM a los 50 años.\nANTECEDENTES PERSONALES: Varón de 73 años con fibrilación auricular, HTA controlada y diabetes.\nTRATAMIENTO: acenocumarol, bisoprolol, metformina, enalapril, atorvastatina, omeprazol, furosemida.\nEVOLUCIÓN: FEVI 55 %. Sin ingresos ni urgencias en el último año. No fuma. Sedentario.',
    {age: '65-74', firstYear: 'review', basePathology: 'review', hypertension: 'none', nonCvComorbidity: 'review', highRiskMeds: 'risk', lvef: 'none', acuteCare: 'none', lifestyle: 'one', complexity: 'review'}),
  c('eval', 'E20', 'Polimedicación sin umbral', 'Mujer de 59 años. Polimedicada.', {age: '18-64', complexity: 'review'})
];
