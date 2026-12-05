# ArchivioCV

ArchivioCV is a small web app for browsing the education records extracted from a collection of CVs. It turns a CSV into a searchable list of people: click a name to see their qualifications, the evidence from the CV, and the source filenames.

## Using it

Open `index.html` in your browser. Everything is included in that file, so it works offline and doesn't need a server or any installation. To put it on a static hosting service, upload the same file.

The home page shows how many people and records are in the current dataset. You can search by first name or surname, with or without accents. Separate A–Z filters let you choose the initial of the name and surname. Choose “Tutte” in either row to clear that filter. Both filters and search work together.

For a random profile, click “Mi sento fortunato” beside the search bar or below the breadcrumb on a profile page. It picks a person from the full archive, regardless of the current search or letter filters. From a profile, it always picks someone else, so you can keep reviewing the dataset without going back to the list.

The list shows 50 people at a time. Above the results, a slider snaps to whole pages and updates the list as you drag. The − and + buttons move one page at a time. To enter an exact page number, use “Vai a pagina” at the bottom of the list. Each person's page includes the fields from their CSV rows, including fields with no value. The retired `pdf_diversi` indicator is hidden; all source files and their PDF links are still shown. Going back to the list keeps your search, initial filter, page, and position.

Profiles with multiple records start with the record details closed. Click a record heading to open or close it; its subject and institution stay visible in the summary. A profile with just one record shows the details immediately.

Each profile also lists its original curriculum PDFs. Click a PDF or a linked source filename to open the original document in a new tab. Multiple source files are listed separately, without repeating the same document for every qualification.

The light and dark themes follow your system settings until you choose one yourself. The visual style is described in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

## Making changes

### Updating GitHub Pages

The workflow in `.github/workflows/pages.yml` tests, rebuilds, and publishes the app on every push to `main`. For the initial setup, open the repository's **Settings → Pages** and choose **GitHub Actions** as the publishing source.

After that, replace the CSV and commit it to `main`, either from your computer or through GitHub's file editor. The workflow embeds the latest data and publishes just the generated `index.html`. You don't need to rebuild it by hand or commit an updated HTML file for GitHub Pages. If the checks fail, the previous deployment stays online. You can see progress and errors in the repository's Actions tab.

Keep the PDF URL list in `data/cv_links.txt`, one URL per line. The build matches the full PDF filename to the CSV's `.txt` filename, including its numeric IDs, using both `filename` and the pipe-separated `source_files` field. Matching is exact; it doesn't guess based on a person's name. Update this list when adding CVs and commit it alongside the CSV. Missing matches are reported during the build and shown without a link; conflicting URLs for the same source filename stop the build.

Keep exactly one CSV file in `data/`. Its filename can change, but it must have a `persona` column. Other columns are included automatically, and row counts can change without updating the tests.

The current dataset is `data/cv_con_licei_master_filtrato.csv`. Previous versions are kept in `data/archive/` and aren't included in the build. When `source_files` is absent, PDF links are matched using `filename`; all distinct files across a person's records are still listed.

### Building locally

To update your local standalone copy after changing the CSV or interface, run this with Node.js 18 or later:

```sh
npm run build
```

There are no packages to install. The build reads the CSV and puts the data, CSS, and JavaScript into `index.html`. Column names are stored once, with each record stored as an array of values, to keep the embedded data smaller. The browser restores the fields when opening the page. All original values are preserved.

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
│   └── pdf-links.js           # Validates and matches PDF links
├── data/
│   ├── *.csv                  # Source dataset (exactly one)
│   ├── cv_links.txt           # Original PDF URLs
│   └── archive/               # Previous datasets, excluded from the build
├── tests/                     # Data, build, PDF, and rendering checks
├── .github/workflows/         # Automatic GitHub Pages deployment
├── DESIGN_SYSTEM.md
├── README.md
└── package.json
```

Edit these files rather than `index.html`, which is overwritten by the build. Run `npm test` to check CSV parsing and verify that grouping keeps every record and field.

## About the data

Records are grouped by the exact value of the `persona` column. The CSV has no unique person identifier, so two people with the same name will appear under one entry. Field values are shown as they appear in the source; the app doesn't verify the qualifications or infer missing information.

There is no separate surname column. The surname filter uses the last word of the full name, keeping preceding particles such as “Di”, “De”, and “Del”. This handles names like “Anna Maria Rossi” and “Aldo Di Bacco”, but other compound surnames may be indexed under their last word. The displayed names and CSV values are unchanged.

Browsing the archive makes no network requests. Opening an original PDF requires an internet connection and visits the source website. The embedded archive data is readable by anyone who has the HTML file.
