import React from 'react';
import _ from 'lodash';
import { Checkbox, Input } from 'ming-ui/antd-components';

export default function WorkflowCompletionTip({ advancedSetting, onChange }) {
  const showTip = _.get(advancedSetting, 'opentip') !== '0';

  return (
    <div>
      <Checkbox
        className="checkBox"
        checked={showTip}
        onChange={() => onChange({ ...advancedSetting, opentip: showTip ? '0' : '1' })}
      >
        {_l('流程执行完成后提示')}
      </Checkbox>
      {showTip && (
        <Input
          className="w100 mTop10"
          maxLength={50}
          value={_.get(advancedSetting, 'tiptext')}
          onChange={event => onChange({ ...advancedSetting, tiptext: event.target.value })}
          onBlur={event => {
            const value = _.trim(event.target.value);
            onChange({ ...advancedSetting, tiptext: value || _l('操作完成') });
          }}
        />
      )}
    </div>
  );
}
