import React, { Fragment, useEffect } from 'react';
import _ from 'lodash';
import { getAdvanceSetting, handleAdvancedSettingChange } from 'src/utils/domain/control/advancedSetting';
import { DATE_SHOW_TYPES } from 'src/utils/domain/control/setting';
import { getCurrentProject } from 'src/utils/services/project';
import WeekdaySetting from '../components/WeekdaySetting';
import { ShowFormat } from './DateConfig';
import TimeZoneConfig from './TimeZoneConfig';

export default function FormulaDateConfig(props) {
  const { data, onChange, globalSheetInfo = {} } = props;
  const { enumDefault, unit, controlId } = data;
  const { showformat } = getAdvanceSetting(data);
  const projectId = globalSheetInfo.projectId;

  useEffect(() => {
    if (enumDefault !== 2 || !_.includes(['1', '3'], unit) || !controlId?.includes('-') || showformat || !projectId) {
      return;
    }

    const dateFormat = getCurrentProject(projectId).dateFormat || 'YYYY-MM-DD';
    const value = DATE_SHOW_TYPES.find(item => item.format === dateFormat)?.value || dateFormat;
    onChange(handleAdvancedSettingChange(data, { showformat: value }));
  }, [controlId, data, enumDefault, onChange, projectId, showformat, unit]);

  if (enumDefault === 2) {
    return (
      <Fragment>
        {_.includes(['1', '3'], unit) && <ShowFormat {...props} />}
        {unit === '1' && <TimeZoneConfig {...props} />}
      </Fragment>
    );
  }

  return <WeekdaySetting {...props} />;
}
