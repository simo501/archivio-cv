import { normalize } from '../src/data.js';
import { murUniversities } from './universities.js';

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
const institutionFiller = new Set(['universita', 'universitaria', 'univ', 'degli', 'studi', 'di', 'della', 'delle', 'del', 'dello', 'dei', 'il', 'lo', 'la', 'l', 'e', 'per', 'ateneo', 'telematica']);
const universityNamesBySignature = new Map();
for (const name of murUniversities) {
  const signature = universitySignature(name);
  if (!universityNamesBySignature.has(signature)) universityNamesBySignature.set(signature, name);
}

function uniquePeopleByValue(records, valueForRecord, personNameByRecord, keyForValue = normalize, electedPeople = new Set()) {
  const peopleByValue = new Map();
  for (const record of records) {
    const value = valueForRecord(record)?.trim();
    const name = personNameByRecord.get(record);
    if (!value || !name) continue;
    const key = keyForValue(value);
    if (!peopleByValue.has(key)) peopleByValue.set(key, { label: value, people: new Set(), elected: new Set() });
    peopleByValue.get(key).people.add(name);
    if (electedPeople.has(name)) peopleByValue.get(key).elected.add(name);
  }
  return [...peopleByValue.values()]
    .map(item => ({ label: item.label, count: item.people.size, elected: item.elected.size }))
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
  const text = normalize([record.field_of_study, record.institution_raw, record.university].filter(Boolean).join(' '));
  if (/classica|classico|ginnasio/.test(text)) return 'Liceo classico';
  if (/scientifica|scientifico/.test(text)) return 'Liceo scientifico';
  if (/linguistic/.test(text)) return 'Liceo linguistico';
  if (/artistico/.test(text)) return 'Liceo artistico';
  if (/musicale|coreutico/.test(text)) return 'Liceo musicale e coreutico';
  if (/scienze umane|pedagog|magistral/.test(text)) return 'Liceo delle scienze umane / magistrale';
  if (/ragioneri|commercial|amministrativ|contabil|economico/.test(text)) return 'Istituto tecnico economico';
  if (/geomet|costruzion/.test(text)) return 'Istituto tecnico per costruzioni e territorio';
  if (/industriale|elettr|informatic|meccanic|tecnologic/.test(text)) return 'Istituto tecnico industriale';
  if (/agrari|agricol|agroaliment/.test(text)) return 'Istituto tecnico agrario';
  if (/alberghier|turistic|ospitalit/.test(text)) return 'Istituto alberghiero e turistico';
  if (/profession/.test(text)) return 'Istituto professionale';
  if (/liceo/.test(text)) return 'Altro liceo';
  if (/tecnico|istituto/.test(text)) return 'Altro istituto tecnico';
  return 'Altro indirizzo / non specificato';
}

function cleanLabel(value) {
  return value && !/[\u0000-\u001f\u007f]/.test(value) ? value.trim() : '';
}

function universityTokens(value) {
  return normalize(value)
    .replace(/\bfederico (ll|li)\b/g, 'federico ii')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .split(/\s+/)
    .filter(token => token && !institutionFiller.has(token));
}

function universitySignature(value) {
  return universityTokens(value).sort().join(' ');
}

function universityGroupKey(value) {
  return normalize(value).replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
}

export function canonicalUniversity(value) {
  const cleaned = cleanLabel(value);
  const normalized = normalize(cleaned);
  const compact = normalized.replace(/[^\p{L}\p{N}]+/gu, '');
  if (/unitelma/.test(normalized) && /sapienza/.test(normalized)) return 'Università Telematica Unitelma Sapienza';
  if (/sapienza/.test(normalized)) return 'Sapienza Università di Roma';
  if (/alma mater/.test(normalized)) return 'Università degli Studi di Bologna';
  if (/luiss/.test(normalized)) return 'Libera Università Internazionale degli Studi Sociali Guido Carli';
  if (/bocconi/.test(normalized)) return 'Università Commerciale Luigi Bocconi';
  if (/cattolica/.test(normalized)) return 'Università Cattolica del Sacro Cuore';
  if (/lumsa/.test(compact)) return 'Libera Università Maria Santissima Assunta';
  if (/annunzio/.test(normalized)) return 'Università degli Studi Gabriele d’Annunzio Chieti-Pescara';
  if (/ancona/.test(normalized) && /universita|univ/.test(normalized)) return 'Università Politecnica delle Marche';
  if (/unimore|modena.*reggio emilia|reggio emilia.*modena/.test(normalized)) return 'Università degli Studi di Modena e Reggio Emilia';
  if (/ecampus/.test(compact)) return 'Università Telematica e-Campus';
  if (/liuc|carlo cattaneo/.test(normalized)) return 'Università Carlo Cattaneo LIUC';
  if (/cusano/.test(normalized)) return 'Università Niccolò Cusano';
  if (/link campus/.test(normalized)) return 'Link Campus University';
  if (/\bbari\b/.test(normalized) && /universita|univ/.test(normalized) && !/politecnico/.test(normalized)) return 'Università degli Studi di Bari Aldo Moro';
  if (/\blecce\b/.test(normalized)) return 'Università del Salento';
  if (/\breggio calabria\b/.test(normalized) && !/dante alighieri/.test(normalized)) return 'Università degli Studi Mediterranea di Reggio Calabria';
  if (/roma/.test(normalized) && /\b(tre|3)\b/.test(normalized)) return 'Università degli Studi Roma Tre';
  if (/urbino/.test(normalized)) return 'Università degli Studi di Urbino Carlo Bo';
  if (/federico (ii|ll|li|2)/.test(normalized)) return 'Università degli Studi di Napoli Federico II';
  if (/napoli/.test(normalized) && /seconda|vanvitelli/.test(normalized)) return 'Università degli Studi della Campania Luigi Vanvitelli';
  if (/napoli/.test(normalized) && /orientale/.test(normalized)) return 'Università degli Studi di Napoli L’Orientale';
  if (/napoli/.test(normalized) && /suor ors[o]?la/.test(normalized)) return 'Università Suor Orsola Benincasa';
  if (/universita/.test(normalized) && /milano/.test(normalized) && !/bicocca|politecnico|bocconi|cattolica|iulm|san raffaele|vita salute/.test(normalized)) {
    return 'Università degli Studi di Milano Statale';
  }

  const tokens = universityTokens(cleaned);
  const signature = [...tokens].sort().join(' ');
  if (!signature) return cleaned;
  const exact = universityNamesBySignature.get(signature);
  if (exact) return exact;

  const candidates = [...universityNamesBySignature].filter(([key]) => {
    const referenceTokens = key.split(' ');
    return tokens.every(token => referenceTokens.includes(token)) || referenceTokens.every(token => tokens.includes(token));
  });
  const candidateNames = [...new Set(candidates.map(([, name]) => name))];
  if (candidateNames.length === 1) return candidateNames[0];

  return cleaned.replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
}

function normalizePersonKey(value) {
  return normalize(value).replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
}

export function parseElectedCandidates(text) {
  return text.replace(/^\uFEFF/, '').split(/\r?\n/).slice(1).filter(Boolean).map(line => {
    const [chamber, ...nameParts] = line.split(';');
    return { chamber: chamber?.trim(), name: nameParts.join(';').replace(/^"|"$/g, '').trim() };
  }).filter(candidate => candidate.name);
}

function findElectedPeople(electedCandidates, people) {
  const peopleByKey = new Map();
  for (const person of people) {
    const key = normalizePersonKey(person.name);
    if (!peopleByKey.has(key)) peopleByKey.set(key, []);
    peopleByKey.get(key).push(person);
  }
  const electedPeople = new Set();
  const unmatched = [];
  const ambiguous = [];
  for (const candidate of electedCandidates) {
    const key = normalizePersonKey(candidate.name);
    let matches = peopleByKey.get(key) || [];
    if (!matches.length) {
      const candidateTokens = key.split(' ').filter(Boolean);
      if (candidateTokens.length >= 2) {
        matches = people.filter(person => {
          const profileTokens = normalizePersonKey(person.name).split(' ').filter(Boolean);
          return candidateTokens.every(token => profileTokens.includes(token)) || profileTokens.every(token => candidateTokens.includes(token));
        });
      }
    }
    if (matches.length === 1) electedPeople.add(matches[0].name);
    else if (matches.length > 1) ambiguous.push(candidate.name);
    else unmatched.push(candidate.name);
  }
  return { electedPeople, unmatched, ambiguous };
}

function countsBySchoolCategory(records, personNameByRecord, electedPeople) {
  const peopleByCategory = new Map();
  for (const record of records) {
    const label = schoolKind(record);
    const name = personNameByRecord.get(record);
    if (!label || !name) continue;
    if (!peopleByCategory.has(label)) peopleByCategory.set(label, new Set());
    peopleByCategory.get(label).add(name);
  }
  return [...peopleByCategory].map(([label, names]) => ({
    label,
    count: names.size,
    elected: [...names].filter(name => electedPeople.has(name)).length,
  })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'it'));
}

export function computeStatistics(records, people, electedCandidates = []) {
  const personNameByRecord = new Map();
  for (const person of people) for (const record of person.records) personNameByRecord.set(record, person.name);
  const educationRecords = people.flatMap(person => person.educationRecords);
  const recognizedDegrees = educationRecords.filter(record => degreeTypes.has(record.degree_type));
  const completedDegrees = recognizedDegrees.filter(record => record.status === 'COMPLETED');
  const degreePeople = new Set(completedDegrees.map(record => personNameByRecord.get(record)));
  const { electedPeople, unmatched, ambiguous } = findElectedPeople(electedCandidates, people);
  const peopleWithEducation = people.filter(person => person.educationRecords.length);
  const nonGraduates = peopleWithEducation.filter(person => !degreePeople.has(person.name));
  const schoolRecords = educationRecords.filter(record => schoolTypes.has(record.degree_type));
  const schoolCategories = countsBySchoolCategory(schoolRecords, personNameByRecord, electedPeople);
  const schoolOnlyPeople = people.filter(person => person.educationRecords.length > 0 && person.educationRecords.every(record => schoolTypes.has(record.degree_type)));
  const schoolOnlyNames = new Set(schoolOnlyPeople.map(person => person.name));
  const schoolOnlyRecords = schoolRecords.filter(record => schoolOnlyNames.has(personNameByRecord.get(record)));
  const schoolOnlyCategories = countsBySchoolCategory(schoolOnlyRecords, personNameByRecord, electedPeople);
  const schoolOnlyProfilesByCategory = Object.fromEntries(schoolOnlyCategories.map(category => [category.label, schoolOnlyPeople
    .filter(person => person.educationRecords.some(record => schoolKind(record) === category.label))
    .map(person => person.name).sort((a, b) => a.localeCompare(b, 'it'))]));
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

  const institutions = uniquePeopleByValue(completedDegrees, record => canonicalUniversity(record.university || record.institution_raw), personNameByRecord, universityGroupKey, electedPeople)
    .filter(item => item.count > 1).slice(0, 10);
  const schoolNames = uniquePeopleByValue(schoolRecords, record => cleanLabel(record.institution_raw || record.university), personNameByRecord)
    .filter(item => /\b(liceo|istituto|istituti|scuola|ginnasio|college|lycee|lycée|tecnico|magistrale|educandato|accademia)\b/i.test(item.label))
    .filter(item => item.count > 1).slice(0, 10);
  const studyFieldsAll = uniquePeopleByValue(completedDegrees, record => cleanLabel(record.field_of_study), personNameByRecord, normalize, electedPeople);
  const studyFields = studyFieldsAll.slice(0, 18);
  const institutionRecords = completedDegrees.map(record => record.university || record.institution_raw).filter(cleanLabel);
  const canonicalInstitutionNames = institutionRecords.map(canonicalUniversity);
  const officialInstitutionKeys = new Set(murUniversities.map(universityGroupKey));
  const universityAudit = {
    sourceVariants: new Set(institutionRecords).size,
    normalizedNames: new Set(canonicalInstitutionNames.map(universityGroupKey)).size,
    matchedMURNames: new Set(canonicalInstitutionNames.filter(name => officialInstitutionKeys.has(universityGroupKey(name))).map(universityGroupKey)).size,
  };
  const yearCounts = new Map();
  for (const record of completedDegrees) {
    const year = yearOf(record);
    const name = personNameByRecord.get(record);
    if (year === null || !name) continue;
    if (!yearCounts.has(year)) yearCounts.set(year, { people: new Set(), elected: new Set() });
    yearCounts.get(year).people.add(name);
    if (electedPeople.has(name)) yearCounts.get(year).elected.add(name);
  }
  const filterProfiles = people.map(person => {
    const degreeTraits = [...new Set(person.educationRecords.filter(record => degreeTypes.has(record.degree_type) && record.status === 'COMPLETED').map(record => {
      const field = normalize(record.field_of_study || '');
      const year = yearOf(record);
      return JSON.stringify([field, year === null ? '' : String(year)]);
    }))].map(value => JSON.parse(value));
    const schools = [...new Set(person.educationRecords.filter(record => schoolTypes.has(record.degree_type)).map(schoolKind).filter(Boolean))];
    return [person.name, degreeTraits, schools, electedPeople.has(person.name)];
  });
  const filterFields = studyFieldsAll.filter(item => item.label).map(item => ({ key: normalize(item.label), label: item.label }));
  const filterYears = [...yearCounts].sort((a, b) => a[0] - b[0]).map(([year, counts]) => ({
    key: String(year), count: counts.people.size, elected: counts.elected.size,
  }));

  return {
    summary: {
      people: people.length,
      educationRecords: educationRecords.length,
      degreePeople: degreePeople.size,
      withoutDegree: nonGraduates.length,
      noEducationData: people.length - peopleWithEducation.length,
      candidates: people.length,
      electedProfiles: electedPeople.size,
      otherUniversityTitles: new Set(educationRecords.filter(record => ['ALTRO_TITOLO_UNIVERSITARIO', 'MASTER', 'MASTER_I_LIVELLO', 'MASTER_II_LIVELLO', 'DOTTORATO'].includes(record.degree_type)).map(record => personNameByRecord.get(record))).size,
    },
    election: {
      electedListCount: electedCandidates.length,
      matchedProfiles: electedPeople.size,
      unmatchedCount: unmatched.length,
      ambiguousCount: ambiguous.length,
    },
    degreesByType: recordCounts(educationRecords, record => record.degree_type, degreeLabels),
    fields: studyFields,
    fieldRates: studyFields,
    filterOptions: { fields: filterFields, years: filterYears, schoolCategories: schoolCategories.map(item => item.label) },
    highSchool: {
      categories: schoolCategories,
      rates: schoolCategories,
      schoolOnly: schoolOnlyPeople.length,
      schoolOnlyElected: schoolOnlyPeople.filter(person => electedPeople.has(person.name)).length,
      schoolOnlyCategories,
      schoolOnlyProfiles: schoolOnlyPeople.map(person => person.name).sort((a, b) => a.localeCompare(b, 'it')),
      schoolOnlyProfilesByCategory,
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
    electionAudit: { unmatched, ambiguous },
    universityAudit,
    filterProfiles,
    rowCount: records.length,
  };
}
