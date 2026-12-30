import React from 'react';
import { Button, Popover } from 'ming-ui/antd-components';

const UsageDates = ({ dates }) =>
  dates?.length ? (
    <Popover trigger="click" title={_l('用量待确认的日期')} content={dates.join('、')}>
      <Button type="link" size="small">
        {_l('%0 天用量待确认', dates.length)}
      </Button>
    </Popover>
  ) : null;

export default UsageDates;
