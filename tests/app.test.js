import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

test('profile lists distinct PDFs, links source filenames, and leaves unmatched sources as text', async () => {
  const headers = ['persona', 'filename', 'source_files', 'evidence'];
  const rows = [
    ['Paolo Rossi', '1_paolo_rossi_cv.txt', '1_paolo_rossi_cv.txt | 2_paolo_rossi_cv.txt', 'First qualification'],
    ['Paolo Rossi', '1_paolo_rossi_cv.txt', '1_paolo_rossi_cv.txt | 2_paolo_rossi_cv.txt', 'Second qualification'],
    ['Paolo Rossi', '3_paolo_rossi_cv.txt', '3_paolo_rossi_cv.txt', 'Unmatched source'],
  ];
  const nodes = new Map();
  const getElementById = id => {
    if (!nodes.has(id)) nodes.set(id, { innerHTML: '', textContent: '', setAttribute() {}, addEventListener() {} });
    return nodes.get(id);
  };
  getElementById('archive-data').textContent = JSON.stringify({ headers, rows, pdfs: {
    base: 'https://example.org/cvs/', paths: ['1_paolo_rossi_cv.pdf', '2_paolo_rossi_cv.pdf'],
  } });
  const helpers = (await readFile(new URL('../src/data.js', import.meta.url), 'utf8')).replace(/^export /gm, '');
  const app = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');
  runInNewContext(`${helpers}\n${app}`, {
    URL, Intl, console,
    location: { hash: '#persona/Paolo%20Rossi' },
    document: { getElementById },
    window: { addEventListener() {}, scrollTo() {} },
  });
  const html = getElementById('app').innerHTML;
  const section = html.match(/<section class="pdf-section"[\s\S]*?<\/section>/)[0];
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
