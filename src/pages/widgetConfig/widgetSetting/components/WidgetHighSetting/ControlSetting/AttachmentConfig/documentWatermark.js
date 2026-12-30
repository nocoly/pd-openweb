import { TinyColor } from '@ctrl/tinycolor';
import { isPlainObject } from 'lodash';

export const DOCUMENT_WATERMARK_DEFAULTS = {
  fillstyle: 'rgba(189, 189, 189, 1)',
  font: 'bold 20px FangSong',
};

export const DOCUMENT_WATERMARK_FONTS = {
  0: 'FangSong',
  1: 'SimHei',
  2: '方正小标宋简体',
  3: 'KaiTi',
};

export function getDocumentWatermarkColor(value) {
  const color = new TinyColor(value);
  if (!color.isValid) return DOCUMENT_WATERMARK_DEFAULTS.fillstyle;

  const { r, g, b, a } = color.toRgb();
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

export function parseDocumentWatermarkFont(font) {
  const match = typeof font === 'string' && font.match(/^(.*?)(\d+(?:\.\d+)?)px\s+(.+)$/i);
  return match
    ? { prefix: match[1], size: match[2], family: match[3] }
    : { prefix: 'bold ', size: '20', family: 'Serif' };
}

export function getDocumentWatermarkConfig(value, defaultValue = '') {
  const config = isPlainObject(value) ? value : {};

  return {
    type: 1,
    value: config.value ?? defaultValue,
    fillstyle: getDocumentWatermarkColor(config.fillstyle),
    font: config.font || DOCUMENT_WATERMARK_DEFAULTS.font,
  };
}
