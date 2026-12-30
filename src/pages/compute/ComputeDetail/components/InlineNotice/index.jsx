import React from 'react';
import { Icon } from 'ming-ui';
import { Flex } from 'ming-ui/antd-components';

const tones = {
  info: ['var(--color-primary-transparent)', 'colorPrimary'],
  warning: ['var(--color-warning-bg)', 'textWarning'],
  error: ['var(--color-error-bg)', 'textError'],
};

export default function InlineNotice({ type = 'info', children }) {
  const [backgroundColor, iconClass] = tones[type];
  return (
    <Flex
      align="center"
      gap={8}
      role={type === 'error' ? 'alert' : 'status'}
      className="boderRadAll_3 pAll10"
      style={{ backgroundColor }}
    >
      <Icon icon="info" className={iconClass} aria-hidden="true" />
      {children}
    </Flex>
  );
}
