import React from 'react';
import moment from 'moment';
import styled from 'styled-components';
import { DatePicker } from 'ming-ui/antd-components';
import { getCurrentProject } from 'src/utils/services/project';
import { formatProjectDate } from 'src/utils/services/projectDate';

const RangePicker = styled(DatePicker.RangePicker)`
  flex: 0 0 ${props => props.$width}px;
`;

const isCompleteDateRange = range =>
  Array.isArray(range) && range.length === 2 && range.every(date => moment.isMoment(date) && date.isValid());

/** 集成日志只按组织格式回显，查询仍由各日志入口使用原始 Moment 值。 */
export default function LogTimeRangePicker({ projectId, value, onChange, showSeconds = false }) {
  const { dateFormat } = getCurrentProject(projectId);
  // 数字日期保留原宽度，中文日期、月份名称和秒数需要额外空间。
  const width = (/[年月日]|MMM/.test(dateFormat) ? 350 : 300) + (showSeconds ? 40 : 0);
  const options = {
    dateFormat,
    timeFormat: showSeconds ? 'HH:mm:ss' : 'HH:mm',
    fallbackFormat: showSeconds ? 'YYYY-MM-DD' : 'YYYY/MM/DD',
  };

  return (
    <RangePicker
      allowClear
      className="mLeft10"
      $width={width}
      disabledDate={current => current && current.isBefore(moment().subtract(6, 'months'), 'day')}
      format={date => formatProjectDate(date, projectId, options)}
      inputReadOnly
      needConfirm
      placeholder={[_l('开始时间'), _l('结束时间')]}
      showNow={false}
      showTime={{ format: 'HH:mm' }}
      value={isCompleteDateRange(value) ? value : null}
      onChange={range => onChange(isCompleteDateRange(range) ? range : ['', ''])}
    />
  );
}
