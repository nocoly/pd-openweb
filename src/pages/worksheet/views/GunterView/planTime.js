import moment from 'moment';
import { isTimeStyle } from 'src/utils/domain/control/type';
import { dateConvertToUserZone } from 'src/utils/platform/runtime/timeZone';

const parsePlanDate = (value, control) => {
  if (typeof value !== 'string' || !value.trim()) return null;

  const date = moment(value, [moment.ISO_8601, 'YYYY-MM-DD HH:mm:ss', 'YYYY-MM-DD HH:mm'], true);
  if (!date.isValid()) return null;

  return isTimeStyle(control)
    ? moment(dateConvertToUserZone(value)).format('YYYY-MM-DD HH:mm')
    : date.format('YYYY-MM-DD');
};

export const getRecordPlanTime = (row, viewConfig, allowPartial = false) => {
  const { enablePlanTime, planStartControl, planEndControl } = viewConfig;
  if (!enablePlanTime || !planStartControl?.controlId || !planEndControl?.controlId) return null;

  const getValue = control => {
    if (control.controlId === viewConfig.startId && 'originalStartTime' in row) return row.originalStartTime;
    if (control.controlId === viewConfig.endId && 'originalEndTime' in row) return row.originalEndTime;
    return row[control.controlId];
  };

  const startTime = parsePlanDate(getValue(planStartControl), planStartControl);
  const endTime = parsePlanDate(getValue(planEndControl), planEndControl);
  if (allowPartial ? !startTime && !endTime : !startTime || !endTime) return null;
  if (startTime && endTime && moment(endTime).isBefore(startTime)) return null;

  return { startTime, endTime };
};
