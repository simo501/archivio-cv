# ArchivioCV

ArchivioCV is a small web app for browsing the education records extracted from a collection of CVs. It turns a CSV into a searchable list of people: click a name to see their qualifications, the evidence from the CV, and the source filenames.

## Using it

Open `index.html` in your browser. Everything is included in that file, so it works offline and doesn't need a server or any installation. To put it on a static hosting service, upload the same file.

The home page shows how many people and records are in the current dataset. You can search by first name or surname, with or without accents. Separate A–Z filters let you choose the initial of the name and surname. Choose “Tutte” in either row to clear that filter. Both filters and search work together.

The list shows 50 people at a time. Use “Vai a pagina” above or below the list to jump straight to a page. Each person's page includes all the fields from their CSV rows, including fields with no value. Going back to the list keeps your search, initial filter, page, and position.

The light and dark themes follow your system settings until you choose one yourself. The visual style is described in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

## Making changes

### Updating GitHub Pages

The workflow in `.github/workflows/pages.yml` tests, rebuilds, and publishes the app on every push to `main`. For the initial setup, open the repository's **Settings → Pages** and choose **GitHub Actions** as the publishing source.

After that, replace the CSV and commit it to `main`, either from your computer or through GitHub's file editor. The workflow embeds the latest data and publishes just the generated `index.html`. You don't need to rebuild it by hand or commit an updated HTML file for GitHub Pages. If the checks fail, the previous deployment stays online. You can see progress and errors in the repository's Actions tab.

Keep exactly one CSV file in the project root. Its filename can change, but it must have a `persona` column. Other columns are included automatically, and row counts can change without updating the tests.

### Building locally

To update your local standalone copy after changing the CSV or interface, run this with Node.js 18 or later:

```sh
npm run build
```

There are no packages to install. The build reads the CSV and puts the data, CSS, and JavaScript into `index.html`. Column names are stored once, with each record stored as an array of values, to keep the embedded data smaller. The browser restores the fields when opening the page. All original values are preserved.

The committed `index.html` is a ready-to-open snapshot; GitHub Pages always builds a fresh copy from the source CSV. Run the build locally when you want to open or share an updated offline copy.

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
