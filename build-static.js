import { readFile, writeFile } from 'node:fs/promises';
import { parseCSV } from './data.js';

const read = file => readFile(new URL(file, import.meta.url), 'utf8');
const [template, styles, theme, helpers, app, csv] = await Promise.all([
  'index.template.html', 'styles.css', 'theme.js', 'data.js', 'app.js',
  'cv_con_licei_master_senza_duplicati.csv',
].map(read));

// Escape HTML delimiters so source values cannot terminate the data script.
const data = JSON.stringify(parseCSV(csv)).replace(/</g, '\\u003c');
const script = `${helpers.replace(/^export /gm, '')}\n${app}`;
const safeScript = value => value.replace(/<\/script/gi, '<\\/script');
const html = template
  .replace('/* INLINE_THEME */', () => safeScript(theme))
  .replace('/* INLINE_STYLES */', () => styles)
  .replace('/* INLINE_DATA */', () => data)
  .replace('/* INLINE_APP */', () => safeScript(script));

await writeFile(new URL('index.html', import.meta.url), html);
console.log('Built index.html. Open it directly in your browser; no server needed.');
