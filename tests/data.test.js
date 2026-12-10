import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { parseCSV, groupPeople, normalize, inferSurname, personName, hasEducationData } from '../src/data.js';

test('filename-only rows keep their profile and sources without counting as education records', () => {
  const sourceOnly = { persona: 'Anna Rossi', filename: 'first.txt', degree_type: '', evidence: '' };
  const secondSource = { persona: 'Anna Rossi', filename: 'second.txt', degree_type: '  ', status: 'UNKNOWN' };
  const qualification = { persona: 'Anna Rossi', filename: 'first.txt', degree_type: 'UNKNOWN', evidence: 'Percorso di studi riportato nel CV' };
  assert.equal(hasEducationData(sourceOnly), false);
  assert.equal(hasEducationData(secondSource), false);
  assert.equal(hasEducationData(qualification), true);
  assert.equal(hasEducationData({ field_of_study: 'Giurisprudenza' }), true);
  const [emptyPerson] = groupPeople([sourceOnly, secondSource]);
  assert.equal(emptyPerson.educationRecords.length, 0);
  assert.deepEqual(emptyPerson.records, [sourceOnly, secondSource]);
  const [mixedPerson] = groupPeople([sourceOnly, secondSource, qualification]);
  assert.deepEqual(mixedPerson.educationRecords, [qualification]);
  assert.equal(mixedPerson.records.length, 3);
});

test('names come from persona when present or from filenames with two or three numeric IDs', () => {
  assert.equal(personName({ filename: '10001_418923_1352295_paolo_furgoni_25092022_cv.txt' }), 'Paolo Furgoni');
  assert.equal(personName({ filename: '15950_1354051_carolina_de_leo_25092022_cv.txt' }), 'Carolina De Leo');
  assert.equal(personName({ filename: '16145_1352895_sonia_sigurta__25092022_cv.txt' }), 'Sonia Sigurta');
  assert.equal(personName({ persona: 'Sonia Sigurtà', filename: '16145_1352895_sonia_sigurta__25092022_cv.txt' }), 'Sonia Sigurtà');
  assert.throws(() => personName({ filename: 'unrecognized.txt' }), /Impossibile ricavare/);
  const records = [
    { filename: '1_2_3_paolo_furgoni_25092022_cv.txt' },
    { filename: '4_5_paolo_furgoni_25092022_cv.txt' },
  ];
  const people = groupPeople(records);
  assert.equal(people.length, 1);
  assert.equal(people[0].name, 'Paolo Furgoni');
  assert.deepEqual(people[0].records, records);
  assert.ok(records.every(record => !('persona' in record)), 'Inferred names must not alter source records.');
});

test('surname inference handles multiple given names, particles, apostrophes and accents', () => {
  assert.equal(inferSurname('Anna Maria Rossi'), 'Rossi');
  assert.equal(inferSurname('Aldo Di Bacco'), 'Di Bacco');
  assert.equal(inferSurname('Alessandra De Rossi'), 'De Rossi');
  assert.equal(inferSurname('Alessandro D Alessandro'), 'D Alessandro');
  assert.equal(inferSurname('Luca D’Angelo'), 'D’Angelo');
  assert.equal(inferSurname('Maria  Del  Giudice'), 'Del Giudice');
  assert.equal(inferSurname('Mario'), '');
  const [person] = groupPeople([{ persona: 'Nicolo Sànchez' }]);
  assert.equal(person.surname, 'sanchez');
});

test('CSV preserves quoted punctuation, multiline evidence, Unicode and empty fields', () => {
  const { headers, records } = parseCSV('\uFEFFpersona,evidence,status\r\n"Nicolò Rossi","A, B and ""C""\r\nsecond line",\r\n');
  assert.deepEqual(headers, ['persona', 'evidence', 'status']);
  assert.deepEqual(records, [{ persona: 'Nicolò Rossi', evidence: 'A, B and "C"\r\nsecond line', status: '' }]);
  assert.equal(normalize(records[0].persona), 'nicolo rossi');
});

test('every source record and field is retained when grouping the actual archive', async () => {
  const dataDirectory = new URL('../data/', import.meta.url);
  const csvFiles = (await readdir(dataDirectory)).filter(file => file.toLowerCase().endsWith('.csv') && !/^eletti.*politiche.*2022.*\.csv$/i.test(file));
  assert.equal(csvFiles.length, 1, 'Keep exactly one CSV file in data/.');
  const csv = await readFile(new URL(csvFiles[0], dataDirectory), 'utf8');
  const { headers, records } = parseCSV(csv);
  const people = groupPeople(records);
  assert.ok(headers.includes('persona') || headers.includes('filename'));
  assert.ok(records.length > 0);
  assert.equal(people.length, new Set(records.map(personName)).size);
  assert.equal(people.reduce((sum, person) => sum + person.records.length, 0), records.length);
  assert.equal(new Set(people.flatMap(person => person.records)).size, records.length);
  for (const person of people) {
    assert.ok(person.records.every(record => personName(record) === person.name));
    assert.ok(person.records.every(record => Object.keys(record).length === headers.length));
  }
});
