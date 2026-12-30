import { BAR_LABEL_SIZE, BAR_LABEL_SIZES, PRINT_TYPE, QR_LABEL_SIZE, QR_LABEL_SIZES } from './enum';

export const MIN_TEXT_LINE_HEIGHT_MM = 1;
export const MAX_TEXT_LINE_HEIGHT_MM = 33;

function getLegacyTextLineHeightMm(config) {
  const isBar = config.printType === PRINT_TYPE.BAR;
  const customSize = isBar ? BAR_LABEL_SIZE.CUSTOM : QR_LABEL_SIZE.CUSTOM;
  const dimensions =
    config.labelSize === customSize
      ? { width: Number(config.labelCustomWidth), height: Number(config.labelCustomHeight) }
      : (isBar ? BAR_LABEL_SIZES : QR_LABEL_SIZES)[config.labelSize];
  // 旧版行高固定为 5 个布局单位，每个单位为标签短边的 1/30。
  return (Math.min(dimensions.width, dimensions.height) / 30) * 5;
}

export function getTextLineHeightMm(config) {
  const legacyLineHeight = getLegacyTextLineHeightMm(config);
  const legacyQr = config.printType === PRINT_TYPE.QR && config.useLegacyLayout;
  const value = legacyQr
    ? legacyLineHeight
    : Number.isFinite(config.lineHeightMm) && config.lineHeightMm > 0
      ? config.lineHeightMm
      : (legacyLineHeight / 5) *
        (config.printType === PRINT_TYPE.BAR
          ? 5 * getTextLineHeight(config.lineHeight)
          : getQrTextLineHeight(config.fontSize, config.lineHeight));
  return Math.min(MAX_TEXT_LINE_HEIGHT_MM, Math.max(MIN_TEXT_LINE_HEIGHT_MM, Math.floor(value)));
}

export function normalizeTextLineHeight(config) {
  if (config.printType !== PRINT_TYPE.QR && config.printType !== PRINT_TYPE.BAR) return config;
  return { ...config, lineHeightMm: getTextLineHeightMm(config) };
}

export function getTextLineHeight(value) {
  return [0.8, 1, 1.2].includes(value) ? value : 1;
}

export function getQrTextLineHeight(fontSize, lineHeight, useLegacyLayout = false) {
  // 未重新保存的历史模板固定占 5 个布局单位，不随字号缩小。
  if (useLegacyLayout) return 5;
  return 5 * Math.min(fontSize || 1, 1) * getTextLineHeight(lineHeight);
}

export function getShowControlName(item, index, { showControlName, firstIsBold } = {}) {
  if (typeof item?.showControlName === 'boolean') return item.showControlName;
  // 仅未配置独立开关的历史字段继承旧标题规则。
  if (firstIsBold && index === 0) return false;
  return !!showControlName;
}

// 横向二维码上方使用整行宽度，后续行使用二维码旁的剩余宽度。
export function wrapLabelTexts(texts, { maxLines, getWidth, measureText }) {
  const lines = [];
  texts.forEach(item => {
    const field = item || {};
    let remaining = Array.from(String(field.text ?? '').replace(/\n/g, ''));

    while (lines.length < maxLines) {
      const width = getWidth(lines.length);
      let length = remaining.length;

      if (!field.forceInLine) {
        length = 0;
        while (length < remaining.length) {
          if (length > 0 && measureText(remaining.slice(0, length + 1).join(''), field) > width) break;
          length += 1;
        }
      }

      lines.push({ ...field, text: remaining.slice(0, length).join(''), width });
      remaining = remaining.slice(length);
      if (!remaining.length) break;
    }
  });
  return lines;
}
