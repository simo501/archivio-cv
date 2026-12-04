import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, copyFile, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { Script } from 'node:vm';
import { parseCSV } from './data.js';

test('standalone build preserves data and picks up a replacement CSV with new rows and columns', async context => {
  const directory = await mkdtemp(join(tmpdir(), 'archiviocv-build-'));
  context.after(() => rm(directory, { recursive: true, force: true }));
  for (const file of ['package.json', 'build-static.js', 'data.js', 'app.js', 'theme.js', 'styles.css', 'index.template.html']) {
    await copyFile(new URL(file, import.meta.url), join(directory, file));
  }

  let csvPath = join(directory, 'original.csv');
  const builds = [
    'persona,evidence,empty\r\n"Nicolò Rossi","A, B and ""C""\r\n</script><script>unexpected()</script>",\r\n',
    'persona,university,new_column\nAnna Bianchi,Università,Added\nPaolo Rossi,,\nPaolo Rossi,Altro istituto,Second record\n',
  ];
  for (const [index, csv] of builds.entries()) {
    if (index > 0) {
      await rm(csvPath);
      csvPath = join(directory, 'replacement.csv');
    }
    await writeFile(csvPath, csv);
    execFileSync(process.execPath, ['build-static.js'], { cwd: directory });
    const html = await readFile(join(directory, 'index.html'), 'utf8');
    const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
    assert.equal(scripts.length, 3, 'CSV contents must not create additional script elements.');
    const data = JSON.parse(scripts.find(([, attributes]) => attributes.includes('application/json'))[2]);
    const records = data.rows.map(row => Object.fromEntries(data.headers.map((header, i) => [header, row[i]])));
    assert.deepEqual({ headers: data.headers, records }, parseCSV(csv));
    for (const [, attributes, body] of scripts) {
      if (!attributes.includes('application/json')) new Script(body);
    }
    assert.ok(!html.includes('/* INLINE_'));
    assert.ok(!/<script[^>]+src=|<link[^>]+stylesheet|fetch\(/.test(html));
  }

  await writeFile(join(directory, 'extra.csv'), 'persona\nOther Person\n');
  assert.throws(() => execFileSync(process.execPath, ['build-static.js'], { cwd: directory, stdio: 'pipe' }), /Expected exactly one CSV/);
});
