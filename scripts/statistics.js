import { normalize } from '../src/data.js';

const degreeLabels = new Map([
  ['LAUREA_TRIENNALE', 'Laurea triennale'],
  ['LAUREA_MAGISTRALE', 'Laurea magistrale'],
  ['LAUREA_MAGISTRALE_CICLO_UNICO', 'Laurea magistrale a ciclo unico'],
  ['LAUREA_VECCHIO_ORDINAMENTO', 'Laurea del vecchio ordinamento'],
  ['LAUREA_INDEFINITO', 'Laurea (tipo non specificato)'],
  ['ALTRO_TITOLO_UNIVERSITARIO', 'Altro titolo universitario'],
  ['MASTER', 'Master'],
  ['MASTER_I_LIVELLO', 'Master di I livello'],
  ['MASTER_II_LIVELLO', 'Master di II livello'],
  ['DOTTORATO', 'Dottorato'],
  ['DIPLOMA_SCUOLA_SUPERIORE', 'Diploma di scuola superiore'],
  ['LICEO', 'Liceo'],
  ['UNKNOWN', 'Non specificato'],
]);
const degreeTypes = new Set([
  'LAUREA_TRIENNALE', 'LAUREA_MAGISTRALE', 'LAUREA_MAGISTRALE_CICLO_UNICO',
  'LAUREA_VECCHIO_ORDINAMENTO', 'LAUREA_INDEFINITO',
]);
const schoolTypes = new Set(['LICEO', 'DIPLOMA_SCUOLA_SUPERIORE']);

function uniquePeopleByValue(records, valueForRecord, personNameByRecord) {
  const peopleByValue = new Map();
  for (const record of records) {
    const value = valueForRecord(record)?.trim();
    const name = personNameByRecord.get(record);
    if (!value || !name) continue;
    const key = normalize(value);
    if (!peopleByValue.has(key)) peopleByValue.set(key, { label: value, people: new Set() });
    peopleByValue.get(key).people.add(name);
  }
  return [...peopleByValue.values()]
    .map(item => ({ label: item.label, count: item.people.size }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'it'));
}

function recordCounts(records, valueForRecord, labels = new Map()) {
  const counts = new Map();
  for (const record of records) {
    const value = valueForRecord(record);
    if (!value) continue;
    counts.set(value, (counts.get(value) || 0) + 1);
  }
  return [...counts].map(([key, count]) => ({ label: labels.get(key) || key, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'it'));
}

function yearOf(record) {
  const year = String(record.graduation_year || '').trim();
  if (!/^(19|20)\d{2}$/.test(year)) return null;
  const parsedYear = Number(year);
  return parsedYear <= new Date().getFullYear() ? parsedYear : null;
}

function schoolKind(record) {
  if (!schoolTypes.has(record.degree_type)) return '';
  const text = normalize(record.field_of_study || '');
  if (/classica|classico/.test(text)) return 'classico';
  if (/scientifica|scientifico/.test(text)) return 'scientifico';
  return '';
}

function cleanLabel(value) {
  return value && !/[\u0000-\u001f\u007f]/.test(value) ? value.trim() : '';
}

export function computeStatistics(records, people) {
  const personNameByRecord = new Map();
  for (const person of people) for (const record of person.records) personNameByRecord.set(record, person.name);
  const educationRecords = people.flatMap(person => person.educationRecords);
  const recognizedDegrees = educationRecords.filter(record => degreeTypes.has(record.degree_type));
  const completedDegrees = recognizedDegrees.filter(record => record.status === 'COMPLETED');
  const degreePeople = new Set(completedDegrees.map(record => personNameByRecord.get(record)));
  const peopleWithEducation = people.filter(person => person.educationRecords.length);
  const nonGraduates = peopleWithEducation.filter(person => !degreePeople.has(person.name));
  const schoolRecords = educationRecords.filter(record => schoolTypes.has(record.degree_type));
  const classicalPeople = new Set(schoolRecords.filter(record => schoolKind(record) === 'classico').map(record => personNameByRecord.get(record)));
  const scientificPeople = new Set(schoolRecords.filter(record => schoolKind(record) === 'scientifico').map(record => personNameByRecord.get(record)));
  const nonGraduateNames = new Set(nonGraduates.map(person => person.name));
  const gradePeople = new Set(educationRecords.filter(record => record.graduation_grade?.trim()).map(record => personNameByRecord.get(record)));
  const honorsPeople = new Set(educationRecords.filter(record => /\blode\b/i.test(record.graduation_grade || '')).map(record => personNameByRecord.get(record)));
  const yearsByDecade = new Map();
  for (const record of educationRecords) {
    const year = yearOf(record);
    if (year === null) continue;
    const decade = `${Math.floor(year / 10) * 10}–${Math.floor(year / 10) * 10 + 9}`;
    yearsByDecade.set(decade, (yearsByDecade.get(decade) || 0) + 1);
  }

  const institutions = uniquePeopleByValue(completedDegrees, record => cleanLabel(record.university || record.institution_raw), personNameByRecord)
    .filter(item => item.count > 1).slice(0, 10);
  const schoolNames = uniquePeopleByValue(schoolRecords, record => cleanLabel(record.institution_raw || record.university), personNameByRecord)
    .filter(item => /\b(liceo|istituto|istituti|scuola|ginnasio|college|lycee|lycée|tecnico|magistrale|educandato|accademia)\b/i.test(item.label))
    .filter(item => item.count > 1).slice(0, 10);
  const schoolFields = uniquePeopleByValue(schoolRecords, record => cleanLabel(record.field_of_study), personNameByRecord)
    .slice(0, 12);
  const studyFields = uniquePeopleByValue(completedDegrees, record => cleanLabel(record.field_of_study), personNameByRecord)
    .slice(0, 12);

  return {
    summary: {
      people: people.length,
      educationRecords: educationRecords.length,
      degreePeople: degreePeople.size,
      withoutDegree: nonGraduates.length,
      noEducationData: people.length - peopleWithEducation.length,
      otherUniversityTitles: new Set(educationRecords.filter(record => ['ALTRO_TITOLO_UNIVERSITARIO', 'MASTER', 'MASTER_I_LIVELLO', 'MASTER_II_LIVELLO', 'DOTTORATO'].includes(record.degree_type)).map(record => personNameByRecord.get(record))).size,
    },
    degreesByType: recordCounts(educationRecords, record => record.degree_type, degreeLabels),
    fields: studyFields,
    highSchool: {
      classical: classicalPeople.size,
      scientific: scientificPeople.size,
      nonGraduatesClassical: [...classicalPeople].filter(name => nonGraduateNames.has(name)).length,
      nonGraduatesScientific: [...scientificPeople].filter(name => nonGraduateNames.has(name)).length,
      fields: schoolFields,
      institutions: schoolNames,
    },
    institutions,
    multipleRecords: [
      { label: '1 record', count: people.filter(person => person.educationRecords.length === 1).length },
      { label: '2 record', count: people.filter(person => person.educationRecords.length === 2).length },
      { label: '3 record', count: people.filter(person => person.educationRecords.length === 3).length },
      { label: '4 o più record', count: people.filter(person => person.educationRecords.length >= 4).length },
    ],
    decades: [...yearsByDecade].map(([label, count]) => ({ label, count })).sort((a, b) => a.label.localeCompare(b.label, 'it')),
    quality: {
      peopleWithGrade: gradePeople.size,
      peopleWithHonors: honorsPeople.size,
      status: recordCounts(educationRecords, record => record.status),
      institutionResolution: recordCounts(educationRecords, record => record.institution_resolution),
      recordsWithoutYear: educationRecords.filter(record => yearOf(record) === null).length,
    },
    rowCount: records.length,
  };
}
