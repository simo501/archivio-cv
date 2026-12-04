const PAGE_SIZE = 50;
const app = document.getElementById('app');
const number = new Intl.NumberFormat('it-IT');
let people = [], headers = [], recordCount = 0;
let query = '', page = 1, listScroll = 0;

const labels = {
  persona: 'Persona', pdf_diversi: 'PDF diversi', filename: 'Nome del file',
  university: 'Istituto / Università', degree_type: 'Tipo di titolo',
  field_of_study: 'Ambito di studio', graduation_year: 'Anno di conseguimento',
  status: 'Stato', evidence: 'Evidenza nel CV', source_files: 'File di origine',
};
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const countLabel = count => `${number.format(count)} record`;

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
      <p id="search-hint">Seleziona un nome per consultare la scheda completa.</p></div>
      <div class="list-heading"><h2>Indice delle persone</h2><span id="result-count" role="status" aria-live="polite"></span></div>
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
  renderResults();
}

function renderResults() {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const filtered = people.filter(person => terms.every(term => person.search.includes(term)));
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  page = Math.min(page, pages);
  const start = (page - 1) * PAGE_SIZE;
  document.getElementById('result-count').textContent = `${number.format(filtered.length)} ${filtered.length === 1 ? 'persona' : 'persone'}${query ? (filtered.length === 1 ? ' trovata' : ' trovate') : ''}`;
  document.getElementById('results').innerHTML = filtered.length
    ? `<ul class="people-list">${filtered.slice(start, start + PAGE_SIZE).map(person => `<li><a class="person-row" href="#persona/${encodeURIComponent(person.name)}"><span class="person-name">${escape(person.name)}</span><span class="record-count">${countLabel(person.records.length)}</span></a></li>`).join('')}</ul>`
    : `<div class="empty-state"><h3>Nessuna persona trovata</h3><p>Prova con un altro nome o cancella la ricerca per vedere l’intero archivio.</p></div>`;
  document.getElementById('pagination').innerHTML = filtered.length ? `<span>${number.format(start + 1)}–${number.format(Math.min(start + PAGE_SIZE, filtered.length))} di ${number.format(filtered.length)}</span><div class="page-controls"><button id="previous" ${page === 1 ? 'disabled' : ''}>Precedente</button><span>Pagina ${page} di ${pages}</span><button id="next" ${page === pages ? 'disabled' : ''}>Successiva</button></div>` : '';
  for (const [id, delta] of [['previous', -1], ['next', 1]]) {
    document.getElementById(id)?.addEventListener('click', () => {
      page += delta; renderResults();
      document.querySelector('.list-heading').scrollIntoView({ block: 'start' });
      document.querySelector('.person-row')?.focus({ preventScroll: true });
    });
  }
  document.querySelectorAll('.person-row').forEach(link => link.addEventListener('click', () => { listScroll = window.scrollY; }));
}

function renderDetail(name) {
  const person = people.find(person => person.name === name);
  if (!person) {
    app.innerHTML = '<div class="empty-state"><h1>Persona non trovata</h1><p>Questa scheda non è presente nell’archivio.</p><a href="#">Torna all’elenco</a></div>';
    return;
  }
  document.title = `${person.name} · ArchivioCV`;
  app.innerHTML = `<nav class="breadcrumb" aria-label="Percorso"><a href="#">Tutte le persone</a><span aria-hidden="true">/</span><span>Scheda personale</span></nav>
    <section class="detail-intro"><p class="eyebrow">SCHEDA PERSONALE</p><h1>${escape(person.name)}</h1><p>${countLabel(person.records.length)} associati a questa persona. Tutti i campi sono riportati come nel CSV originale.</p></section>
    <div class="detail-section-heading"><h2>Dati del curriculum</h2><span>${headers.length} campi per record</span></div>
    ${person.records.map((record, index) => `<article class="record" aria-labelledby="record-${index}"><header class="record-header"><h3 id="record-${index}">Record ${index + 1}</h3><span>${escape(record.degree_type || 'Titolo non specificato')}</span></header><dl class="fields">${headers.map(key => `<div class="field ${['evidence', 'filename', 'source_files'].includes(key) ? 'wide' : ''}"><dt>${escape(labels[key] || key)}<span class="field-key">${escape(key)}</span></dt><dd class="${record[key] ? '' : 'missing'}">${record[key] ? escape(record[key]) : 'Non presente nel CSV'}</dd></div>`).join('')}</dl></article>`).join('')}
    <a class="back-link" href="#">Torna all’elenco delle persone</a>`;
}

function route(focus = false) {
  if (location.hash.startsWith('#persona/')) {
    let name;
    try { name = decodeURIComponent(location.hash.slice(9)); } catch { name = ''; }
    renderDetail(name); window.scrollTo(0, 0);
  } else { renderHome(); requestAnimationFrame(() => window.scrollTo(0, listScroll)); }
  if (focus) document.getElementById('main').focus({ preventScroll: true });
}

function load() {
  app.setAttribute('aria-busy', 'true');
  try {
    const data = JSON.parse(document.getElementById('archive-data').textContent);
    headers = data.headers; recordCount = data.records.length; people = groupPeople(data.records);
    route();
  } catch (error) {
    console.error('Impossibile caricare il CSV:', error);
    app.innerHTML = '<div class="empty-state"><h1>Archivio non disponibile</h1><p>Non è stato possibile leggere i dati incorporati. Rigenera index.html dal file CSV originale.</p><button id="retry">Riprova</button></div>';
    document.getElementById('retry').addEventListener('click', load);
  } finally { app.setAttribute('aria-busy', 'false'); }
}
window.addEventListener('hashchange', () => route(true));
load();
