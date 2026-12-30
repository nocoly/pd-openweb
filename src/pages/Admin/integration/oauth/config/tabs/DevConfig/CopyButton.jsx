import React from 'react';
import copy from 'copy-to-clipboard';
import { Icon } from 'ming-ui';
import { Button } from 'ming-ui/antd-components';

export default function CopyButton({ value, label }) {
  return (
    <Button
      type="text"
      size="small"
      aria-label={_l('复制 %0', label)}
      icon={<Icon icon="content_copy" className="Font16 textSecondary" />}
      onClick={() => {
        if (copy(value)) {
          alert(_l('已复制'));
        } else {
          alert(_l('复制失败'), 2);
        }
      }}
    />
  );
}
