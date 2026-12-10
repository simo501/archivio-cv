import { readFile, readdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { parseCSV, sourceFilenames, groupPeople } from '../src/data.js';
import { indexPDFLinks, compactPDFLinks } from './pdf-links.js';
import { computeStatistics, parseElectedCandidates } from './statistics.js';

const projectRoot = new URL('../', import.meta.url);
const read = file => readFile(new URL(file, projectRoot), 'utf8');
const dataFiles = await readdir(new URL('data/', projectRoot));
const electedFiles = dataFiles.filter(file => /^eletti.*politiche.*2022.*\.csv$/i.test(file));
if (electedFiles.length > 1) throw new Error(`Expected at most one election results CSV; found ${electedFiles.length}.`);
const csvFiles = dataFiles.filter(file => file.toLowerCase().endsWith('.csv') && !electedFiles.includes(file));
if (csvFiles.length !== 1) throw new Error(`Expected exactly one CSV file in data/; found ${csvFiles.length}.`);
const linkFiles = dataFiles.filter(file => /^cv_links.*\.txt$/i.test(file));
if (linkFiles.length !== 1) throw new Error(`Expected exactly one cv_links*.txt file in data/; found ${linkFiles.length}.`);
const [template, styles, theme, helpers, app, csv] = await Promise.all([
  'src/index.template.html', 'src/styles.css', 'src/theme.js', 'src/data.js', 'src/app.js',
  `data/${csvFiles[0]}`,
].map(read));

const { headers, records } = parseCSV(csv);
// Validate that every row can be assigned to a person before publishing the archive.
const people = groupPeople(records);
const electedCandidates = electedFiles.length ? parseElectedCandidates(await read(`data/${electedFiles[0]}`)) : [];
const calculatedStatistics = computeStatistics(records, people, electedCandidates);
const { filterProfiles, ...statistics } = calculatedStatistics;
const pdfIndex = indexPDFLinks(await read(`data/${linkFiles[0]}`), linkFiles[0]);
const filenames = [...new Set(records.flatMap(sourceFilenames))];
const urls = filenames.filter(filename => pdfIndex.has(filename)).map(filename => pdfIndex.get(filename));
const pdfs = compactPDFLinks([...new Set(urls)]);
// Base64 keeps the compressed bytes safe inside the HTML data script.
const json = JSON.stringify({ headers, rows: records.map(record => headers.map(header => record[header])), pdfs });
const data = gzipSync(json, { level: 9 }).toString('base64');
const filtersJson = JSON.stringify(filterProfiles);
const filtersData = gzipSync(filtersJson, { level: 9 }).toString('base64');
const script = `${helpers.replace(/^export /gm, '')}\n${app}`;
const safeScript = value => value.replace(/<\/script/gi, '<\\/script');
const html = template
  .replace('/* INLINE_THEME */', () => safeScript(theme))
  .replace('/* INLINE_STYLES */', () => styles)
  .replace('/* INLINE_STATS */', () => safeScript(JSON.stringify(statistics)))
  .replace('/* INLINE_FILTERS */', () => filtersData)
  .replace('/* INLINE_DATA */', () => data)
  .replace('/* INLINE_APP */', () => safeScript(script));

await writeFile(new URL('index.html', projectRoot), html);
console.log('Built index.html. Open it directly in your browser; no server needed.');
console.log(`Matched PDF links for ${urls.length}/${filenames.length} source files.`);
console.log(`Read PDF URLs from ${linkFiles[0]}.`);
console.log(`Loaded ${records.length} records for ${people.length} people from ${csvFiles[0]}.`);
console.log(`Embedded data: ${Buffer.byteLength(json)} bytes → ${data.length} bytes (gzip + Base64).`);
console.log(`Precomputed statistics: ${statistics.summary.educationRecords} education records, ${statistics.summary.degreePeople} people with a degree record.`);
if (electedFiles.length) console.log(`Matched ${statistics.election.matchedProfiles}/${statistics.election.electedListCount} listed elected people to candidate profiles from ${electedFiles[0]}.`);
console.log(`University labels: ${statistics.universityAudit.sourceVariants} source variants → ${statistics.universityAudit.normalizedNames} normalized names, ${statistics.universityAudit.matchedMURNames} matched to the MUR reference list.`);
console.log(`Embedded filter profiles: ${Buffer.byteLength(filtersJson)} bytes → ${filtersData.length} bytes (gzip + Base64).`);
