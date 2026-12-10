const PAGE_SIZE = 50;
const app = document.getElementById('app');
const number = new Intl.NumberFormat('it-IT');
let people = [], headers = [], recordCount = 0;
let pdfLinks = new Map();
let statistics;
let archiveLoaded = false;
let archiveLoading = false;
let query = '', initial = '', surnameInitial = '', recordFilter = '', page = 1, listScroll = 0;

const labels = {
  persona: 'Persona', filename: 'Nome del file',
  university: 'Istituto / Università', degree_type: 'Tipo di titolo',
  field_of_study: 'Ambito di studio', graduation_year: 'Anno di conseguimento',
  status: 'Stato', evidence: 'Evidenza nel CV', source_files: 'File di origine',
  institution_raw: 'Istituto nel CV', study_city: 'Città di studio',
  institution_resolution: 'Identificazione dell’istituto', institution_evidence: 'Evidenza sull’istituto',
  graduation_grade: 'Voto di conseguimento', grade_evidence: 'Evidenza sul voto',
};
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const countLabel = count => `${number.format(count)} record`;

function matchesRecordCount(person, filter = recordFilter) {
  const count = person.educationRecords.length;
  return filter === '' || (filter === '5+' ? count >= 5 : count === Number(filter));
}

function openRandomProfile(excludedName) {
  const candidates = people.filter(person => person.name !== excludedName);
  if (!candidates.length) return;
  const person = candidates[Math.floor(Math.random() * candidates.length)];
  location.hash = `#persona/${encodeURIComponent(person.name)}`;
}

function renderHome() {
  document.title = 'ArchivioCV · Persone e percorsi';
  app.innerHTML = `
    <section class="intro" aria-labelledby="page-title">
      <div><p class="eyebrow">L’ARCHIVIO</p><h1 id="page-title">Persone e percorsi.</h1>
      <p class="intro-copy">Esplora i profili e consulta i titoli di studio riportati nei curriculum.</p></div>
      <div class="archive-totals"><div><strong>${number.format(people.length)}</strong><span>persone</span></div><div><strong>${number.format(recordCount)}</strong><span>record nell’archivio</span></div></div>
    </section>
    <section class="directory" aria-label="Elenco delle persone">
      <div class="search-panel"><label for="search">Cerca una persona</label>
      <div class="search-input"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg>
      <input id="search" type="search" placeholder="Scrivi un nome o un cognome…" autocomplete="off" value="${escape(query)}" aria-describedby="search-hint"><button id="clear-search" type="button" ${query ? '' : 'hidden'}>Cancella</button></div>
      <div class="search-actions"><p id="search-hint">Seleziona un nome per consultare la scheda completa.</p>
      <button id="feeling-lucky" type="button" title="Apri un profilo casuale dall’intero archivio" ${people.length ? '' : 'disabled'}>Mi sento fortunato</button></div></div>
      <div class="list-heading"><h2>Indice delle persone</h2><span id="result-count" role="status" aria-live="polite"></span></div>
      <div class="directory-tools"><div class="record-filter" role="group" aria-label="Filtra per numero di record di studio">
      <span class="filter-label">Numero di record</span><div class="letter-buttons">${['', '0', '1', '2', '3', '4', '5+'].map(value => `<button type="button" data-record-count="${value}" aria-pressed="${recordFilter === value}">${value === '' ? 'Tutti' : value === '5+' ? '5 o più' : value}</button>`).join('')}</div></div>
      <div class="letter-filter" role="group" aria-label="Filtra per iniziale del nome">
      <span class="filter-label">Iniziale del nome</span><div class="letter-buttons">${['', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(letter => `<button type="button" data-filter="name" data-letter="${letter}" aria-pressed="${initial === letter}">${letter || 'Tutte'}</button>`).join('')}</div></div>
      <div class="letter-filter" role="group" aria-label="Filtra per iniziale del cognome" aria-describedby="surname-hint">
      <span class="filter-label">Iniziale del cognome</span><div class="letter-buttons">${['', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(letter => `<button type="button" data-filter="surname" data-letter="${letter}" aria-pressed="${surnameInitial === letter}">${letter || 'Tutte'}</button>`).join('')}</div>
      <p id="surname-hint" class="filter-hint">Il cognome è ricavato dal nome completo: alcuni cognomi composti potrebbero essere indicizzati sotto l’ultima parola.</p></div>
      <div id="page-slider"></div></div>
      <div class="column-heading"><span>Nome e cognome</span><span>Record</span></div>
      <div id="results"></div><nav id="pagination" aria-label="Pagine dell’elenco"></nav>
    </section>`;
  document.getElementById('search').addEventListener('input', event => {
    query = event.target.value; page = 1;
    document.getElementById('clear-search').hidden = !query;
    renderResults();
  });
  document.getElementById('clear-search').addEventListener('click', () => {
    query = ''; page = 1;
    document.getElementById('search').value = '';
    document.getElementById('clear-search').hidden = true;
    renderResults(); document.getElementById('search').focus();
  });
  document.getElementById('feeling-lucky').addEventListener('click', () => {
    listScroll = window.scrollY;
    openRandomProfile();
  });
  document.querySelectorAll('[data-record-count]').forEach(button => button.addEventListener('click', () => {
    recordFilter = button.dataset.recordCount;
    page = 1;
    renderResults();
  }));
  document.querySelectorAll('[data-letter]').forEach(button => button.addEventListener('click', () => {
    if (button.dataset.filter === 'surname') surnameInitial = button.dataset.letter;
    else initial = button.dataset.letter;
    page = 1;
    renderResults();
  }));
  renderResults();
}

function renderBars(items, emptyMessage = 'Nessun dato disponibile') {
  if (!items.length) return `<p class="stats-empty">${emptyMessage}</p>`;
  const maximum = Math.max(...items.map(item => item.count), 1);
  return `<ol class="stats-bars">${items.map(item => {
    const width = Math.max(2, item.count / maximum * 100);
    return `<li><div class="stats-bar-label"><span>${escape(item.label)}</span><strong>${number.format(item.count)}</strong></div><div class="stats-bar-track" aria-hidden="true"><span style="width:${width}%"></span></div></li>`;
  }).join('')}</ol>`;
}

function renderStatSection(title, subtitle, items, emptyMessage) {
  return `<section class="stats-section"><div class="stats-section-heading"><div><h2>${title}</h2><p>${subtitle}</p></div></div>${renderBars(items, emptyMessage)}</section>`;
}

function renderStatistics() {
  const { summary, highSchool, quality } = statistics;
  app.setAttribute('aria-busy', 'false');
  document.title = 'Statistiche · ArchivioCV';
  const summaryCards = [
    ['Persone', summary.people],
    ['Record di studio', summary.educationRecords],
    ['Con laurea completata', summary.degreePeople],
    ['Senza laurea completata', summary.withoutDegree],
    ['Senza dati di studio', summary.noEducationData],
    ['Con altri titoli universitari', summary.otherUniversityTitles],
  ];
  const schoolHighlights = [
    { label: 'Liceo classico', count: highSchool.classical },
    { label: 'Liceo scientifico', count: highSchool.scientific },
    { label: 'Classico senza laurea completata', count: highSchool.nonGraduatesClassical },
    { label: 'Scientifico senza laurea completata', count: highSchool.nonGraduatesScientific },
  ];
  const resolutionLabels = { explicit: 'Istituto esplicito nel CV', resolved: 'Istituto identificato', ambiguous: 'Identificazione ambigua' };
  const statusLabels = { COMPLETED: 'Completato', ONGOING: 'In corso', INCOMPLETE: 'Incompleto', UNKNOWN: 'Non specificato' };
  const resolution = quality.institutionResolution.map(item => ({ ...item, label: resolutionLabels[item.label] || item.label }));
  const statuses = quality.status.map(item => ({ ...item, label: statusLabels[item.label] || item.label }));
  app.innerHTML = `
    <nav class="breadcrumb" aria-label="Percorso"><a href="#">Tutte le persone</a><span aria-hidden="true">/</span><span>Statistiche</span></nav>
    <section class="statistics-page" aria-labelledby="page-title">
      <header class="statistics-intro"><p class="eyebrow">L’ARCHIVIO · DATI IN SINTESI</p><h1 id="page-title">Statistiche</h1><p>Una panoramica sui titoli e sui percorsi scolastici registrati nel dataset corrente.</p></header>
      <div class="stats-summary" aria-label="Numeri principali">${summaryCards.map(([label, count]) => `<article class="stats-card"><strong>${number.format(count)}</strong><span>${label}</span></article>`).join('')}</div>
      <p class="stats-method">Le persone sono contate una sola volta in ogni categoria. “Laurea completata” richiede un tipo di titolo LAUREA_* e lo stato COMPLETED nel CSV; gli stati in corso o non specificati non sono conteggiati come lauree conseguite. Le barre confrontano i valori all’interno della stessa sezione.</p>
      <div class="stats-grid">
        <section class="stats-section stats-feature" aria-labelledby="schools-title"><div class="stats-section-heading"><div><h2 id="schools-title">Scuola superiore</h2><p>Persone con un record di liceo classico o scientifico.</p></div></div>${renderBars(schoolHighlights)}</section>
        ${renderStatSection('Titoli registrati', 'Numero di record per tipo di titolo, come classificato nel CSV.', statistics.degreesByType)}
        ${renderStatSection('Aree di studio più frequenti', 'Persone con almeno un record di laurea completata nell’area indicata da `field_of_study`.', statistics.fields)}
        ${renderStatSection('Indirizzi delle scuole superiori', 'Persone per indirizzo riportato in `field_of_study` nei record di liceo o diploma.', highSchool.fields)}
        ${renderStatSection('Istituti universitari più ricorrenti', 'Persone associate a ciascun istituto nei record di laurea completata.', statistics.institutions, 'Non ci sono istituti con più di un profilo associato.')}
        ${renderStatSection('Scuole superiori più ricorrenti', 'Persone associate a ciascuna scuola nei record di liceo o diploma.', highSchool.institutions, 'Non ci sono scuole con più di un profilo associato.')}
        ${renderStatSection('Record per persona', 'Distribuzione delle persone in base al numero di titoli registrati.', statistics.multipleRecords)}
        ${renderStatSection('Titoli per decennio', 'Record con un anno di conseguimento nel formato a quattro cifre.', statistics.decades, 'Il CSV non contiene anni di conseguimento riconoscibili.')}
        <section class="stats-section"><div class="stats-section-heading"><div><h2>Completezza dei dati</h2><p>Campi e stati presenti nei record di studio.</p></div></div><div class="stats-quality"><div><strong>${number.format(quality.peopleWithGrade)}</strong><span>persone con un voto riportato</span></div><div><strong>${number.format(quality.peopleWithHonors)}</strong><span>persone con lode riportata</span></div><div><strong>${number.format(quality.recordsWithoutYear)}</strong><span>record senza anno riconoscibile</span></div></div><h3>Stato del titolo</h3>${renderBars(statuses)}<h3>Identificazione dell’istituto</h3>${renderBars(resolution)}</section>
      </div>
      <a class="back-link" href="#">Torna all’elenco delle persone</a>
    </section>`;
}

function goToPage(nextPage) {
  page = nextPage;
  renderResults();
  document.querySelector('.list-heading').scrollIntoView({ block: 'start' });
  document.querySelector('.person-row')?.focus({ preventScroll: true });
}

function renderResults({ keepSlider = false } = {}) {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const searchResults = people.filter(person => terms.every(term => person.search.includes(term)));
  const countResults = searchResults.filter(person => matchesRecordCount(person));
  const matchesName = person => !initial || person.search.startsWith(initial.toLowerCase());
  const matchesSurname = person => !surnameInitial || person.surname.startsWith(surnameInitial.toLowerCase());
  const filtered = countResults.filter(person => matchesName(person) && matchesSurname(person));
  document.querySelectorAll('[data-letter]').forEach(button => {
    const letter = button.dataset.letter;
    const isSurname = button.dataset.filter === 'surname';
    const active = isSurname ? surnameInitial : initial;
    const available = countResults.filter(isSurname ? matchesName : matchesSurname);
    button.setAttribute('aria-pressed', String(letter === active));
    button.disabled = !!letter && letter !== active && !available.some(person => (isSurname ? person.surname : person.search).startsWith(letter.toLowerCase()));
  });
  const countOptions = searchResults.filter(person => matchesName(person) && matchesSurname(person));
  document.querySelectorAll('[data-record-count]').forEach(button => {
    const value = button.dataset.recordCount;
    button.setAttribute('aria-pressed', String(recordFilter === value));
    button.disabled = value !== '' && value !== recordFilter && !countOptions.some(person => matchesRecordCount(person, value));
  });
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  page = Math.min(page, pages);
  const start = (page - 1) * PAGE_SIZE;
  document.getElementById('result-count').textContent = `${number.format(filtered.length)} ${filtered.length === 1 ? 'persona' : 'persone'}${query ? (filtered.length === 1 ? ' trovata' : ' trovate') : ''}${initial ? ` · Nome: ${initial}` : ''}${surnameInitial ? ` · Cognome: ${surnameInitial}` : ''}${recordFilter !== '' ? ` · Record: ${recordFilter === '5+' ? '5 o più' : recordFilter}` : ''}`;
  document.getElementById('results').innerHTML = filtered.length
    ? `<ul class="people-list">${filtered.slice(start, start + PAGE_SIZE).map(person => `<li><a class="person-row" href="#persona/${encodeURIComponent(person.name)}"><span class="person-name">${escape(person.name)}</span><span class="record-count">${countLabel(person.educationRecords.length)}</span></a></li>`).join('')}</ul>`
    : `<div class="empty-state"><h3>Nessuna persona trovata</h3><p>Modifica la ricerca o i filtri. Seleziona “Tutti” per rimuovere il filtro sul numero di record e “Tutte” per rimuovere un filtro sulle iniziali.</p></div>`;
  const pageJump = suffix => `<form class="page-jump"><label for="jump-${suffix}">Vai a pagina</label><input id="jump-${suffix}" name="page" type="number" inputmode="numeric" min="1" max="${pages}" step="1" value="${page}" required aria-describedby="pages-${suffix}"><span id="pages-${suffix}">di ${pages}</span><button type="submit">Vai</button></form>`;
  if (!keepSlider) {
    document.getElementById('page-slider').innerHTML = filtered.length ? `<div class="page-slider"><div class="slider-heading"><label for="page-range">Sfoglia le pagine</label><output id="page-range-value" for="page-range">Pagina ${page} di ${pages}</output></div><div class="slider-controls"><button id="slider-previous" type="button" aria-label="Pagina precedente">−</button><input id="page-range" type="range" min="1" max="${pages}" step="1" value="${page}" aria-describedby="page-range-hint" ${pages === 1 ? 'disabled' : ''}><button id="slider-next" type="button" aria-label="Pagina successiva">+</button></div><p id="page-range-hint">Uno scatto per pagina. Usa − e + per spostarti di una pagina.</p></div>` : '';
    if (filtered.length) {
      const slider = document.getElementById('page-range');
      const selectPage = nextPage => {
        page = Math.max(1, Math.min(pages, nextPage));
        slider.value = page;
        // Keep the range element alive so dragging and keyboard focus aren't interrupted.
        renderResults({ keepSlider: true });
      };
      slider.addEventListener('input', () => selectPage(Number(slider.value)));
      document.getElementById('slider-previous').addEventListener('click', () => selectPage(page - 1));
      document.getElementById('slider-next').addEventListener('click', () => selectPage(page + 1));
    }
  }
  if (filtered.length) {
    const slider = document.getElementById('page-range');
    document.getElementById('page-range-value').textContent = `Pagina ${page} di ${pages}`;
    slider.setAttribute('aria-valuetext', `Pagina ${page} di ${pages}`);
    slider.style.setProperty('--range-progress', `${pages > 1 ? (page - 1) / (pages - 1) * 100 : 0}%`);
    document.getElementById('slider-previous').disabled = page === 1;
    document.getElementById('slider-next').disabled = page === pages;
  }
  document.getElementById('pagination').innerHTML = filtered.length ? `<span>${number.format(start + 1)}–${number.format(Math.min(start + PAGE_SIZE, filtered.length))} di ${number.format(filtered.length)}</span><div class="page-controls"><button id="previous" ${page === 1 ? 'disabled' : ''}>Precedente</button><span>Pagina ${page} di ${pages}</span><button id="next" ${page === pages ? 'disabled' : ''}>Successiva</button></div>` : '';
  if (filtered.length) document.getElementById('pagination').insertAdjacentHTML('beforeend', pageJump('bottom'));
  document.querySelectorAll('.page-jump').forEach(form => form.addEventListener('submit', event => {
    event.preventDefault();
    const input = form.elements.namedItem('page');
    if (!form.reportValidity()) return;
    const nextPage = Number(input.value);
    if (Number.isInteger(nextPage) && nextPage >= 1 && nextPage <= pages) goToPage(nextPage);
  }));
  for (const [id, delta] of [['previous', -1], ['next', 1]]) {
    document.getElementById(id)?.addEventListener('click', () => {
      goToPage(page + delta);
    });
  }
  document.querySelectorAll('.person-row').forEach(link => link.addEventListener('click', () => { listScroll = window.scrollY; }));
}

function renderSourceValue(record, key) {
  const value = record[key];
  if (!value) return 'Non presente nel CSV';
  if (!['filename', 'source_files'].includes(key)) return escape(value);
  return value.split(/(\s*\|\s*)/).map(part => {
    const url = pdfLinks.get(part.trim());
    return url ? `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer" title="Apri il PDF originale in una nuova scheda">${escape(part)}</a>` : escape(part);
  }).join('');
}

function renderPDFs(person) {
  const filenames = [...new Set(person.records.flatMap(sourceFilenames))];
  const documents = filenames.filter(filename => pdfLinks.has(filename));
  const missing = filenames.length - documents.length;
  return `<section class="pdf-section" aria-labelledby="pdf-title"><div class="detail-section-heading"><h2 id="pdf-title">Curriculum vitae originali</h2><span>${documents.length} PDF</span></div>
    ${documents.length ? `<p class="pdf-hint">Apri il curriculum originale in una nuova scheda.</p><ul class="pdf-list">${documents.map(filename => `<li><a href="${escape(pdfLinks.get(filename))}" target="_blank" rel="noopener noreferrer">${escape(filename.replace(/\.txt$/i, '.pdf'))}</a><span>PDF</span></li>`).join('')}</ul>` : '<p class="pdf-hint">Nessun link PDF disponibile per questi file di origine.</p>'}
    ${missing && documents.length ? `<p class="pdf-hint">${missing} ${missing === 1 ? 'file di origine senza link PDF disponibile' : 'file di origine senza link PDF disponibili'}.</p>` : ''}</section>`;
}

function renderDetail(name) {
  const person = people.find(person => person.name === name);
  if (!person) {
    app.innerHTML = '<div class="empty-state"><h1>Persona non trovata</h1><p>Questa scheda non è presente nell’archivio.</p><a href="#">Torna all’elenco</a></div>';
    return;
  }
  document.title = `${person.name} · ArchivioCV`;
  app.innerHTML = `<nav class="breadcrumb" aria-label="Percorso"><a href="#">Tutte le persone</a><span aria-hidden="true">/</span><span>Scheda personale</span></nav>
    <div class="profile-actions"><button id="profile-feeling-lucky" type="button" title="Apri un altro profilo casuale dall’intero archivio" ${people.length < 2 ? 'disabled' : ''}>Mi sento fortunato</button></div>
    <section class="detail-intro"><p class="eyebrow">SCHEDA PERSONALE</p><h1>${escape(person.name)}</h1><p>${countLabel(person.educationRecords.length)} associati a questa persona. Tutti i campi sono riportati come nel CSV originale.</p></section>
    ${renderPDFs(person)}
    <div class="detail-section-heading"><h2>Dati del curriculum</h2><span>${person.educationRecords.length ? headers.length + ' campi per record' : '0 record'}</span></div>
    ${person.educationRecords.map((record, index) => `<details class="record" ${person.educationRecords.length === 1 ? 'open' : ''}><summary class="record-header"><div class="record-summary-text"><h3>Record ${index + 1}</h3><span class="record-summary-context">${escape([record.field_of_study, record.university || record.institution_raw, record.study_city].filter(Boolean).join(' · '))}</span></div><span class="record-summary-type">${escape(record.degree_type || 'Titolo non specificato')}</span><span class="record-toggle" aria-hidden="true"></span></summary><dl class="fields">${headers.map(key => `<div class="field ${['evidence', 'institution_evidence', 'grade_evidence', 'filename', 'source_files'].includes(key) ? 'wide' : ''}"><dt>${escape(labels[key] || key)}<span class="field-key">${escape(key)}</span></dt><dd class="${record[key] ? '' : 'missing'}">${renderSourceValue(record, key)}</dd></div>`).join('')}</dl></details>`).join('')}
    ${person.educationRecords.length ? '' : '<p class="empty-state">Nessun titolo di studio registrato nel dataset.</p>'}
    <a class="back-link" href="#">Torna all’elenco delle persone</a>`;
  document.getElementById('profile-feeling-lucky').addEventListener('click', () => openRandomProfile(person.name));
}

function route(focus = false) {
  if (location.hash === '#statistiche') {
    renderStatistics(); window.scrollTo(0, 0);
  } else if (!archiveLoaded) {
    app.innerHTML = '<p class="loading" role="status">Caricamento dell’archivio…</p>';
    if (!archiveLoading) load();
  } else if (location.hash.startsWith('#persona/')) {
    let name;
    try { name = decodeURIComponent(location.hash.slice(9)); } catch { name = ''; }
    renderDetail(name); window.scrollTo(0, 0);
  } else { renderHome(); requestAnimationFrame(() => window.scrollTo(0, listScroll)); }
  if (focus) document.getElementById('main').focus({ preventScroll: true });
}

async function load() {
  if (archiveLoading || archiveLoaded) return;
  archiveLoading = true;
  app.setAttribute('aria-busy', 'true');
  try {
    if (typeof DecompressionStream !== 'function') {
      app.innerHTML = '<div class="empty-state"><h1>Browser da aggiornare</h1><p>Per aprire questo archivio serve un browser aggiornato che supporti i dati compressi.</p></div>';
      return;
    }
    const encoded = document.getElementById('archive-data').textContent.trim();
    const compressed = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
    const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
    const data = await new Response(stream).json();
    pdfLinks = new Map(data.pdfs.paths.map(path => {
      const url = data.pdfs.base + path;
      const filename = decodeURIComponent(new URL(url).pathname.split('/').pop()).replace(/\.pdf$/i, '.txt');
      return [filename, url];
    }));
    headers = data.headers.filter(header => header !== 'pdf_diversi');
    const records = data.rows.map(row => Object.fromEntries(data.headers.map((header, index) => [header, row[index]])));
    people = groupPeople(records);
    recordCount = people.reduce((total, person) => total + person.educationRecords.length, 0);
    archiveLoaded = true;
    route();
  } catch (error) {
    console.error('Impossibile caricare il CSV:', error);
    app.innerHTML = '<div class="empty-state"><h1>Archivio non disponibile</h1><p>Non è stato possibile leggere i dati incorporati. Rigenera index.html dal file CSV originale.</p><button id="retry">Riprova</button></div>';
    document.getElementById('retry').addEventListener('click', load);
  } finally { archiveLoading = false; app.setAttribute('aria-busy', 'false'); }
}
window.addEventListener('hashchange', () => route(true));
statistics = JSON.parse(document.getElementById('statistics-data').textContent);
route();
