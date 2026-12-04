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
  if (!headers?.includes('persona')) throw new Error('Colonna persona non trovata.');
  return { headers, records: rows.map(values => {
    if (values.length !== headers.length) throw new Error('Numero di colonne CSV non valido.');
    return Object.fromEntries(headers.map((header, i) => [header, values[i]]));
  }) };
}

export function normalize(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('it').trim();
}

export function groupPeople(records) {
  const groups = new Map();
  for (const record of records) {
    const name = record.persona;
    if (!groups.has(name)) groups.set(name, { name, records: [], search: normalize(name) });
    groups.get(name).records.push(record);
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, 'it'));
}
