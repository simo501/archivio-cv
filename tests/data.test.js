import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { parseCSV, groupPeople, normalize, inferSurname } from '../src/data.js';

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
  const csvFiles = (await readdir(dataDirectory)).filter(file => file.toLowerCase().endsWith('.csv'));
  assert.equal(csvFiles.length, 1, 'Keep exactly one CSV file in data/.');
  const csv = await readFile(new URL(csvFiles[0], dataDirectory), 'utf8');
  const { headers, records } = parseCSV(csv);
  const people = groupPeople(records);
  assert.ok(headers.includes('persona'));
  assert.ok(records.length > 0);
  assert.equal(people.length, new Set(records.map(record => record.persona)).size);
  assert.equal(people.reduce((sum, person) => sum + person.records.length, 0), records.length);
  assert.equal(new Set(people.flatMap(person => person.records)).size, records.length);
  for (const person of people) {
    assert.ok(person.records.every(record => record.persona === person.name));
    assert.ok(person.records.every(record => Object.keys(record).length === headers.length));
  }
});
