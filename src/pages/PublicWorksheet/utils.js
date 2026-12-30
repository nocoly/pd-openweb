import _ from 'lodash';
import moment from 'moment';
import qs from 'query-string';
import { FILLLIMIT_TYPE } from 'src/pages/FormExtend/enum';
import { transferValue } from 'src/utils/domain/control/value';

// 从公开表单链接读取来源渠道。
export function getSource() {
  const queryStart = location.href.indexOf('?');

  if (queryStart < 0) {
    return;
  }

  const query = qs.parse(location.href.slice(location.href.indexOf('?') + 1));
  return decodeURIComponent(query.source);
}

export const getPublicSubmitStorage = shareId => {
  const publicSubmit = localStorage.getItem('publicWorksheetSubmit_' + shareId);
  const publicWorksheetSubmit = !publicSubmit
    ? []
    : publicSubmit.indexOf('[') < 0
      ? [publicSubmit]
      : safeParse(publicSubmit);
  return publicWorksheetSubmit;
};

export const getAfterSubmitJumpUrl = (afterSubmit = {}, fillData = []) => {
  if (afterSubmit.action !== 2) {
    return '';
  }

  const controlMap = _.keyBy(fillData, 'controlId');

  const getValue = controlId => {
    const value = _.get(controlMap, [controlId, 'value']);

    return _.isUndefined(value) ? '' : String(value);
  };

  const content = (_.isString(afterSubmit.content) ? safeParse(afterSubmit.content) : afterSubmit.content) || {};

  if (content.isControl) {
    return getValue(_.get(content, 'value.controlId'));
  }

  const template = content.value || '';
  const templateParts = transferValue(template);

  if (!templateParts.some(item => item.cid)) {
    return template;
  }

  return templateParts.map(item => (item.cid ? getValue(item.cid) : item.staticValue || '')).join('');
};

export const canSubmitByLimitFrequency = (shareId, limitWriteFrequencySetting) => {
  const submitStorage = getPublicSubmitStorage(shareId);
  let can = true;
  const limitCount = _.get(limitWriteFrequencySetting, 'limitWriteCount');

  if (submitStorage.length > 0 && !!_.get(limitWriteFrequencySetting, 'isEnable') && !!limitCount) {
    let m = null;

    switch (_.get(limitWriteFrequencySetting, 'limitRangType')) {
      case FILLLIMIT_TYPE.SPECIFIEDTIMES:
        m = null;
        break;
      case FILLLIMIT_TYPE.DAY:
        m = 'day';
        break;
      case FILLLIMIT_TYPE.WEEK:
        m = 'week';
        break;
      case FILLLIMIT_TYPE.MONTH:
        m = 'month';
        break;
      case FILLLIMIT_TYPE.YEAR:
        m = 'year';
        break;
    }

    can =
      limitCount > 0
        ? submitStorage.filter(o => (!m ? true : moment(o).isSame(moment(), m))).length < limitCount
        : true;
  }

  return can;
};
