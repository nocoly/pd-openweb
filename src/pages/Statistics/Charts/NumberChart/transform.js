import { generate } from '@ant-design/colors';
import _ from 'lodash';
import { getDefaultNumberChartStyle } from '../../enum';

const getMap = (map, contrast, contrastMap) => {
  if (map.length) return map;
  if (contrast.length) return contrast;
  if (contrastMap.length) return contrastMap;
  return [];
};

export const fillMap = (map, contrast, contrastMap) => {
  if (map.length) {
    return map;
  }

  const mapData = getMap(map, contrast, contrastMap);
  return mapData.map(data => {
    const { value = [] } = data;
    return {
      ...data,
      value: value.map(data => ({ ...data, v: 0 })),
    };
  });
};

export const formatData = ({ map, contrast, contrastMap, displaySetup, yaxisList, isTime }) => {
  const result = [];
  const data = fillMap(map, contrast, contrastMap);
  const isHide = yaxisList.length === 1 && yaxisList[0].emptyShowType === 0;

  data.forEach((item, index) => {
    if (index) {
      item.value.forEach((n, i) => {
        const minorList = result[i].minorList || [];
        const control = _.find(yaxisList, { controlId: item.c_id }) || {};
        result[i].minorList = minorList.concat({
          name: control.rename || control.controlName,
          value: n.v || 0,
          controlId: item.c_id,
        });
      });
    } else {
      const contrastList = _.get(contrast[index], 'value') || [];
      const contrastMapList = _.get(contrastMap[index], 'value') || [];
      item.value.forEach((n, itemIndex) => {
        const contrastData = {};

        if (isTime) {
          contrastData.lastContrastValue = _.get(contrastList[itemIndex], 'v') || (displaySetup.contrast ? 0 : null);
          contrastData.contrastValue = _.get(contrastMapList[itemIndex], 'v') || (displaySetup.contrastType ? 0 : null);
        } else {
          contrastData.lastContrastValue =
            _.get(_.find(contrastList, { originalX: n.originalX }), 'v') || (displaySetup.contrast ? 0 : null);
          contrastData.contrastValue =
            _.get(_.find(contrastMapList, { originalX: n.originalX }), 'v') || (displaySetup.contrastType ? 0 : null);
        }

        result.push({
          originalId: n.originalX,
          name: n.x || _l('空'),
          value: n.v || 0,
          ...contrastData,
        });
      });
    }
  });

  return result.filter(data => !(isHide && !data.value && !data.contrastValue && !data.lastContrastValue));
};

export const getControlMinAndMax = map => {
  const result = {};

  map.forEach(item => {
    const values = item.value.map(n => n.v);
    const min = _.min(values) || 0;
    const max = _.max(values) || 0;
    result[item.c_id] = {
      min,
      max,
      center: (max + min) / 2,
    };
  });

  return result;
};

export const replaceColor = (data, customPageConfig = {}, themeColor) => {
  const { numberChartColor, numberChartColorIndex = 1 } = customPageConfig;
  const defaultNumberChartStyle = getDefaultNumberChartStyle();

  const resolveColor = color => {
    if (color === '#151515') return 'var(--color-text-primary)';
    if (color === 'DARK_COLOR' && themeColor) return themeColor;
    if (color === 'LIGHT_COLOR' && themeColor) return generate(themeColor)[0];
    return color;
  };

  if (!data.bgStyleValue && numberChartColor && numberChartColorIndex >= (data.numberChartColorIndex || 0)) {
    return {
      ...data,
      fontColor: numberChartColor,
    };
  }

  data = _.clone(data);
  data.titleColor = resolveColor(data.titleColor || defaultNumberChartStyle.titleColor);
  data.fontColor = resolveColor(data.fontColor);
  data.iconColor = resolveColor(data.iconColor);
  return data;
};

export const getSummaryItems = ({ summary, yaxisList, displaySetup }) => {
  if (!summary) return [];

  const hasSelection =
    typeof summary.all === 'boolean' && !(displaySetup.showTotal && !summary.all && _.isEmpty(summary.controlList));
  const items = hasSelection
    ? [
        ...(summary.all ? [{ ...summary, controlId: undefined }] : []),
        ...yaxisList.map(axis => _.find(summary.controlList, { controlId: axis.controlId })).filter(Boolean),
      ]
    : [summary];

  const result = items
    .filter(item => !(yaxisList.length === 1 && yaxisList[0].emptyShowType === 0 && !item.sum))
    .map(item => {
      const control = _.find(yaxisList, { controlId: item.controlId });
      return {
        controlId: item.controlId,
        value: item.sum || 0,
        name: item.name || (control ? control.rename || control.controlName : _l('总计')),
        lastContrastValue: displaySetup.contrast ? item.contrastSum || 0 : null,
        contrastValue: displaySetup.contrastType ? item.contrastMapSum || 0 : null,
        isTotal: true,
      };
    });

  if (hasSelection && !summary.all && items.length === 1 && result.length && !items[0].name) {
    return [{ ...result[0], name: _l('%0总计', result[0].name) }];
  }

  if (hasSelection && result.length > 1) {
    const [main, ...minorList] = result;
    const mainSummary = _.find(summary.controlList, { controlId: main.controlId });
    return [
      {
        ...main,
        name: summary.all ? main.name : _.get(mainSummary, 'name') || _l('%0总计', main.name),
        minorList,
      },
    ];
  }

  return result;
};
