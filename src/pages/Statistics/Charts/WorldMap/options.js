import _ from 'lodash';
import { getMapKey } from 'src/ming-ui/components/amap/MapLoader';
import { formatrChartValue, getChartColors } from '../common';
import { getPointData } from './transform';

export const getWorldMapInteractions = ({ reportData, isViewOriginalData, isLinkageData }) => {
  const { displaySetup = {}, style = {}, xaxes = {}, split = {} } = reportData;
  return {
    viewOriginalData: Boolean(displaySetup.showRowList && isViewOriginalData),
    autoLinkage: Boolean(
      isLinkageData &&
        style.autoLinkageChartObjectIds?.length !== 0 &&
        (xaxes.controlId || split.controlId) &&
        xaxes.controlType !== 40,
    ),
  };
};

export const getWorldMapOptions = props => {
  const { reportData, themeColor, projectId, customPageConfig = {}, isThumbnail } = props;
  const { style = {}, xaxes = {}, yaxisList = [] } = reportData;
  const { chartColor, chartColorIndex = 1, pageStyleType = 'light' } = customPageConfig;
  const isDark = window.themeMode === 'dark' || (pageStyleType === 'dark' && isThumbnail);
  const colorStyle =
    chartColor && chartColorIndex >= (style.chartColorIndex || 0) ? { ...style, ...chartColor } : style;
  const colors = getChartColors(colorStyle, themeColor, projectId);
  const theme = getComputedStyle(document.documentElement);
  return {
    map: { style: isDark ? 'dark' : 'light', center: [10, 40], zoom: 1, maxZoom: 10, token: getMapKey('amap')?.key },
    data: getPointData(reportData),
    colors,
    activeColor: theme.getPropertyValue('--color-text-primary').trim(),
    fields: [
      {
        field: 'name',
        formatField: () => _l('地区'),
        formatValue: name => {
          if (xaxes.controlType !== 40 || !name) return _.escape(name);
          const data = safeParse(name);
          return _.escape(data ? data.title || data.address || `x: ${data.x}, y: ${data.y}` : name);
        },
      },
      {
        field: 'value',
        formatField: () => _l('数值'),
        formatValue: value => _.escape(formatrChartValue(value, false, yaxisList)),
      },
    ],
  };
};
