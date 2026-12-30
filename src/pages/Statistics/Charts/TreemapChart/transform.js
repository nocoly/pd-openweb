import _ from 'lodash';
import { isFormatNumber } from 'statistics/common/controlUtils';
import { canMergeTreemapOther, getTreemapConfig, getTreemapShowCount } from './config';

const getOriginalId = point => (point.originalX === undefined ? point.x : point.originalX);

const getTreemapPartitions = reportData => {
  const values = reportData.map?.[0]?.value;
  const points = Array.isArray(values) ? values : [];
  const { mergeOther } = getTreemapConfig(reportData.treemap);
  const showCount = getTreemapShowCount(reportData.displaySetup?.showXAxisCount);
  const count = Math.abs(showCount);
  const shouldMerge = count && mergeOther && canMergeTreemapOther(reportData.yaxisList?.[0]);
  // 截取时保留空值分类占用的位置；未开启有效合并时接口已截取。
  const selected = shouldMerge ? (showCount > 0 ? points.slice(0, count) : points.slice(-count)) : points;
  const remaining = shouldMerge ? (showCount > 0 ? points.slice(count) : points.slice(0, -count)) : [];
  return { selected, remaining };
};

export const getTreemapOtherMatch = reportData => {
  const { cid, controlType } = reportData.xaxes || {};
  if (!cid) return null;
  const { selected, remaining } = getTreemapPartitions(reportData);
  if (!remaining.length) return null;
  const excludeSelected = selected.length <= remaining.length;
  const points = excludeSelected ? selected : remaining;
  if (points.some(point => !point || getOriginalId(point) === undefined)) return null;
  const values = points.map(point => {
    const value = getOriginalId(point);
    // 嵌套 match 不会自动转换空分类；数值分类沿用普通色块的类型。
    return value == null || value === '' ? null : isFormatNumber(controlType) ? Number(value) : value;
  });
  return { [cid]: { [excludeSelected ? '$nin' : '$in']: values } };
};

export const formatTreemapData = reportData => {
  const { selected, remaining } = getTreemapPartitions(reportData);
  const { otherName } = getTreemapConfig(reportData.treemap);
  const rows = selected
    .filter(point => point && Number.isFinite(point.v))
    .map(point => {
      const originalId = getOriginalId(point);
      return {
        nodeId: `category:${JSON.stringify(originalId)}`,
        originalId,
        name: point.x == null || point.x === '' ? _l('空') : String(point.x),
        originalValue: point.v,
        value: Math.abs(point.v),
        isOther: false,
      };
    });

  if (remaining.length) {
    const sum = remaining.reduce((sum, point) => sum + (Number.isFinite(point?.v) ? point.v : 0), 0);
    const dot = reportData.map?.[0]?.dot;
    const originalValue = Number.isInteger(dot) && dot >= 0 ? _.round(sum, dot) : sum;
    rows.push({
      nodeId: 'merged:other',
      name: otherName.trim() || _l('其他'),
      originalValue,
      value: Math.abs(originalValue),
      isOther: true,
    });
  }

  const visible = rows.filter(row => row.value > 0 && Number.isFinite(row.value));
  const total = visible.reduce((sum, row) => sum + row.value, 0);
  return visible.map((row, order) => ({ ...row, order, percent: row.value / total }));
};
