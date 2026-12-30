import { normalizeQrCodeSize } from './codeSize';
import { getShowControlName, getTextLineHeight, normalizeTextLineHeight } from './textConfig';

const ADVANCE_CONFIG_KEYS = ['qrCodeSizeMm', 'lineHeight', 'lineHeightMm'];

function normalizeFieldNames(config, useFieldConfig = true) {
  return config.showTexts?.map((item, index) =>
    item ? { ...item, showControlName: getShowControlName(useFieldConfig ? item : undefined, index, config) } : item,
  );
}

function getAdvanceNumber(advanceSettings, key) {
  const value = (advanceSettings || []).find(item => item.key === key)?.value;
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : undefined;
}

// 编辑和直接打印共用读取逻辑，兼容尚未迁移到高级配置的历史模板。
export function readPrintConfig({ config, advanceSettings }, defaults = {}) {
  const mergedConfig = { ...defaults, ...config };
  // 字段独立开关与行高配置同时引入；新版每次保存都会写入 lineHeight。
  const hasSavedFieldConfig = (advanceSettings || []).some(item => ['lineHeight', 'lineHeightMm'].includes(item.key));
  return normalizeTextLineHeight(
    normalizeQrCodeSize({
      ...mergedConfig,
      useLegacyLayout: !hasSavedFieldConfig,
      showTexts: normalizeFieldNames(mergedConfig, hasSavedFieldConfig),
      // 不继承新模板初始化的毫米值，历史模板仍需按原档位计算。
      qrCodeSizeMm: getAdvanceNumber(advanceSettings, 'qrCodeSizeMm') ?? config?.qrCodeSizeMm,
      lineHeight: getTextLineHeight(getAdvanceNumber(advanceSettings, 'lineHeight') ?? config?.lineHeight),
      lineHeightMm: getAdvanceNumber(advanceSettings, 'lineHeightMm') ?? config?.lineHeightMm,
    }),
  );
}

export function serializePrintConfig(config, advanceSettings) {
  const { qrCodeSizeMm, lineHeight, lineHeightMm, ...savedConfig } = normalizeQrCodeSize({
    ...normalizeTextLineHeight(config),
    useLegacyLayout: false,
  });
  // 兼容模式只在读取历史模板时推导，不写入接口配置。
  delete savedConfig.useLegacyLayout;
  const settings = (advanceSettings || []).filter(item => !ADVANCE_CONFIG_KEYS.includes(item.key));

  if (Number.isFinite(qrCodeSizeMm)) {
    settings.push({ key: 'qrCodeSizeMm', value: String(qrCodeSizeMm) });
  }

  settings.push({ key: 'lineHeight', value: String(getTextLineHeight(lineHeight)) });
  if (Number.isFinite(lineHeightMm)) {
    settings.push({ key: 'lineHeightMm', value: String(lineHeightMm) });
  }

  return { config: { ...savedConfig, showTexts: normalizeFieldNames(config) }, advanceSettings: settings };
}
