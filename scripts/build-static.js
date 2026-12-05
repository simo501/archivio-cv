import { readFile, readdir, writeFile } from 'node:fs/promises';
import { parseCSV, sourceFilenames } from '../src/data.js';
import { indexPDFLinks, compactPDFLinks } from './pdf-links.js';

const projectRoot = new URL('../', import.meta.url);
const read = file => readFile(new URL(file, projectRoot), 'utf8');
const csvFiles = (await readdir(new URL('data/', projectRoot))).filter(file => file.toLowerCase().endsWith('.csv'));
if (csvFiles.length !== 1) throw new Error(`Expected exactly one CSV file in data/; found ${csvFiles.length}.`);
const [template, styles, theme, helpers, app, csv] = await Promise.all([
  'src/index.template.html', 'src/styles.css', 'src/theme.js', 'src/data.js', 'src/app.js',
  `data/${csvFiles[0]}`,
].map(read));

// Escape HTML delimiters so source values cannot terminate the data script.
const { headers, records } = parseCSV(csv);
const pdfIndex = indexPDFLinks(await read('data/cv_links.txt'));
const filenames = [...new Set(records.flatMap(sourceFilenames))];
const urls = filenames.filter(filename => pdfIndex.has(filename)).map(filename => pdfIndex.get(filename));
const pdfs = compactPDFLinks([...new Set(urls)]);
const data = JSON.stringify({ headers, rows: records.map(record => headers.map(header => record[header])), pdfs }).replace(/</g, '\\u003c');
const script = `${helpers.replace(/^export /gm, '')}\n${app}`;
const safeScript = value => value.replace(/<\/script/gi, '<\\/script');
const html = template
  .replace('/* INLINE_THEME */', () => safeScript(theme))
  .replace('/* INLINE_STYLES */', () => styles)
  .replace('/* INLINE_DATA */', () => data)
  .replace('/* INLINE_APP */', () => safeScript(script));

await writeFile(new URL('index.html', projectRoot), html);
console.log('Built index.html. Open it directly in your browser; no server needed.');
console.log(`Matched PDF links for ${urls.length}/${filenames.length} source files.`);
