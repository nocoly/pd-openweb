import _ from 'lodash';
import { isFormatNumber } from 'statistics/common/controlUtils';

export const getSizeLevels = data => {
  let res = data
    .filter(item => item.v)
    .map(item => ({ ...item }))
    .sort((a, b) => a.v - b.v);
  let max = Math.ceil(res.length / 10);
  let currentIndex = max;
  let lavel = 1;

  for (let i = 0; i < res.length; i++) {
    let current = res[i];
    let last = res[i - 1];

    if (i === currentIndex) {
      currentIndex = currentIndex + max;
      if (current.v !== (last && last.v)) {
        lavel = lavel + 1;
      }
    }

    current.sizeLavel = lavel;
  }

  return res;
};

export const getPointData = reportData => {
  const { xaxes = {}, split = {}, map = [], locationMap = {}, valueMap = {}, yaxisList = [], style = {} } = reportData;
  const xaxesValueMap = valueMap[xaxes.controlId] || {};
  const { inheritLastYaxis } = style;
  let features = [];

  if (split.controlId) {
    const { value = [] } = map[0] || {};
    const nControlId = _.get(yaxisList[0], 'controlId');
    const sizeControlId = _.get(yaxisList[inheritLastYaxis ? 0 : 1], 'controlId');
    value.forEach(item => {
      map.forEach((element, index) => {
        const target = element.value.filter(n => n.x === item.x)[0];

        if (!target) {
          return;
        }

        const value = yaxisList.length > 1 ? _.get(target, ['m', nControlId]) : target.v;

        if (value) {
          const location = locationMap[target.x];

          features.push({
            type: 'Feature',
            properties: {
              id: target.x,
              name: xaxesValueMap[target.x],
              value,
              mag: 20,
              size: yaxisList.length > 1 ? _.get(target, ['m', sizeControlId]) : sizeControlId ? target.v : 0,
              groupKey: element.key,
              colorIndex: index,
            },
            geometry: {
              type: 'Point',
              coordinates: location ? location.split(',').map(n => Number(n)) : [],
            },
            v: value,
          });
        }
      });
    });
    const sizeLavel = getSizeLevels(
      features.map(item => {
        return {
          id: item.properties.id,
          groupKey: item.properties.groupKey,
          v: item.properties.size,
        };
      }),
    );
    features = features.map(item => {
      const sizeData = _.find(sizeLavel, { id: item.properties.id, groupKey: item.properties.groupKey });
      return {
        ...item,
        properties: {
          ...item.properties,
          mag: (_.get(sizeData, 'sizeLavel') || 1) * 10,
        },
        v: undefined,
      };
    });
  } else {
    const baseMap = _.get(_.find(map, { c_id: _.get(yaxisList[0], 'controlId') }), 'value');
    const sizeMap =
      _.get(_.find(map, { c_id: _.get(yaxisList[1], 'controlId') }), 'value') || (inheritLastYaxis ? baseMap : null);
    const sizeLavel = getSizeLevels(sizeMap || []);
    features = (baseMap || []).map(data => {
      const location = locationMap[data.x];
      return {
        type: 'Feature',
        properties: {
          id: data.x,
          name: xaxesValueMap[data.x],
          value: data.v,
          mag: sizeMap ? (_.get(_.find(sizeLavel, { x: data.x }), 'sizeLavel') || 1) * 10 : 10,
        },
        geometry: {
          type: 'Point',
          coordinates: location ? location.split(',').map(n => Number(n)) : [],
        },
      };
    });
  }

  return {
    type: 'FeatureCollection',
    crs: {
      type: 'name',
      properties: {
        name: 'urn:ogc:def:crs:OGC:1.3:CRS84',
      },
    },
    features,
  };
};

export const getWorldMapSelection = (event, props) => {
  const { reportData, isMobile } = props;
  const { xaxes, appId, reportId, name, reportType, split = {}, style = {} } = reportData;
  const { feature, x, y } = event;
  const { properties } = feature || {};
  if (!properties) return null;
  const param = {};
  const linkageMatch = {
    sheetId: appId,
    reportId,
    reportName: name,
    reportType,
    filters: [],
  };

  if (xaxes.cid) {
    const isNumber = isFormatNumber(xaxes.controlType);
    const value = properties.id;
    param[xaxes.cid] = isNumber && value ? Number(value) : value;
    linkageMatch.value = value;
    linkageMatch.filters.push({
      controlId: xaxes.controlId,
      values: [param[xaxes.cid]],
      controlName: xaxes.controlName,
      controlValue: properties.name,
      type: xaxes.controlType,
      control: xaxes,
    });
  }

  if (split.controlId) {
    const isNumber = isFormatNumber(split.controlType);
    const value = properties.groupKey;
    param[split.cid] = isNumber && value ? Number(value) : value;
    if (!xaxes.cid) {
      linkageMatch.value = properties.id;
    }

    linkageMatch.filters.push({
      controlId: split.controlId,
      values: [param[split.cid]],
      controlName: split.controlName,
      controlValue: properties.name,
      type: split.controlType,
      control: split,
    });
  }

  if (_.isArray(style.autoLinkageChartObjectIds) && style.autoLinkageChartObjectIds.length) {
    linkageMatch.onlyChartIds = style.autoLinkageChartObjectIds;
  }

  return { match: param, linkageMatch, offset: { x: x + (isMobile ? -100 : 0), y: y + 20 } };
};
