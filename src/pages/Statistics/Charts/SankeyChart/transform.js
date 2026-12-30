import { dealMaskValue } from 'src/utils/domain/control/mask';
import { isFormatNumber, renderFieldStyleValue } from '../../common/controlUtils';

export const getNodeId = (level, value) => JSON.stringify([level, value]);

export const getNodeLabel = (axis, value, valueMap = {}) => {
  if (value === '') return axis.xaxisEmptyType === 2 ? '' : axis.xaxisEmptyType === 1 ? '--' : _l('空');
  const map = valueMap[axis.controlId] || {};
  const text = Object.prototype.hasOwnProperty.call(map, value) ? map[value] : value;
  const label = axis.displayMode === 'fieldStyle' ? renderFieldStyleValue(axis.controlType, text) : text;
  return axis.advancedSetting?.datamask === '1'
    ? dealMaskValue({ value: String(label ?? ''), advancedSetting: axis.advancedSetting })
    : String(label ?? '');
};

export const formatSankeyData = ({ levels = [], links = [], nodeOrder = [], valueMap = {} }) => {
  if (
    !Array.isArray(levels) ||
    !Array.isArray(links) ||
    !Array.isArray(nodeOrder) ||
    levels.some(axis => !axis?.controlId) ||
    nodeOrder.some(values => !Array.isArray(values)) ||
    links.some(link => !link)
  ) {
    return { error: 'invalid', nodes: [], links: [] };
  }

  if (links.some(link => typeof link.value === 'number' && link.value < 0))
    return { error: 'negative', nodes: [], links: [] };
  const nodes = [];
  const byId = new Map();
  levels.forEach((axis, level) => {
    (nodeOrder[level] || []).forEach((value, order) => {
      const id = getNodeId(level, value);
      const node = {
        id,
        name: id,
        label: getNodeLabel(axis, value, valueMap),
        level,
        originalValue: value,
        order,
        inflow: 0,
        outflow: 0,
      };
      nodes.push(node);
      byId.set(id, node);
    });
  });
  const edges = [];

  for (const link of links) {
    if (
      !Number.isFinite(link.value) ||
      !Number.isInteger(link.level) ||
      link.level < 0 ||
      link.level >= levels.length - 1
    ) {
      return { error: 'invalid', nodes: [], links: [] };
    }

    if (link.value === 0) continue;
    const source = byId.get(getNodeId(link.level, link.source));
    const target = byId.get(getNodeId(link.level + 1, link.target));
    if (!source || !target) return { error: 'invalid', nodes: [], links: [] };
    source.outflow += link.value;
    target.inflow += link.value;
    edges.push({
      value: link.value,
      sourceId: source.id,
      targetId: target.id,
      level: link.level,
      sourceValue: link.source,
      targetValue: link.target,
      label: `${source.label} → ${target.label}`,
      selectionId: JSON.stringify([link.level, link.source, link.target]),
    });
  }

  const visibleNodes = nodes
    .filter(node => Math.max(node.inflow, node.outflow) > 0)
    .map(node => ({
      ...node,
      layoutValue: Math.max(node.inflow, node.outflow),
      selectionId: node.id,
    }));
  // 无流线的层仍占据原来的列；空节点不会进入 G2Plot 的渲染结果。
  levels.forEach((axis, level) => {
    if (!visibleNodes.some(node => node.level === level))
      visibleNodes.push({ name: null, id: getNodeId(level, null), level, order: 0 });
  });
  const indexById = new Map(visibleNodes.map((node, index) => [node.id, index]));
  return {
    nodes: visibleNodes,
    links: edges.map(edge => ({ ...edge, source: indexById.get(edge.sourceId), target: indexById.get(edge.targetId) })),
  };
};

export const getSankeySelection = (datum, reportData) => {
  const { levels = [], appId, reportId, name, reportType, style = {}, valueMap } = reportData;
  const selections = datum.isNode
    ? [[datum.level, datum.originalValue]]
    : [
        [datum.level, datum.sourceValue],
        [datum.level + 1, datum.targetValue],
      ];
  if (!datum.selectionId || selections.some(([level]) => !levels[level])) return null;
  const match = {};
  const filters = selections.map(([level, value]) => {
    const axis = levels[level];
    const cid =
      axis.cid || axis.c_Id || (axis.particleSizeType ? `${axis.controlId}-${axis.particleSizeType}` : axis.controlId);
    const rawValue = value !== '' && isFormatNumber(axis.controlType) ? Number(value) : value;
    match[cid] = rawValue;
    return {
      controlId: axis.controlId,
      values: [rawValue],
      controlName: axis.rename || axis.controlName,
      controlValue: getNodeLabel(axis, value, valueMap),
      type: axis.controlType,
      control: { ...axis, cid },
    };
  });
  return {
    match,
    linkageMatch: {
      sheetId: appId,
      reportId,
      reportName: name,
      reportType,
      value: datum.selectionId,
      filters,
      ...(style.autoLinkageChartObjectIds?.length ? { onlyChartIds: style.autoLinkageChartObjectIds } : {}),
    },
  };
};
