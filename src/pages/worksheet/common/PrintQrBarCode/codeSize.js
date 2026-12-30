import { floor } from 'lodash';
import {
  LANDSCAPE_QR_CODE_SIZE,
  PORTRAIT_QR_CODE_SIZE,
  PRINT_TYPE,
  QR_LABEL_SIZE,
  QR_LABEL_SIZES,
  QR_LAYOUT,
} from './enum';

export const MIN_QR_CODE_SIZE_MM = 1;

export function getQrLabelDimensions(config) {
  if (config.labelSize === QR_LABEL_SIZE.CUSTOM) {
    return { width: Number(config.labelCustomWidth), height: Number(config.labelCustomHeight) };
  }

  const { width, height } = QR_LABEL_SIZES[config.labelSize];
  return config.layout === QR_LAYOUT.LANDSCAPE ? { width, height } : { width: height, height: width };
}

export function getMaxQrCodeSize(widthMm, heightMm) {
  const unitSizeMm = Math.min(widthMm, heightMm) / 30;
  // 扣除既有左右、上下边距后，使用完整的可用区域。
  return floor(Math.min(widthMm - 6 * unitSizeMm, heightMm - 4 * unitSizeMm), 1);
}

export function getQrCodeSize(size, widthMm, heightMm, qrCodeSizeMm, layout = 'p', useLegacyLayout = false) {
  const legacySize = { s: layout === 'p' ? 11 : 13, m: 16, l: 20, h: 24 }[size] || 24;
  if (useLegacyLayout) return (legacySize * Math.min(widthMm, heightMm)) / 30;
  // 转为新版毫米配置时截取一位小数，历史预览保留原尺寸。
  const value =
    typeof qrCodeSizeMm === 'number' && Number.isFinite(qrCodeSizeMm)
      ? qrCodeSizeMm
      : (legacySize * Math.min(widthMm, heightMm)) / 30;
  return Math.min(getMaxQrCodeSize(widthMm, heightMm), Math.max(MIN_QR_CODE_SIZE_MM, floor(value, 1)));
}

export function normalizeQrCodeSize(config) {
  if (config.printType !== PRINT_TYPE.QR) return config;
  const { width, height } = getQrLabelDimensions(config);
  const portrait = config.labelSize === QR_LABEL_SIZE.CUSTOM ? width <= height : config.layout === QR_LAYOUT.PORTRAIT;
  // 历史档位跟随存储的布局；实际宽高仅决定渲染方向，与旧预览保持一致。
  const sizePortrait = config.useLegacyLayout ? config.layout === QR_LAYOUT.PORTRAIT : portrait;
  const size = (sizePortrait ? PORTRAIT_QR_CODE_SIZE : LANDSCAPE_QR_CODE_SIZE).shorts[Number(config.codeSize)];
  return {
    ...config,
    qrCodeSizeMm: getQrCodeSize(size, width, height, config.qrCodeSizeMm, portrait ? 'p' : 'l', config.useLegacyLayout),
  };
}

export function getQrTopTextNum(heightMm, unitSizeMm, textLineHeightMm, codeSizeMm) {
  const available = Math.floor((heightMm - codeSizeMm - 6 * unitSizeMm) / textLineHeightMm);
  return Math.max(0, Math.min(2, available));
}
