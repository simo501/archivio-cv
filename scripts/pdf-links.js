// Match the complete source filename, including its IDs, rather than a person's name.
export function pdfSourceFilename(url) {
  return decodeURIComponent(new URL(url).pathname.split('/').pop()).replace(/\.pdf$/i, '.txt');
}

export function indexPDFLinks(text, source = 'cv_links.txt') {
  const index = new Map();
  for (const [line, value] of text.replace(/^\uFEFF/, '').split(/\r?\n/).entries()) {
    const link = value.trim();
    if (!link) continue;
    let url;
    try { url = new URL(link); } catch { throw new Error(`Invalid PDF URL on ${source} line ${line + 1}.`); }
    if (!['http:', 'https:'].includes(url.protocol) || !/\.pdf$/i.test(url.pathname)) {
      throw new Error(`Expected an HTTP(S) PDF URL on ${source} line ${line + 1}.`);
    }
    const filename = pdfSourceFilename(url.href);
    if (index.has(filename) && index.get(filename) !== url.href) {
      throw new Error(`Multiple PDF URLs match source filename: ${filename}`);
    }
    index.set(filename, url.href);
  }
  return index;
}

export function compactPDFLinks(urls) {
  if (!urls.length) return { base: '', paths: [] };
  let common = urls[0];
  for (const url of urls.slice(1)) {
    while (!url.startsWith(common)) common = common.slice(0, -1);
  }
  const base = common.slice(0, common.lastIndexOf('/') + 1);
  return { base, paths: urls.map(url => url.slice(base.length)) };
}
