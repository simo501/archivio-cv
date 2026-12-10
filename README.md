# ArchivioCV

ArchivioCV is a small web app for browsing the education records extracted from a collection of CVs. It turns a CSV into a searchable list of people: click a name to see their qualifications, the evidence from the CV, and the source filenames.

## Using it

Open `index.html` in an up-to-date browser. Everything is included in that file, so it works offline and doesn't need a server or any installation. To put it on a static hosting service, upload the same file. The embedded data is gzip-compressed; the browser decompresses it locally using the native `DecompressionStream` API. Older browsers without this API display an update message.

The home page shows how many people and records are in the current dataset. You can search by first name or surname, with or without accents. Separate A–Z filters let you choose the initial of the name and surname. Choose “Tutte” in either row to clear that filter. Both filters and search work together.

“Numero di record” filters profiles by their education record count: 0, 1, 2, 3, 4, or 5 or more. Choose “Tutti” to clear it. It combines with search and both initial filters, and remains selected when returning from a profile. Filename-only rows don't count toward this filter.

For a random profile, click “Mi sento fortunato” beside the search bar or below the breadcrumb on a profile page. It picks a person from the full archive, regardless of the current search or letter filters. From a profile, it always picks someone else, so you can keep reviewing the dataset without going back to the list.

The list shows 50 people at a time. Above the results, a slider snaps to whole pages and updates the list as you drag. The − and + buttons move one page at a time. To enter an exact page number, use “Vai a pagina” at the bottom of the list. Each person's page includes the fields from their CSV rows, including fields with no value. The retired `pdf_diversi` indicator is hidden; all source files and their PDF links are still shown. Going back to the list keeps your search, initial filter, page, and position.

Profiles with multiple records start with the record details closed. Click a record heading to open or close it; its subject and institution stay visible in the summary. A profile with just one record shows the details immediately.

CSV rows containing only a source filename and no education information don't count as qualifications. These profiles show “0 record” and “Nessun titolo di studio registrato nel dataset”, while their original PDFs remain available. Such rows are preserved in the embedded data and source list. Records with an unknown degree type but actual education information still count. The archive's total counts education records rather than filename-only rows.

Each profile also lists its original curriculum PDFs. Click a PDF or a linked source filename to open the original document in a new tab. Multiple source files are listed separately, without repeating the same document for every qualification.

The light and dark themes follow your system settings until you choose one yourself. The visual style is described in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

The **Statistiche** page summarizes degree types, completed degrees, school paths, study areas, institutions, years, and data completeness. It also compares elected people with the candidates in the archive when `data/Eletti_politiche_2022.csv` is present. Names are matched after accent and punctuation normalization; a unique match that differs only by added or omitted middle names is also accepted. Unmatched and ambiguous names are excluded from title-specific percentages. The percentages show the elected share among profiles in this archive that have the selected title; they are not a general election forecast. The **Filtra per percorso** dialog is available from the home-page search area. It combines graduation area, year, and school type, with an optional **Solo eletti** checkbox. The area search includes **Seleziona tutto** for all currently visible matches. Applying the criteria shows matching profiles in the standard paginated directory, with an **Eletto** badge on elected people. The school section has its own aggregate view, including a switch to profiles whose education records contain only school qualifications. It does not list names or open the filter dialog. The build recalculates the summary from the current source files. It is embedded separately from the gzip-compressed archive, so opening the statistics page doesn't require the browser to unpack every CV record first. The filter dialog loads its smaller, separately compressed profile traits only when opened.

## Making changes

### Updating GitHub Pages

The workflow in `.github/workflows/pages.yml` tests, rebuilds, and publishes the app on every push to `main`. For the initial setup, open the repository's **Settings → Pages** and choose **GitHub Actions** as the publishing source.

After that, replace the CSV and commit it to `main`, either from your computer or through GitHub's file editor. The workflow embeds the latest data and publishes just the generated `index.html`. You don't need to rebuild it by hand or commit an updated HTML file for GitHub Pages. If the checks fail, the previous deployment stays online. You can see progress and errors in the repository's Actions tab.

Keep one PDF URL list in `data/`, with a filename matching `cv_links*.txt` and one URL per line. The current list is `data/cv_links_all_sections.txt`. The build matches the full PDF filename to the CSV's `.txt` filename, including its numeric IDs, using both `filename` and the pipe-separated `source_files` field. Matching is exact; it doesn't guess based on a person's name. Update this list when adding CVs and commit it alongside the CSV. Missing matches are reported during the build and shown without a link; conflicting URLs for the same source filename stop the build.

Keep exactly one education CSV in `data/`. Its filename can change. It must include either `persona`, or a `filename` from which the candidate's name can be read. Other columns are included automatically. The optional `Eletti_politiche_2022.csv` is a semicolon-separated list with the columns `Camera o Senato` and `Nome e cognome`; it is kept separate from the education dataset. Row counts can change without updating the tests.

The current dataset is `data/education_gpt6_luna_all_deduplicated.csv`. Previous versions are kept in `data/archive/` and aren't included in the build. When `source_files` is absent, PDF links are matched using `filename`; all distinct files across a person's records are still listed.

The current schema adds `institution_raw`, `study_city`, `institution_resolution`, `institution_evidence`, `graduation_grade`, and `grade_evidence`. The profile shows these with Italian labels. Evidence fields use the full row width to keep longer excerpts readable. CSV values, including resolution and status codes, are displayed unchanged for dataset review.

### Building locally

To update your local standalone copy after changing the CSV or interface, run this with Node.js 18 or later:

```sh
npm run build
```

There are no packages to install. The build reads the CSV and puts the data, CSS, and JavaScript into `index.html`. Column names are stored once, with each record stored as an array of values. The data and PDF link index are then compressed with gzip and embedded as Base64. The browser decompresses the data and restores the fields when opening the archive. All original values are preserved, including Unicode, empty values, and multiline excerpts. The compact statistics summary is precomputed by `scripts/statistics.js` and embedded separately for immediate display. The build runs automatically in GitHub Actions whenever the source changes.

Only PDF links referenced by the CSV are embedded, and their shared URL prefix is stored once. The PDFs themselves aren't downloaded or embedded.

The committed `index.html` is a ready-to-open snapshot; GitHub Pages always builds a fresh copy from the source CSV. Run the build locally when you want to open or share an updated offline copy.

The project is organized like this:

```text
├── index.html                 # Generated standalone page
├── src/
│   ├── index.template.html    # Page shell
│   ├── app.js                 # List, search, filters, and profile pages
│   ├── data.js                # CSV parsing and grouping
│   ├── styles.css             # Layout and colors
│   └── theme.js               # Theme preferences
├── scripts/
│   ├── build-static.js        # Builds index.html
│   ├── statistics.js          # Precomputes the statistics summary
│   ├── universities.js        # MUR reference names for institution matching
│   └── pdf-links.js           # Validates and matches PDF links
├── data/
│   ├── *.csv                  # Education dataset and optional election results
│   ├── cv_links*.txt          # Original PDF URLs (exactly one list)
│   └── archive/               # Previous datasets, excluded from the build
├── tests/                     # Data, build, PDF, and rendering checks
├── .github/workflows/         # Automatic GitHub Pages deployment
├── DESIGN_SYSTEM.md
├── README.md
└── package.json
```

Edit these files rather than `index.html`, which is overwritten by the build. Run `npm test` to check CSV parsing and verify that grouping keeps every record and field.

## About the data

When `persona` is present, records are grouped by its exact value. Otherwise, the app extracts a display name from `filename`: it removes the leading numeric IDs and trailing election date and CV extension, then replaces underscores with spaces. Both two-ID and three-ID filenames are supported. This does not add a column or change any source values. Filenames don't always retain accents or apostrophes, so inferred display names can lose those distinctions. The build rejects filenames it cannot interpret when there is no explicit person name.

The CSV has no unique person identifier, so two people with the same display name appear under one entry. Field values are shown as they appear in the source; the app doesn't verify qualifications or fill in missing education information. PDF matching still uses the complete filename and IDs, not the inferred name. If a new source has no URL in the link list, the profile reports that the link is unavailable.

There is no separate surname column. The surname filter uses the last word of the full name, keeping preceding particles such as “Di”, “De”, and “Del”. This handles names like “Anna Maria Rossi” and “Aldo Di Bacco”, but other compound surnames may be indexed under their last word. The displayed names and CSV values are unchanged.

Browsing the archive makes no network requests. Opening an original PDF requires an internet connection and visits the source website. The embedded archive data is readable by anyone who has the HTML file.
