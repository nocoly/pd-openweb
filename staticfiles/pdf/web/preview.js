// Keep the legacy unescaped ?url=<signed URL>&showDownload=... contract.
// URLSearchParams alone would split the attachment's query and decode its token.
export function getPreviewOptions(search) {
  const downloadMatch = search.match(/(?:\?|&)showDownload=(true|false)$/);
  const query = downloadMatch ? search.slice(0, downloadMatch.index) : search;
  const urlMatch = query.match(/(?:\?|&)url=([\s\S]*)$/);
  let url;

  if (urlMatch) {
    url = urlMatch[1];
    // Also accept a fully encoded URL without decoding legacy signed URLs twice.
    if (/^(?:https?%3a|blob%3a|%2f)/i.test(url)) {
      try {
        url = decodeURIComponent(url);
      } catch {
        // Leave malformed escapes to the viewer's normal loading error handling.
      }
    }
  } else {
    url = new URLSearchParams(query).get('file') || '';
  }

  return { url, showDownload: downloadMatch?.[1] !== 'false' };
}

async function loadPreviewStyles(doc) {
  const { CSS } = doc.defaultView;
  if (CSS.supports('selector(&)') && CSS.supports('color', 'light-dark(black, white)')) return;

  const stylesheet = doc.getElementById('pdfViewerStyles');
  const compatibleStylesheet = doc.createElement('link');
  compatibleStylesheet.rel = 'stylesheet';
  compatibleStylesheet.href = 'viewer.compat.css?v6.5.438-compat2';

  await new Promise(resolve => {
    compatibleStylesheet.onload = () => {
      stylesheet.remove();
      resolve();
    };

    compatibleStylesheet.onerror = () => {
      compatibleStylesheet.remove();
      resolve();
    };

    stylesheet.after(compatibleStylesheet);
  });
}

export async function configurePreview(doc) {
  const { showDownload } = getPreviewOptions(doc.location.search);
  doc.documentElement.dataset.showDownload = String(showDownload);

  // Preserve the presentation and rotation shortcuts in HAP's primary toolbar.
  const printButton = doc.getElementById('printButton');

  for (const id of ['presentationMode', 'pageRotateCw', 'pageRotateCcw']) {
    const button = doc.getElementById(id);
    button.classList.remove('labeled');
    printButton.before(button);
  }

  await loadPreviewStyles(doc);
}
