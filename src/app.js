const PAGE_SIZE = 50;
const app = document.getElementById('app');
const number = new Intl.NumberFormat('it-IT');
let people = [], headers = [], recordCount = 0;
let pdfLinks = new Map();
let statistics;
let archiveLoaded = false;
let archiveLoading = false;
let filterProfiles = null;
let electedProfileNames = new Set();
let appliedProfileNames = null;
let appliedFilterSelection = null;
let appliedFilterDescription = '';
let schoolView = 'all';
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
      <div class="search-action-buttons"><button id="home-open-filter" class="stats-filter-open" type="button">Filtra per percorso</button><button id="feeling-lucky" type="button" title="Apri un profilo casuale dall’intero archivio" ${people.length ? '' : 'disabled'}>Mi sento fortunato</button></div></div></div>
      <div id="applied-filter-bar" class="applied-filter-bar" ${appliedProfileNames ? '' : 'hidden'}><span id="applied-filter-description">${escape(appliedFilterDescription)}</span><div><button id="edit-applied-filter" type="button">Modifica</button><button id="clear-applied-filter" type="button">Rimuovi filtro</button></div></div>
      <div class="list-heading"><h2 id="directory-list-title">${appliedProfileNames ? 'Candidati filtrati' : 'Indice delle persone'}</h2><span id="result-count" role="status" aria-live="polite"></span></div>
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
  document.getElementById('home-open-filter').addEventListener('click', () => openStatisticsFilter(appliedFilterSelection || {}));
  document.getElementById('edit-applied-filter')?.addEventListener('click', () => openStatisticsFilter(appliedFilterSelection || {}));
  document.getElementById('clear-applied-filter')?.addEventListener('click', () => {
    appliedProfileNames = null;
    appliedFilterSelection = null;
    appliedFilterDescription = '';
    page = 1;
    renderHome();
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
  app.insertAdjacentHTML('beforeend', filterDialogMarkup());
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

function renderRateRows(items) {
  if (!items.length) return '<p class="stats-empty">Nessun dato disponibile</p>';
  const percentage = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1 });
  return `<div class="stats-rate-list">${items.map(item => {
    const rate = item.count ? item.elected / item.count * 100 : 0;
    return `<div class="stats-rate-row"><span class="stats-rate-name">${escape(item.label)}</span><span class="stats-rate-count">${number.format(item.elected)} eletti su ${number.format(item.count)} candidati</span><strong>${percentage.format(rate)}%</strong><span class="stats-rate-track" aria-hidden="true"><i style="width:${Math.min(100, rate)}%"></i></span></div>`;
  }).join('')}</div>`;
}

function renderSchoolRates(items) {
  if (!items.length) return '<p class="stats-empty">Nessun indirizzo di scuola superiore riconosciuto.</p>';
  const percentage = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1 });
  return `<div class="stats-rate-list">${items.map(item => {
    const rate = item.count ? item.elected / item.count * 100 : 0;
    return `<div class="stats-rate-row"><span class="stats-rate-name">${escape(item.label)}</span><span class="stats-rate-count">${number.format(item.elected)} eletti su ${number.format(item.count)} candidati</span><strong>${percentage.format(rate)}%</strong><span class="stats-rate-track" aria-hidden="true"><i style="width:${Math.min(100, rate)}%"></i></span></div>`;
  }).join('')}</div>`;
}

function renderSchoolArea() {
  const onlyView = schoolView === 'only';
  const header = `<div class="stats-section-heading"><div><h2 id="schools-title">Scuola superiore</h2><p>Indirizzi classificati dai dati riportati nei CV. Questa sezione riassume i dati per indirizzo.</p></div></div>
    <div class="stats-tabs" role="tablist" aria-label="Profili scolastici"><button id="school-all-tab" type="button" role="tab" aria-selected="${!onlyView}" data-school-tab="all">Tutti i profili scolastici</button><button id="school-only-tab" type="button" role="tab" aria-selected="${onlyView}" data-school-tab="only">Solo titoli scolastici <span>${number.format(statistics.highSchool.schoolOnly)}</span></button></div>`;
  if (!onlyView) {
    return `<section class="stats-section stats-school-section" aria-labelledby="schools-title">${header}<p class="stats-note">Percentuale calcolata come eletti associati a un profilo ÷ candidati nell’archivio con quell’indirizzo.</p>${renderSchoolRates(statistics.highSchool.categories)}</section>`;
  }
  const percentage = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1 });
  return `<section class="stats-section stats-school-section" aria-labelledby="schools-title">${header}<p class="stats-note">Profili con soli record di scuola superiore: ${number.format(statistics.highSchool.schoolOnly)} candidati, ${number.format(statistics.highSchool.schoolOnlyElected)} eletti (${statistics.highSchool.schoolOnly ? percentage.format(statistics.highSchool.schoolOnlyElected / statistics.highSchool.schoolOnly * 100) : '0'}%).</p>${renderSchoolRates(statistics.highSchool.schoolOnlyCategories)}</section>`;
}

function filterDialogMarkup() {
  return `<dialog id="stats-filter-dialog" class="stats-filter-dialog" aria-labelledby="filter-dialog-title">
    <div class="stats-filter-dialog-inner">
      <div class="stats-filter-heading"><div><p class="eyebrow">ESPLORA L’ARCHIVIO</p><h2 id="filter-dialog-title">Filtra i candidati</h2></div><button id="filter-close" class="stats-dialog-close" type="button" aria-label="Chiudi filtri">×</button></div>
      <p class="stats-filter-help">Nella stessa sezione basta corrispondere a una delle opzioni selezionate; le sezioni diverse devono corrispondere tutte. Area e anno si riferiscono allo stesso titolo di laurea. I risultati appariranno nell’indice delle persone.</p>
      <div class="stats-filter-columns">
        <section>
          <h3>Area della laurea completata</h3>
          <label class="stats-filter-search">Cerca un’area<input id="filter-field-search" type="search" placeholder="Es. Giurisprudenza" autocomplete="off"></label>
          <p class="stats-select-all-help">«Seleziona tutto» agisce sulle aree visibili dopo la ricerca.</p>
          <div id="filter-field-options" class="stats-checkbox-list"></div>
        </section>
        <section><h3>Anno della laurea</h3><div id="filter-year-options" class="stats-checkbox-list stats-checkbox-years"></div></section>
        <section><h3>Scuola superiore</h3><div id="filter-school-options" class="stats-checkbox-list"></div><label class="stats-checkbox-option stats-school-only-option"><input id="filter-school-only" type="checkbox"><span>Solo titoli di scuola superiore</span></label><label class="stats-checkbox-option stats-school-only-option"><input id="filter-only-elected" type="checkbox"><span>Solo eletti</span></label></section>
      </div>
      <div id="stats-filter-result" class="stats-filter-result" role="status" aria-live="polite"><span>Seleziona le caratteristiche e premi Applica al catalogo.</span></div>
      <div class="stats-filter-actions"><button id="filter-reset" type="button">Azzera filtri</button><div><button id="filter-calculate" class="stats-filter-open" type="button">Applica al catalogo</button><button id="filter-done" type="button">Chiudi</button></div></div>
    </div>
  </dialog>`;
}

function renderStatistics() {
  const { summary, highSchool, quality } = statistics;
  app.setAttribute('aria-busy', 'false');
  document.title = 'Statistiche · ArchivioCV';
  const summaryCards = [
    ['Candidati nell’archivio', summary.people],
    ['Record di studio', summary.educationRecords],
    ['Con laurea completata', summary.degreePeople],
    ['Senza laurea completata', summary.withoutDegree],
    ['Senza dati di studio', summary.noEducationData],
    ['Eletti nell’elenco esiti', statistics.election.electedListCount],
    ['Eletti con profilo trovato', summary.electedProfiles],
  ];
  const resolutionLabels = { explicit: 'Istituto esplicito nel CV', resolved: 'Istituto identificato', ambiguous: 'Identificazione ambigua' };
  const statusLabels = { COMPLETED: 'Completato', ONGOING: 'In corso', INCOMPLETE: 'Incompleto', UNKNOWN: 'Non specificato' };
  const resolution = quality.institutionResolution.map(item => ({ ...item, label: resolutionLabels[item.label] || item.label }));
  const statuses = quality.status.map(item => ({ ...item, label: statusLabels[item.label] || item.label }));
  app.innerHTML = `
    <nav class="breadcrumb" aria-label="Percorso"><a href="#">Tutte le persone</a><span aria-hidden="true">/</span><span>Statistiche</span></nav>
    <section class="statistics-page" aria-labelledby="page-title">
      <header class="statistics-intro"><div><p class="eyebrow">L’ARCHIVIO · DATI IN SINTESI</p><h1 id="page-title">Statistiche</h1><p>Confronta i profili dei candidati e gli esiti elettorali disponibili.</p></div></header>
      <div class="stats-summary" aria-label="Numeri principali">${summaryCards.map(([label, count]) => `<article class="stats-card"><strong>${number.format(count)}</strong><span>${label}</span></article>`).join('')}</div>
      <p class="stats-method">Laurea completata: tipo LAUREA_* e stato COMPLETED. Gli eletti vengono collegati per nome al file dei risultati; ${number.format(statistics.election.matchedProfiles)} su ${number.format(statistics.election.electedListCount)} trovano un profilo nell’archivio. I ${number.format(statistics.election.unmatchedCount)} nomi senza corrispondenza non entrano nelle percentuali.</p>
      <div class="stats-grid">
        ${renderSchoolArea()}
        <section class="stats-section stats-feature"><div class="stats-section-heading"><div><h2>Eletti per titolo di studio</h2><p>Eletti associati a un profilo sul totale dei candidati nell’archivio con quel titolo.</p></div></div>${renderRateRows(statistics.fieldRates)}</section>
        ${renderStatSection('Titoli registrati', 'Numero di record per tipo di titolo, come classificato nel CSV.', statistics.degreesByType)}
        ${renderStatSection('Istituti universitari più ricorrenti', `${number.format(statistics.universityAudit.sourceVariants)} varianti del CSV ricondotte a ${number.format(statistics.universityAudit.normalizedNames)} denominazioni; ${number.format(statistics.universityAudit.matchedMURNames)} abbinate ai riferimenti MUR. Conteggi per profili con laurea completata.`, statistics.institutions, 'Non ci sono istituti con più di un profilo associato.')}
        ${renderStatSection('Scuole superiori più ricorrenti', 'Persone associate a ciascuna scuola nei record di liceo o diploma.', highSchool.institutions, 'Non ci sono scuole con più di un profilo associato.')}
        ${renderStatSection('Record per persona', 'Distribuzione delle persone in base al numero di titoli registrati.', statistics.multipleRecords)}
        ${renderStatSection('Titoli per decennio', 'Record con un anno di conseguimento nel formato a quattro cifre.', statistics.decades, 'Il CSV non contiene anni di conseguimento riconoscibili.')}
        <section class="stats-section"><div class="stats-section-heading"><div><h2>Completezza dei dati</h2><p>Campi e stati presenti nei record di studio.</p></div></div><div class="stats-quality"><div><strong>${number.format(quality.peopleWithGrade)}</strong><span>persone con un voto riportato</span></div><div><strong>${number.format(quality.peopleWithHonors)}</strong><span>persone con lode riportata</span></div><div><strong>${number.format(quality.recordsWithoutYear)}</strong><span>record senza anno riconoscibile</span></div></div><h3>Stato del titolo</h3>${renderBars(statuses)}<h3>Identificazione dell’istituto</h3>${renderBars(resolution)}</section>
      </div>
      <p class="stats-method">Riferimento per le denominazioni universitarie: <a href="https://sir.mur.gov.it/index.php/index/enti" target="_blank" rel="noopener noreferrer">elenco MUR degli atenei</a>.</p>
      <a class="back-link" href="#">Torna all’elenco delle persone</a>
    </section>`;
  document.querySelectorAll('[data-school-tab]').forEach(button => button.addEventListener('click', () => {
    schoolView = button.dataset.schoolTab; renderStatistics();
  }));
}

function renderFilterChoices(preset = {}) {
  const fieldOptions = statistics.filterOptions.fields.map(({ key, label }) => `<label class="stats-checkbox-option stats-field-option"><input type="checkbox" name="degree-field" value="${escape(key)}"><span>${escape(label)}</span></label>`).join('');
  const yearOptions = statistics.filterOptions.years.map(({ key, count }) => `<label class="stats-checkbox-option"><input type="checkbox" name="degree-year" value="${escape(key)}"><span>${escape(key)} <small>${number.format(count)}</small></span></label>`).join('');
  const schoolOptions = statistics.filterOptions.schoolCategories.map(label => `<label class="stats-checkbox-option"><input type="checkbox" name="school-category" value="${escape(label)}"><span>${escape(label)}</span></label>`).join('');
  document.getElementById('filter-field-options').innerHTML = `<label class="stats-checkbox-option stats-select-all-option"><input id="filter-select-all-fields" type="checkbox"><span>Seleziona tutto</span></label>${fieldOptions || '<p class="stats-empty">Nessuna area di laurea disponibile.</p>'}`;
  document.getElementById('filter-year-options').innerHTML = yearOptions || '<p class="stats-empty">Nessun anno disponibile.</p>';
  document.getElementById('filter-school-options').innerHTML = schoolOptions || '<p class="stats-empty">Nessun indirizzo disponibile.</p>';
  for (const value of preset.fields || (preset.field ? [preset.field] : [])) {
    const field = [...document.querySelectorAll('input[name="degree-field"]')].find(input => input.value === value);
    if (field) field.checked = true;
  }
  for (const value of preset.schools || (preset.school ? [preset.school] : [])) {
    const school = [...document.querySelectorAll('input[name="school-category"]')].find(input => input.value === value);
    if (school) school.checked = true;
  }
  for (const value of preset.years || []) {
    const year = [...document.querySelectorAll('input[name="degree-year"]')].find(input => input.value === value);
    if (year) year.checked = true;
  }
  document.getElementById('filter-school-only').checked = Boolean(preset.schoolOnly);
  document.getElementById('filter-only-elected').checked = Boolean(preset.onlyElected);
  const selectAllFields = document.getElementById('filter-select-all-fields');
  const visibleFieldInputs = () => [...document.querySelectorAll('#filter-field-options .stats-field-option:not([hidden]) input')];
  const updateSelectAllState = () => {
    const visibleFields = visibleFieldInputs();
    const selectedCount = visibleFields.filter(input => input.checked).length;
    selectAllFields.disabled = visibleFields.length === 0;
    selectAllFields.checked = visibleFields.length > 0 && selectedCount === visibleFields.length;
    selectAllFields.indeterminate = selectedCount > 0 && selectedCount < visibleFields.length;
  };
  const search = document.getElementById('filter-field-search');
  search.value = '';
  search.oninput = () => {
    const term = normalize(search.value);
    document.querySelectorAll('#filter-field-options .stats-field-option').forEach(label => {
      label.hidden = term && !normalize(label.textContent).includes(term);
    });
    updateSelectAllState();
  };
  document.querySelectorAll('#stats-filter-dialog input[type="checkbox"]:not(#filter-select-all-fields)').forEach(input => input.addEventListener('change', () => {
    markFilterResultPending();
    if (input.name === 'degree-field') updateSelectAllState();
  }));
  selectAllFields.addEventListener('change', () => {
    visibleFieldInputs().forEach(input => { input.checked = selectAllFields.checked; });
    updateSelectAllState();
    markFilterResultPending();
  });
  updateSelectAllState();
  document.getElementById('filter-calculate').onclick = applyStatisticsFilter;
  document.getElementById('filter-reset').onclick = () => {
    document.querySelectorAll('#stats-filter-dialog input[type="checkbox"]').forEach(input => { input.checked = false; });
    search.value = '';
    document.querySelectorAll('#filter-field-options .stats-field-option').forEach(label => { label.hidden = false; });
    updateSelectAllState();
    markFilterResultPending();
  };
  document.getElementById('filter-done').onclick = () => document.getElementById('stats-filter-dialog').close();
  document.getElementById('filter-close').onclick = () => document.getElementById('stats-filter-dialog').close();
  document.getElementById('stats-filter-dialog').onclick = event => {
    if (event.target === event.currentTarget) event.currentTarget.close();
  };
}

async function loadStatisticsFilterProfiles() {
  if (filterProfiles) return filterProfiles;
  if (typeof DecompressionStream !== 'function') throw new Error('Il browser non supporta la decompressione dei dati.');
  const encoded = document.getElementById('statistics-filter-data').textContent.trim();
  const compressed = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
  const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
  filterProfiles = await new Response(stream).json();
  electedProfileNames = new Set(filterProfiles.filter(profile => profile[3]).map(profile => profile[0]));
  return filterProfiles;
}

function describeFilterSelection(selection) {
  const fieldLabels = new Map(statistics.filterOptions.fields.map(({ key, label }) => [key, label]));
  const parts = [
    ...selection.fields.map(field => fieldLabels.get(field) || field),
    ...selection.years.map(year => `Anno ${year}`),
    ...selection.schools,
    selection.schoolOnly ? 'Solo titoli scolastici' : '',
    selection.onlyElected ? 'Solo eletti' : '',
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'Tutti i profili';
}

function applyStatisticsFilter() {
  if (!filterProfiles) return;
  const fields = [...document.querySelectorAll('input[name="degree-field"]:checked')].map(input => input.value);
  const years = [...document.querySelectorAll('input[name="degree-year"]:checked')].map(input => input.value);
  const schools = [...document.querySelectorAll('input[name="school-category"]:checked')].map(input => input.value);
  const selection = {
    fields,
    years,
    schools,
    schoolOnly: document.getElementById('filter-school-only').checked,
    onlyElected: document.getElementById('filter-only-elected').checked,
  };
  const hasDegreeFilter = fields.length > 0 || years.length > 0;
  const matches = filterProfiles.filter(([, degrees, profileSchools, elected, profileOnlySchool]) => {
    const matchesDegree = !hasDegreeFilter || degrees.some(([field, year]) => (!fields.length || fields.includes(field)) && (!years.length || years.includes(year)));
    const matchesSchool = !schools.length || profileSchools.some(school => schools.includes(school));
    return matchesDegree && matchesSchool && (!selection.schoolOnly || profileOnlySchool) && (!selection.onlyElected || elected);
  });
  appliedProfileNames = new Set(matches.map(profile => profile[0]));
  appliedFilterSelection = selection;
  appliedFilterDescription = describeFilterSelection(selection);
  query = '';
  initial = '';
  surnameInitial = '';
  recordFilter = '';
  page = 1;
  const search = document.getElementById('search');
  search.value = '';
  document.getElementById('clear-search').hidden = true;
  document.getElementById('applied-filter-description').textContent = `Filtro attivo: ${appliedFilterDescription}`;
  document.getElementById('applied-filter-bar').hidden = false;
  document.getElementById('stats-filter-dialog').close();
  renderResults();
  document.querySelector('.list-heading').scrollIntoView({ block: 'start' });
}

function markFilterResultPending() {
  document.getElementById('stats-filter-result').innerHTML = '<span>Selezione modificata. Premi Applica al catalogo per aggiornare l’indice.</span>';
}

async function openStatisticsFilter(preset = {}) {
  const dialog = document.getElementById('stats-filter-dialog');
  if (!dialog) return;
  renderFilterChoices(preset);
  dialog.showModal();
  const result = document.getElementById('stats-filter-result');
  result.innerHTML = '<span>Caricamento dei dati di filtro…</span>';
  try {
    await loadStatisticsFilterProfiles();
    renderResults();
    markFilterResultPending();
  } catch (error) {
    result.innerHTML = `<span>${escape(error.message || 'Impossibile caricare i dati di filtro.')}</span>`;
  }
}

function goToPage(nextPage) {
  page = nextPage;
  renderResults();
  document.querySelector('.list-heading').scrollIntoView({ block: 'start' });
  document.querySelector('.person-row')?.focus({ preventScroll: true });
}

function renderResults({ keepSlider = false } = {}) {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const searchResults = people.filter(person => (!appliedProfileNames || appliedProfileNames.has(person.name)) && terms.every(term => person.search.includes(term)));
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
  document.getElementById('directory-list-title').textContent = appliedProfileNames ? 'Candidati filtrati' : 'Indice delle persone';
  document.getElementById('result-count').textContent = `${number.format(filtered.length)} ${filtered.length === 1 ? 'persona' : 'persone'}${query ? (filtered.length === 1 ? ' trovata' : ' trovate') : ''}${initial ? ` · Nome: ${initial}` : ''}${surnameInitial ? ` · Cognome: ${surnameInitial}` : ''}${recordFilter !== '' ? ` · Record: ${recordFilter === '5+' ? '5 o più' : recordFilter}` : ''}`;
  document.getElementById('results').innerHTML = filtered.length
    ? `<ul class="people-list">${filtered.slice(start, start + PAGE_SIZE).map(person => `<li><a class="person-row" href="#persona/${encodeURIComponent(person.name)}"><span class="person-name">${escape(person.name)}</span><span class="record-count">${countLabel(person.educationRecords.length)}${electedProfileNames.has(person.name) ? '<span class="elected-badge">Eletto</span>' : ''}</span></a></li>`).join('')}</ul>`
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
