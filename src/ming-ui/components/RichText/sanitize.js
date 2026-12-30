import filterXSS from 'xss';
import { whiteList } from 'xss/lib/default';

const whiteListClone = Object.assign({}, whiteList, {
  img: ['src'],
  div: ['lang', 'dir', 'role', 'aria-labelledby'],
  table: [],
  tbody: [],
  td: [],
  tfoot: [],
  th: [],
  thead: [],
  tr: [],
  figure: [],
  oembed: ['url'],
  label: [],
  input: [],
  button: [],
  iframe: ['src'],
});

const richTextWhiteList = {};

for (const key in whiteListClone) {
  richTextWhiteList[key] = [
    ...new Set([
      'id',
      'class',
      'style',
      'contenteditable',
      'alt',
      'title',
      'width',
      'height',
      'border',
      'align',
      'valign',
      'rowspan',
      'colspan',
      'disabled',
      'type',
      'checked',
      'tabindex',
      ...whiteListClone[key],
    ]),
  ];
}

export const sanitizeRichText = html =>
  filterXSS(html, {
    whiteList: richTextWhiteList,
    css: false,
  });
