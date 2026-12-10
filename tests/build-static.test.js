import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, copyFile, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { Script } from 'node:vm';
import { gunzipSync } from 'node:zlib';
import { parseCSV } from '../src/data.js';

test('standalone build preserves data and picks up a replacement CSV with new rows and columns', async context => {
  const directory = await mkdtemp(join(tmpdir(), 'archiviocv-build-'));
  context.after(() => rm(directory, { recursive: true, force: true }));
  for (const file of ['package.json', 'scripts/build-static.js', 'scripts/pdf-links.js', 'scripts/statistics.js', 'scripts/universities.js', 'src/data.js', 'src/app.js', 'src/theme.js', 'src/styles.css', 'src/index.template.html']) {
    await mkdir(dirname(join(directory, file)), { recursive: true });
    await copyFile(new URL(`../${file}`, import.meta.url), join(directory, file));
  }
  await mkdir(join(directory, 'data'));
  await writeFile(join(directory, 'data/cv_links.txt'), '');

  let csvPath = join(directory, 'data/original.csv');
  let linkPath = join(directory, 'data/cv_links.txt');
  const builds = [
    'persona,evidence,empty,filename,source_files\r\n"Nicolò Rossi","A, B and ""C""\r\n</script><script>unexpected()</script>",,1_nicolo_rossi_cv.txt,1_nicolo_rossi_cv.txt | 2_nicolo_rossi_cv.txt\r\n',
    [
      'filename,university,institution_raw,study_city,institution_resolution,institution_evidence,degree_type,field_of_study,graduation_year,graduation_grade,grade_evidence,status,evidence',
      ['4_5_anna_bianchi_25092022_cv.txt', 'Università', 'Istituto originale', 'Milano', 'resolved', 'Istituto nel testo', 'LAUREA_MAGISTRALE', 'Giurisprudenza', '2020', '110/110', 'Voto nel testo', 'COMPLETED', 'Titolo nel CV'].join(','),
      ['6_7_8_paolo_rossi_25092022_cv.txt', '', '', '', '', '', '', '', '', '', '', 'UNKNOWN', ''].join(','),
      ['6_7_8_paolo_rossi_25092022_cv.txt', 'Altro istituto', '', '', 'ambiguous', '', '', '', '', '', '', '', 'Second record'].join(','),
    ].join('\n'),
  ];
  for (const [index, csv] of builds.entries()) {
    if (index > 0) {
      await rm(csvPath);
      csvPath = join(directory, 'data/replacement.csv');
      await rm(linkPath);
      linkPath = join(directory, 'data/cv_links_all_sections.txt');
    }
    await writeFile(csvPath, csv);
    const urls = index === 0
      ? ['https://example.org/cvs/1_nicolo_rossi_cv.pdf', 'https://example.org/cvs/2_nicolo_rossi_cv.pdf']
      : ['https://example.org/cvs/4_5_anna_bianchi_25092022_cv.pdf'];
    await writeFile(linkPath, [...urls, 'https://example.org/cvs/unrelated.pdf'].join('\n'));
    execFileSync(process.execPath, ['scripts/build-static.js'], { cwd: directory });
    const html = await readFile(join(directory, 'index.html'), 'utf8');
    const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
    assert.equal(scripts.length, 5, 'CSV contents must not create additional script elements.');
    const archiveScript = scripts.find(([, attributes]) => attributes.includes('id="archive-data"'));
    assert.match(archiveScript[1], /data-encoding="gzip-base64"/);
    const data = JSON.parse(gunzipSync(Buffer.from(archiveScript[2], 'base64')).toString('utf8'));
    const records = data.rows.map(row => Object.fromEntries(data.headers.map((header, i) => [header, row[i]])));
    assert.deepEqual({ headers: data.headers, records }, parseCSV(csv));
    assert.deepEqual(data.pdfs.paths.map(path => data.pdfs.base + path), urls);
    for (const [, attributes, body] of scripts) {
      if (!attributes.includes('id="archive-data"') && !attributes.includes('type="application/json"') && !attributes.includes('type="application/octet-stream"')) new Script(body);
    }
    assert.ok(!html.includes('/* INLINE_'));
    assert.ok(!/<script[^>]+src=|<link[^>]+stylesheet|fetch\(/.test(html));
  }

  await writeFile(join(directory, 'data/extra.csv'), 'persona\nOther Person\n');
  assert.throws(() => execFileSync(process.execPath, ['scripts/build-static.js'], { cwd: directory, stdio: 'pipe' }), /Expected exactly one CSV/);
});
