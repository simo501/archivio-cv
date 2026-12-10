import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { gzipSync } from 'node:zlib';

async function waitForArchive(getElementById) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (!getElementById('app').innerHTML.includes('Caricamento dell’archivio')) return;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  throw new Error('The archive did not finish loading in time.');
}

test('unsupported browsers and damaged compressed data show an error instead of an empty archive', async () => {
  const helpers = (await readFile(new URL('../src/data.js', import.meta.url), 'utf8')).replace(/^export /gm, '');
  const app = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');
  for (const supported of [false, true]) {
    const nodes = new Map();
    const getElementById = id => {
      if (!nodes.has(id)) nodes.set(id, { innerHTML: '', textContent: id === 'statistics-data' ? '{}' : '', attributes: {}, setAttribute(key, value) { this.attributes[key] = value; }, addEventListener() {} });
      return nodes.get(id);
    };
    getElementById('archive-data').textContent = Buffer.from('not gzip data').toString('base64');
    await runInNewContext(`${helpers}\n${app}`, {
      URL, Intl, atob, Blob, Response,
      ...(supported ? { DecompressionStream } : {}),
      console: { error() {} }, document: { getElementById },
      location: { hash: '' },
      window: { addEventListener() {} },
    });
    await waitForArchive(getElementById);
    assert.match(getElementById('app').innerHTML, supported ? /Archivio non disponibile/ : /Browser da aggiornare/);
    assert.equal(getElementById('app').attributes['aria-busy'], 'false');
  }
});

test('profile lists distinct PDFs, links source filenames, and leaves unmatched sources as text', async () => {
  const headers = ['persona', 'filename', 'source_files', 'evidence'];
  const rows = [
    ['Paolo Rossi', '1_paolo_rossi_cv.txt', '1_paolo_rossi_cv.txt | 2_paolo_rossi_cv.txt', 'First qualification'],
    ['Paolo Rossi', '1_paolo_rossi_cv.txt', '1_paolo_rossi_cv.txt | 2_paolo_rossi_cv.txt', 'Second qualification'],
    ['Paolo Rossi', '3_paolo_rossi_cv.txt', '3_paolo_rossi_cv.txt', 'Unmatched source'],
  ];
  const nodes = new Map();
  const getElementById = id => {
    if (!nodes.has(id)) nodes.set(id, { innerHTML: '', textContent: id === 'statistics-data' ? '{}' : '', setAttribute() {}, addEventListener() {} });
    return nodes.get(id);
  };
  getElementById('archive-data').textContent = gzipSync(JSON.stringify({ headers, rows, pdfs: {
    base: 'https://example.org/cvs/', paths: ['1_paolo_rossi_cv.pdf', '2_paolo_rossi_cv.pdf'],
  } })).toString('base64');
  const helpers = (await readFile(new URL('../src/data.js', import.meta.url), 'utf8')).replace(/^export /gm, '');
  const app = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');
  await runInNewContext(`${helpers}\n${app}`, {
    URL, Intl, console, atob, Blob, Response, DecompressionStream,
    location: { hash: '#persona/Paolo%20Rossi' },
    document: { getElementById },
    window: { addEventListener() {}, scrollTo() {} },
  });
  await waitForArchive(getElementById);
  const html = getElementById('app').innerHTML;
  const section = html.match(/<section class="pdf-section"[\s\S]*?<\/section>/)?.[0];
  assert.ok(section, html);
  assert.equal((section.match(/<li>/g) || []).length, 2);
  assert.match(section, /2 PDF/);
  assert.match(section, /1 file di origine senza link PDF disponibile/);
  assert.match(html, /href="https:\/\/example.org\/cvs\/1_paolo_rossi_cv.pdf"[^>]+>1_paolo_rossi_cv.txt<\/a>/);
  assert.match(html, /target="_blank" rel="noopener noreferrer"/);
  assert.match(html, /3_paolo_rossi_cv.txt/);
  assert.doesNotMatch(html, /href="[^"]*3_paolo_rossi_cv/);
  assert.match(html, /First qualification/);
  assert.match(html, /Second qualification/);
});

test('new-schema profiles infer names and show institution, city, grades, evidence and multiple source PDFs', async () => {
  const headers = ['filename', 'university', 'institution_raw', 'study_city', 'institution_resolution', 'institution_evidence', 'degree_type', 'field_of_study', 'graduation_year', 'graduation_grade', 'grade_evidence', 'status', 'evidence'];
  const rows = [
    ['1_2_3_anna_maria_rossi_25092022_cv.txt', 'Università <Milano>', 'Istituto originale', 'Milano', 'resolved', 'Estratto istituto', 'LAUREA_MAGISTRALE', 'Giurisprudenza', '2020', '110/110 e lode', 'Estratto voto', 'COMPLETED', 'Estratto titolo'],
    ['4_5_anna_maria_rossi_25092022_cv.txt', '', 'Istituto alternativo', 'Roma', 'ambiguous', '', '', 'Altro percorso', '', '', '', 'UNKNOWN', ''],
  ];
  const nodes = new Map();
  const getElementById = id => {
    if (!nodes.has(id)) nodes.set(id, { innerHTML: '', textContent: id === 'statistics-data' ? '{}' : '', setAttribute() {}, addEventListener() {} });
    return nodes.get(id);
  };
  getElementById('archive-data').textContent = gzipSync(JSON.stringify({ headers, rows, pdfs: {
    base: 'https://example.org/cvs/', paths: ['1_2_3_anna_maria_rossi_25092022_cv.pdf', '4_5_anna_maria_rossi_25092022_cv.pdf'],
  } })).toString('base64');
  const helpers = (await readFile(new URL('../src/data.js', import.meta.url), 'utf8')).replace(/^export /gm, '');
  const app = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');
  await runInNewContext(`${helpers}\n${app}`, {
    URL, Intl, console, atob, Blob, Response, DecompressionStream,
    location: { hash: '#persona/Anna%20Maria%20Rossi' },
    document: { getElementById }, window: { addEventListener() {}, scrollTo() {} },
  });
  await waitForArchive(getElementById);
  const html = getElementById('app').innerHTML;
  assert.match(html, /<h1>Anna Maria Rossi<\/h1>/);
  assert.match(html, /13 campi per record/);
  assert.match(html, /Università &lt;Milano&gt;/);
  for (const label of ['Istituto nel CV', 'Città di studio', 'Identificazione dell’istituto', 'Evidenza sull’istituto', 'Voto di conseguimento', 'Evidenza sul voto']) assert.ok(html.includes(label));
  for (const value of ['Istituto originale', 'Milano', 'resolved', 'Estratto istituto', '110/110 e lode', 'Estratto voto']) assert.ok(html.includes(value));
  assert.match(html, /class="field wide"><dt>Evidenza sul voto/);
  assert.match(html, /class="field wide"><dt>Evidenza sull’istituto/);
  assert.match(html, /record-summary-context">Altro percorso · Istituto alternativo · Roma/);
  assert.equal((html.match(/<details class="record"/g) || []).length, 2);
  assert.doesNotMatch(html, /<details class="record" open/);
  const pdfSection = html.match(/<section class="pdf-section"[\s\S]*?<\/section>/)[0];
  assert.equal((pdfSection.match(/<li>/g) || []).length, 2);
});
