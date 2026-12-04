# ArchivioCV

ArchivioCV is a small web app for browsing the education records extracted from a collection of CVs. It turns a CSV into a searchable list of people: click a name to see their qualifications, the evidence from the CV, and the source filenames.

## Using it

Open `index.html` in your browser. Everything is included in that file, so it works offline and doesn't need a server or any installation. To put it on a static hosting service, upload the same file.

The archive currently contains 2,262 names and 5,216 records. You can search by first name or surname, with or without accents. Separate A–Z filters let you choose the initial of the name and surname. Choose “Tutte” in either row to clear that filter. Both filters and search work together.

The list shows 50 people at a time. Use “Vai a pagina” above or below the list to jump straight to a page. Each person's page includes all the fields from their CSV rows, including fields with no value. Going back to the list keeps your search, initial filter, page, and position.

The light and dark themes follow your system settings until you choose one yourself. The visual style is described in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

## Making changes

The data comes from `cv_con_licei_master_senza_duplicati.csv`. After changing the CSV or the interface, rebuild the page with Node.js 18 or later:

```sh
npm run build
```

There are no packages to install. The build reads the CSV and puts the data, CSS, and JavaScript into `index.html`. Commit the rebuilt file along with your source changes so it stays ready to open.

The source is split into a few files:

- `index.template.html` — the page shell.
- `app.js` — the list, search, pagination, and person pages.
- `data.js` — CSV parsing and grouping by name.
- `styles.css` and `theme.js` — layout, colors, and theme preferences.
- `build-static.js` — generates the standalone HTML file.

Edit these files rather than `index.html`, which is overwritten by the build. Run `npm test` to check CSV parsing and verify that grouping keeps every record and field.

## About the data

Records are grouped by the exact value of the `persona` column. The CSV has no unique person identifier, so two people with the same name will appear under one entry. Field values are shown as they appear in the source; the app doesn't verify the qualifications or infer missing information.

There is no separate surname column. The surname filter uses the last word of the full name, keeping preceding particles such as “Di”, “De”, and “Del”. This handles names like “Anna Maria Rossi” and “Aldo Di Bacco”, but other compound surnames may be indexed under their last word. The displayed names and CSV values are unchanged.

The app makes no network requests. Its embedded data is readable by anyone who has the HTML file.
