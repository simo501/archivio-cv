import { readFile, readdir, writeFile } from 'node:fs/promises';
import { parseCSV } from './data.js';

const read = file => readFile(new URL(file, import.meta.url), 'utf8');
const csvFiles = (await readdir(new URL('.', import.meta.url))).filter(file => file.toLowerCase().endsWith('.csv'));
if (csvFiles.length !== 1) throw new Error(`Expected exactly one CSV file in the project folder; found ${csvFiles.length}.`);
const [template, styles, theme, helpers, app, csv] = await Promise.all([
  'index.template.html', 'styles.css', 'theme.js', 'data.js', 'app.js',
  csvFiles[0],
].map(read));

// Escape HTML delimiters so source values cannot terminate the data script.
const { headers, records } = parseCSV(csv);
const data = JSON.stringify({ headers, rows: records.map(record => headers.map(header => record[header])) }).replace(/</g, '\\u003c');
const script = `${helpers.replace(/^export /gm, '')}\n${app}`;
const safeScript = value => value.replace(/<\/script/gi, '<\\/script');
const html = template
  .replace('/* INLINE_THEME */', () => safeScript(theme))
  .replace('/* INLINE_STYLES */', () => styles)
  .replace('/* INLINE_DATA */', () => data)
  .replace('/* INLINE_APP */', () => safeScript(script));

await writeFile(new URL('index.html', import.meta.url), html);
console.log('Built index.html. Open it directly in your browser; no server needed.');
