import test from 'node:test';
import assert from 'node:assert/strict';
import { compactPDFLinks, indexPDFLinks, pdfSourceFilename } from '../scripts/pdf-links.js';
import { sourceFilenames } from '../src/data.js';

test('PDF matching uses complete filenames and IDs, not candidate names', () => {
  const first = 'https://example.org/cvs/1_20_300_mario_rossi_cv.pdf';
  const second = 'https://example.org/cvs/2_21_301_mario_rossi_cv.pdf';
  const index = indexPDFLinks(`\uFEFF${first}\r\n${second}\n${first}\n\n`);
  assert.equal(index.size, 2);
  assert.equal(index.get('1_20_300_mario_rossi_cv.txt'), first);
  assert.equal(index.get('2_21_301_mario_rossi_cv.txt'), second);
  assert.equal(index.has('3_22_302_mario_rossi_cv.txt'), false);
  assert.deepEqual(sourceFilenames({ filename: 'first.txt', source_files: 'first.txt | second.txt | second.txt' }), ['first.txt', 'second.txt']);
  assert.deepEqual(sourceFilenames({}), []);
});

test('PDF URLs are validated and ambiguous filenames are rejected', () => {
  assert.throws(() => indexPDFLinks('javascript:alert(1)'), /HTTP\(S\) PDF/);
  assert.throws(() => indexPDFLinks('not a link'), /Invalid PDF URL/);
  assert.throws(() => indexPDFLinks('https://example.org/cv.html'), /HTTP\(S\) PDF/);
  assert.throws(() => indexPDFLinks('https://example.org/a/cv.pdf\nhttps://example.org/b/cv.pdf'), /Multiple PDF URLs/);
  assert.equal(pdfSourceFilename('https://example.org/Nicol%C3%B2_CV.pdf?download=1'), 'Nicolò_CV.txt');
});

test('shared URL prefixes round-trip without changing links', () => {
  for (const urls of [[], ['https://example.org/a/cv.pdf'], ['https://example.org/a/first.pdf', 'https://example.org/b/second.pdf'], ['http://example.org/cv.pdf', 'https://other.example/cv.pdf']]) {
    const { base, paths } = compactPDFLinks(urls);
    assert.deepEqual(paths.map(path => base + path), urls);
  }
});
