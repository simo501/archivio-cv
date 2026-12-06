// Handles quoted commas, escaped quotes, CRLF, and multiline CSV fields.
export function parseCSV(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (char === ',' && !quoted) {
      row.push(field); field = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      if (row.some(value => value !== '')) rows.push(row);
      row = []; field = '';
    } else field += char;
  }
  if (quoted) throw new Error('Campo CSV non chiuso.');
  row.push(field);
  if (row.some(value => value !== '')) rows.push(row);
  const headers = rows.shift();
  if (!headers?.includes('persona') && !headers?.includes('filename')) throw new Error('Colonna persona o filename non trovata.');
  return { headers, records: rows.map(values => {
    if (values.length !== headers.length) throw new Error('Numero di colonne CSV non valido.');
    return Object.fromEntries(headers.map((header, i) => [header, values[i]]));
  }) };
}

export function normalize(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('it').trim();
}

export function sourceFilenames(record) {
  return [...new Set([record.filename || '', record.source_files || ''].flatMap(value => value.split('|')).map(value => value.trim()).filter(Boolean))];
}

export function personName(record) {
  if (record.persona?.trim()) return record.persona;
  const filename = record.filename?.trim().split('/').pop() || '';
  const match = filename.match(/^(?:\d+_)+(.+)_\d{8}_cv\.(?:txt|pdf)$/i);
  if (!match) throw new Error(`Impossibile ricavare il nome dal file: ${filename || '(vuoto)'}`);
  return match[1].split('_').filter(Boolean).map(word => word.charAt(0).toLocaleUpperCase('it') + word.slice(1)).join(' ');
}

// The CSV has full names only. Use the final word and adjacent surname particles.
// Other compound surnames cannot be identified reliably without separate fields.
export function inferSurname(fullName) {
  const words = fullName.trim().split(/\s+/);
  if (words.length < 2) return '';
  const particles = new Set(['d', 'da', 'dal', 'dalla', 'dalle', 'de', 'degli', 'dei', 'del', 'della', 'delle', 'di', 'do', 'dos', 'du', 'la', 'le', 'lo', 'van', 'von', 'den', 'der']);
  let start = words.length - 1;
  while (start > 1 && particles.has(normalize(words[start - 1]).replace(/['’]$/, ''))) start--;
  return words.slice(start).join(' ');
}

export function groupPeople(records) {
  const groups = new Map();
  for (const record of records) {
    const name = personName(record);
    if (!groups.has(name)) groups.set(name, { name, records: [], educationRecords: [], search: normalize(name), surname: normalize(inferSurname(name)) });
    const person = groups.get(name);
    person.records.push(record);
    if (hasEducationData(record)) person.educationRecords.push(record);
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, 'it'));
}

export function hasEducationData(record) {
  return ['university', 'institution_raw', 'study_city', 'institution_evidence', 'degree_type', 'field_of_study', 'graduation_year', 'graduation_grade', 'grade_evidence', 'evidence']
    .some(field => (record[field] || '').trim() !== '');
}
