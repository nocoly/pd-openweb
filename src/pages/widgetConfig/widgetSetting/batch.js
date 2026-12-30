import _ from 'lodash';
import { DEFAULT_DATA } from 'src/utils/domain/control/widget';
import { enumWidgetType } from 'src/utils/domain/control/widgetTypes';

const STRUCTURAL_KEYS = [
  'controlId',
  'type',
  'sourceControlType',
  'dataSource',
  'sourceControlId',
  'appId',
  'viewId',
  'relationControls',
  'showControls',
  'options',
];

const TYPE_SETTING_CAPABILITIES = {
  2: ['analysislink', 'sorttype'],
  6: ['numberShowType', 'dot', 'dotFormat', 'unit', 'thousandth', 'numshow'],
  8: ['dot', 'dotFormat', 'moneyShowFormat'],
  9: ['optionShowType', 'optionDirection', 'allowadd', 'readonlyshowall'],
  10: ['optionShowType', 'optionDirection', 'allowadd', 'readonlyshowall', 'showselectall'],
  11: ['optionShowType', 'optionDirection', 'allowadd', 'readonlyshowall'],
  14: [
    'attachmentShowType',
    'attachmentCoverType',
    'showfilename',
    'filetype',
    'attachmentSort',
    'attachmentAllowUpload',
    'attachmentAllowCamera',
    'attachmentAllowAppUpload',
    'attachmentAllowDelete',
    'attachmentAllowDownload',
    'attachmentAllowSingleDownload',
    'attachmentAllowAllDownload',
    'attachmentWatermark',
    'attachmentDocWatermark',
    'attachmentOnlineEdit',
    'attachmentOnlyEditSelf',
  ],
  15: ['dateType', 'dateFormat'],
  16: ['dateType', 'dateFormat'],
  19: [],
  22: ['splitLineStyle'],
  23: ['areaLastLevel'],
  24: ['areaLastLevel'],
  26: ['peopleSelectType', 'userPermission', 'userNotice'],
  27: ['peopleSelectType', 'departmentPath', 'departmentShowDeleted'],
  29: [
    'relateShowType',
    'relateAllowSelect',
    'relateSearchRange',
    'relateAllowAdd',
    'relateAllowImport',
    'relateAllowCancel',
    'relateAllowDelete',
    'relateAllowOpen',
    'relateOpenView',
    'relateAllowExport',
    'relateAllowBatch',
    'relateShowQuick',
    'relateShowCount',
  ],
  32: ['sorttype'],
  33: ['sorttype'],
  34: [
    'subListShowType',
    'subListRowHeight',
    'subListAllowAdd',
    'subListAllowSingle',
    'subListBatchRelate',
    'subListAllowImport',
    'subListAllowCopy',
    'subListAllowEdit',
    'subListAllowDelete',
    'subListAllowOpen',
    'subListAllowBatch',
    'subListAllowExport',
    'subListShowNumber',
    'subListShowCount',
  ],
  35: [
    'cascaderSelectType',
    'cascaderMenuStyle',
    'cascaderLevel',
    'cascaderMinLayer',
    'cascaderAllPath',
    'cascaderStorePath',
  ],
  36: ['switchShowType'],
  37: ['dot', 'dotFormat', 'unit', 'thousandth'],
  40: ['locationMap', 'locationCoordinate'],
  46: ['timeType', 'timeInterval'],
  47: ['barcodeType', 'barcodeWidth'],
  48: ['userPermission'],
  51: ['relationSearchShowType'],
};

const SETTING_SECTION_CAPABILITIES = {
  base: [
    'numberShowType',
    'dot',
    'dotFormat',
    'unit',
    'moneyShowFormat',
    'dateType',
    'dateFormat',
    'timeType',
    'switchShowType',
    'optionShowType',
    'optionDirection',
    'cascaderSelectType',
    'cascaderMenuStyle',
    'peopleSelectType',
    'userPermission',
    'attachmentShowType',
    'attachmentCoverType',
    'showfilename',
    'filetype',
    'attachmentSort',
    'barcodeType',
    'barcodeWidth',
    'relateShowType',
    'relationSearchShowType',
    'splitLineStyle',
  ],
  option: [
    'attachmentAllowUpload',
    'attachmentAllowCamera',
    'attachmentAllowAppUpload',
    'attachmentAllowDelete',
    'attachmentAllowDownload',
    'attachmentAllowSingleDownload',
    'attachmentAllowAllDownload',
    'relateAllowSelect',
    'relateSearchRange',
    'relateAllowAdd',
    'relateAllowImport',
    'relateAllowCancel',
    'relateAllowDelete',
    'relateAllowOpen',
    'relateOpenView',
    'relateAllowExport',
    'relateAllowBatch',
    'relateShowQuick',
    'subListAllowAdd',
    'subListAllowSingle',
    'subListBatchRelate',
    'subListAllowImport',
    'subListAllowCopy',
    'subListAllowEdit',
    'subListAllowDelete',
    'subListAllowOpen',
    'subListAllowBatch',
    'subListAllowExport',
  ],
  highsetting: [
    'analysislink',
    'sorttype',
    'thousandth',
    'numshow',
    'timeInterval',
    'allowadd',
    'readonlyshowall',
    'showselectall',
    'cascaderLevel',
    'cascaderMinLayer',
    'cascaderAllPath',
    'cascaderStorePath',
    'areaLastLevel',
    'userNotice',
    'departmentPath',
    'departmentShowDeleted',
    'attachmentWatermark',
    'attachmentDocWatermark',
    'attachmentOnlineEdit',
    'attachmentOnlyEditSelf',
    'locationMap',
    'locationCoordinate',
    'relateShowCount',
    'subListShowCount',
  ],
  table: ['subListShowType', 'subListRowHeight', 'subListShowNumber'],
};

const CAPABILITY_SECTION = Object.fromEntries(
  Object.entries(SETTING_SECTION_CAPABILITIES).flatMap(([section, capabilities]) =>
    capabilities.map(capability => [capability, section]),
  ),
);

export const getBatchSettingCapabilitySection = capability => CAPABILITY_SECTION[capability];

const isRelateSettingCapabilitySupported = (data, capability) => {
  const { enumDefault = 1, enumDefault2 = 1, advancedSetting = {} } = data;
  const { showtype = String(enumDefault), allowlink, layercontrolid } = advancedSetting;
  const canSelect = [0, 1].includes(enumDefault2);
  const isList = enumDefault === 2 && ['2', '5', '6'].includes(showtype);

  switch (capability) {
    case 'relateSearchRange':
      return canSelect;
    case 'relateAllowImport':
      return showtype === '6';
    case 'relateAllowCancel':
      return enumDefault === 2;
    case 'relateAllowDelete':
    case 'relateAllowExport':
    case 'relateAllowBatch':
    case 'relateShowQuick':
      return isList;
    case 'relateOpenView':
      return Boolean(Number(allowlink));
    case 'relateShowCount':
      return isList && !layercontrolid;
    default:
      return true;
  }
};

const isOptionSettingCapabilitySupported = (data, capability) => {
  const { type, advancedSetting = {} } = data;
  const { showtype = type === 9 ? '1' : '0', checktype = '0' } = advancedSetting;

  switch (capability) {
    case 'optionDirection':
      return type === 9 || (type === 10 && checktype !== '1');
    case 'allowadd':
      return (type === 11 && showtype !== '2') || (type === 10 && checktype === '1');
    case 'readonlyshowall':
      return type === 9 || (type === 10 && checktype !== '1');
    default:
      return true;
  }
};

const isAttachmentSettingCapabilitySupported = (data, capability) => {
  const { advancedSetting = {} } = data;
  const {
    showtype = '1',
    allowupload = '1',
    allowdownload = '1',
    alldownload = '1',
    allowedit,
    filetype,
  } = advancedSetting;
  const fileType = (safeParse(filetype || '{}', 'object') || {}).type;

  switch (capability) {
    case 'attachmentCoverType':
      return showtype === '1';
    case 'filetype':
      return showtype !== '4';
    case 'attachmentAllowCamera':
      return allowupload === '1';
    case 'attachmentAllowSingleDownload':
    case 'attachmentAllowAllDownload':
      return allowdownload === '1' || alldownload === '1';
    case 'attachmentWatermark':
      return !['2', '3', '4'].includes(fileType);
    case 'attachmentOnlyEditSelf':
      return allowedit === '1';
    default:
      return true;
  }
};

const isSubListSettingCapabilitySupported = (data, capability) => {
  const { allowadd = '1', layercontrolid } = data.advancedSetting || {};

  if (['subListAllowSingle', 'subListBatchRelate', 'subListAllowImport', 'subListAllowCopy'].includes(capability)) {
    return allowadd === '1';
  }

  if (capability === 'subListShowCount') return !layercontrolid;
  return true;
};

const isSettingCapabilitySupported = (data, capability) => {
  const { type, dot = 2, enumDefault, strDefault = '', advancedSetting = {} } = data;

  if (capability === 'dotFormat' && !dot) return false;
  if (type === 2 && capability === 'sorttype') return enumDefault !== 3;
  if (type === 6) {
    const isProgress = (advancedSetting.showtype || '0') === '2';
    if (['dot', 'dotFormat', 'unit', 'thousandth'].includes(capability)) return !isProgress;
  }

  if ([9, 10, 11].includes(type)) return isOptionSettingCapabilitySupported(data, capability);
  if (type === 14) return isAttachmentSettingCapabilitySupported(data, capability);
  if (type === 35 && capability === 'cascaderMinLayer') return (advancedSetting.anylevel || '0') !== '1';
  if (type === 29) return isRelateSettingCapabilitySupported(data, capability);
  if (type === 34) return isSubListSettingCapabilitySupported(data, capability);
  if (type === 40 && capability === 'locationCoordinate') return (strDefault || '00')[0] !== '1';
  if (type === 51 && capability === 'relationSearchShowType') return enumDefault !== 1;

  return true;
};

export const getBatchSettingCapabilities = (data = {}, section) => {
  const capabilities = (TYPE_SETTING_CAPABILITIES[data.type] || []).filter(capability =>
    isSettingCapabilitySupported(data, capability),
  );
  if (!section) return capabilities;
  return capabilities.filter(capability => CAPABILITY_SECTION[capability] === section);
};

export const getCommonBatchSettingCapabilities = (controls = [], section) => {
  if (!controls.length) return [];

  const hasMixedOptionTypes =
    controls.some(control => [9, 11].includes(control.type)) && controls.some(control => control.type === 10);
  const [first, ...rest] = controls.map(control => getBatchSettingCapabilities(control));
  return first
    .filter(
      capability =>
        (!hasMixedOptionTypes || capability !== 'optionShowType') &&
        (!section || CAPABILITY_SECTION[capability] === section) &&
        rest.every(items => items.includes(capability)),
    )
    .filter(
      capability =>
        capability !== 'relateShowType' || controls.every(control => control.enumDefault === controls[0].enumDefault),
    )
    .filter(
      capability =>
        capability !== 'subListBatchRelate' ||
        controls.length === 1 ||
        (Boolean(controls[0].dataSource) && controls.every(control => control.dataSource === controls[0].dataSource)),
    );
};

export const getBatchDefaultControl = (data = {}) => {
  const defaults = _.cloneDeep(DEFAULT_DATA[enumWidgetType[data.type]] || {});
  return {
    ...defaults,
    ..._.pick(data, STRUCTURAL_KEYS),
    ...(_.includes([29, 51], data.type) ? { enumDefault: data.enumDefault } : {}),
    type: data.type,
    controlId: data.controlId,
    // 默认配置只用于批量面板呈现；外层草稿从空集合开始，并按变更前后差异记录实际操作。
    advancedSetting: _.cloneDeep(defaults.advancedSetting || {}),
  };
};

export const getBatchCheckboxStatus = ({ data = {}, batchActive = [], batchMode, isChecked }) => {
  const controls = batchMode && batchActive.length ? batchActive : [data];
  const checked = controls.every(isChecked);
  const hasChecked = controls.some(isChecked);

  return {
    checked,
    indeterminate: Boolean(batchMode && !checked && hasChecked),
  };
};
