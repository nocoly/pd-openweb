const fs = require('node:fs');
const path = require('node:path');
const { transformSync } = require('esbuild');
const postcss = require('postcss');
const valueParser = require('postcss-value-parser');

const directory = path.join(__dirname, '../staticfiles/pdf/web');
const filename = path.join(directory, 'viewer.css');
const source = fs.readFileSync(filename, 'utf8');
const stylesheet = postcss.parse(source, { from: filename });

// An empty custom property selects its value, while `initial` triggers the fallback.
const schemeOptions = {
  'only light': ['initial', ' '],
  'light dark': ['var(--pdf-system-light)', 'var(--pdf-system-dark)'],
};

stylesheet.walkDecls(declaration => {
  if (declaration.prop === 'color-scheme' && schemeOptions[declaration.value]) {
    const [light, dark] = schemeOptions[declaration.value];
    declaration.cloneAfter({ prop: '--pdf-scheme-dark', value: dark });
    declaration.cloneAfter({ prop: '--pdf-scheme-light', value: light });
  }

  if (declaration.prop === 'display' && declaration.value === 'inline flex') {
    declaration.value = 'inline-flex';
  }

  if (!declaration.value.includes('light-dark(')) return;

  const parsed = valueParser(declaration.value);
  parsed.walk(node => {
    if (node.type !== 'function' || node.value !== 'light-dark') return;
    const separator = node.nodes.findIndex(child => child.type === 'div' && child.value === ',');
    const light = valueParser.stringify(node.nodes.slice(0, separator));
    const dark = valueParser.stringify(node.nodes.slice(separator + 1));
    node.type = 'word';
    node.value = `var(--pdf-scheme-light, ${light}) var(--pdf-scheme-dark, ${dark})`;
  });
  declaration.value = parsed.toString();
});

const css = `
:root { --pdf-system-light: initial; --pdf-system-dark: ; }
@media (prefers-color-scheme: dark) {
  :root { --pdf-system-light: ; --pdf-system-dark: initial; }
}
${stylesheet}
`;
const { code, warnings } = transformSync(css, {
  loader: 'css',
  target: 'chrome87',
  minify: true,
  sourcefile: 'viewer.css',
});

for (const warning of warnings) {
  // A loading indicator uses :has(), which is optional in browsers without that selector.
  if (!warning.location?.lineText.includes('.loadingInput:has(')) throw new Error(warning.text);
}

const compatibleStylesheet = postcss.parse(code);
const selectorFallbacks = [];
compatibleStylesheet.walkRules(rule => {
  if (/:is\(|:where\(/.test(rule.selector)) selectorFallbacks.push(rule);
});
for (const rule of selectorFallbacks) {
  // Older Chromium supports the prefixed form for compound selector lists.
  const fallback = rule.clone({ selector: rule.selector.replace(/:(?:is|where)\(/g, ':-webkit-any(') });
  rule.before(postcss.atRule({ name: 'supports', params: 'not selector(:is(*))' }).append(fallback));
}

const license = source.match(/^\/\*[\s\S]*?\*\//)[0];
const header = '/* Generated from viewer.css by node scripts/generatePdfPreviewCompatCss.js. */';
fs.writeFileSync(path.join(directory, 'viewer.compat.css'), `${license}\n${header}\n${compatibleStylesheet}`);
