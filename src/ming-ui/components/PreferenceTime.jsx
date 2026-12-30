import React, { useEffect, useState } from 'react';
import cx from 'classnames';
import moment from 'moment';
import { emitter } from 'src/utils/platform/browser/dom';
import { dateConvertToUserZone } from 'src/utils/platform/runtime/timeZone';
import { formatProjectDate, formatProjectTimeSpan } from 'src/utils/services/projectDate';

function PreferenceTime(props) {
  const { value, type = 1, className = '', projectId } = props;
  const time = dateConvertToUserZone(value);
  const wholeTime = projectId
    ? formatProjectDate(time, projectId, 'HH:mm:ss')
    : moment(time).format('YYYY-MM-DD HH:mm:ss');
  const [isSimplify, setIsSimplify] = useState((localStorage.getItem('mdTimeFormat') || 'simplify') === 'simplify');

  useEffect(() => {
    const updateStatus = value => setIsSimplify(value);
    emitter.addListener('CHANGE_PREFERENCE_TIME_TYPE', updateStatus);

    return () => {
      emitter.removeListener('CHANGE_PREFERENCE_TIME_TYPE', updateStatus);
    };
  }, []);

  const handleClick = () => {
    const timeFormat = isSimplify ? 'whole' : 'simplify';
    safeLocalStorageSetItem('mdTimeFormat', timeFormat);
    emitter.emit('CHANGE_PREFERENCE_TIME_TYPE', !isSimplify);
  };

  return (
    <span className={cx(className, 'Hand hoverTextTertiary')} title={isSimplify ? wholeTime : ''} onClick={handleClick}>
      {isSimplify
        ? projectId && type === 1
          ? formatProjectTimeSpan(time, projectId)
          : createTimeSpan(time, type)
        : wholeTime}
    </span>
  );
}

export default PreferenceTime;
