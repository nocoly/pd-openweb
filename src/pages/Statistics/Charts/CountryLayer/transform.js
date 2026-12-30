import _ from 'lodash';
import { countryLayerCodeMap } from 'statistics/enum';

export const municipality = ['110000', '310000', '120000', '500000', '810000', '820000'];
export const municipalityRegExp = /^(11|12|31|50|81|82)/;
const colorsLength = 6;

export const formatCountryData = data => {
  let res = data
    .filter(item => item.value)
    .map(item => ({ ...item }))
    .sort((a, b) => a.value - b.value);
  let max = Math.ceil(res.length / colorsLength);
  let currentIndex = max;
  let lavel = 1;

  for (let i = 0; i < res.length; i++) {
    let current = res[i];
    let last = res[i - 1];

    if (i === currentIndex) {
      currentIndex = currentIndex + max;
      if (current.value !== (last && last.value)) {
        lavel = lavel + 1;
      }
    }

    current.colorLavel = lavel;
  }

  return res.map(item => {
    return {
      ...item,
      originalCode: item.code,
      code: countryLayerCodeMap[item.code] || item.code,
    };
  });
};

export const getCountrySelection = (data, props, path) => {
  const { feature, x, y } = data;
  const { isThumbnail, reportData, isMobile } = props;
  const { xaxes, country, appId, reportId, name, reportType, style = {} } = reportData;
  if (!feature?.properties) return null;
  const { code, originalCode, value, level } = feature.properties;
  const codeValue = originalCode || code;

  if (!value || (!country.municipality && isThumbnail && level === 'district')) return;

  const param = {};
  const linkageMatch = {
    sheetId: appId,
    reportId,
    reportName: name,
    reportType,
    filters: [],
  };

  if (path.length) {
    // 省
    if (country.particleSizeType === 1) {
      if (municipalityRegExp.test(codeValue)) {
        param[`${xaxes.controlId}-${3}`] = codeValue;
      } else {
        param[`${xaxes.controlId}-${path.length}`] = codeValue;
      }
    }

    // 市
    if (country.particleSizeType === 2) {
      if (municipalityRegExp.test(codeValue)) {
        param[`${xaxes.controlId}-${3}`] = codeValue;
      } else {
        param[`${xaxes.controlId}-${path.length + 1}`] = codeValue;
      }
    }
  } else {
    const { name } = feature.properties;
    param[xaxes.cid] = codeValue;
    linkageMatch.value = param[xaxes.cid];
    linkageMatch.filters.push({
      controlId: xaxes.controlId,
      values: [param[xaxes.cid]],
      controlName: xaxes.controlName,
      controlValue: name,
      type: xaxes.controlType,
    });
  }

  if (_.isArray(style.autoLinkageChartObjectIds) && style.autoLinkageChartObjectIds.length) {
    linkageMatch.onlyChartIds = style.autoLinkageChartObjectIds;
  }

  return { match: param, linkageMatch, code: codeValue, offset: { x: x + (isMobile ? -100 : 0), y } };
};

export const isCountryUnsupported = ({ xaxes = {}, country = {} }) =>
  country.filterCode === '910000' ||
  Boolean(xaxes.advancedSetting?.chooserange && xaxes.advancedSetting.chooserange !== 'CN');

export const getCountryView = country => {
  if (country.municipality) return { level: 'province', granularity: 'district', adcode: country.filterCode };
  if (country.particleSizeType === 2) return { level: 'province', adcode: country.filterCode };
  if (country.particleSizeType === 3) return { level: 'city', adcode: country.filterCode };
  return { level: 'country', adcode: 100000 };
};

export const getCountryInteractions = (props, navigation) => {
  const { style = {}, displaySetup = {}, country = {} } = props.reportData;
  const { path, drillDownCode } = navigation;
  return {
    autoLinkage: Boolean(props.isLinkageData && style.autoLinkageChartObjectIds?.length !== 0 && !path.length),
    viewOriginalData: Boolean(
      displaySetup.showRowList && props.isViewOriginalData && (!props.isThumbnail || !path.length),
    ),
    dataDrill: Boolean(
      style.isDrillDownLayer &&
        [1, 2].includes(country.particleSizeType) &&
        path.length < (country.particleSizeType === 1 ? 3 : 2) &&
        !municipality.includes(String(drillDownCode)),
    ),
  };
};

export const getDrillDownPlan = (reportData, frame, code) => {
  const { country } = reportData;
  const row = frame.data.find(
    item => String(item.originalCode || item.code) === String(code) || String(item.code) === String(code),
  );
  if (!row) return null;
  const particleSizeType = municipalityRegExp.test(code)
    ? 3
    : frame.path.length
      ? frame.path.length + 1
      : country.particleSizeType + 1;
  if (municipality.includes(String(code)))
    return {
      view: { level: 'province', granularity: 'district', adcode: code },
      path: [_l('全国'), row.name],
      particleSizeType,
    };
  const names = String(row.name).split('/');
  return {
    view: { level: frame.path.length || country.particleSizeType === 2 ? 'city' : 'province', adcode: code },
    path: frame.path.length
      ? [...frame.path, names[names.length - 1]]
      : country.particleSizeType === 1
        ? [_l('全国'), row.name]
        : names,
    particleSizeType,
  };
};
