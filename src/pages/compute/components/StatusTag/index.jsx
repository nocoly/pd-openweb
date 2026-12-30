import React from 'react';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Tooltip } from 'ming-ui/antd-components';

const StatusBadge = styled.span`
  display: inline-block;
  padding: 1px 8px;
  border-radius: 4px;
  font-size: 13px;
  font-weight: 600;
  line-height: 22px;
  white-space: nowrap;
  color: var(--color-text-secondary);
  background-color: var(--color-background-tertiary);

  &[type='button'] {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    border: 0;
    cursor: pointer;
    &:focus-visible {
      outline: 1px solid currentColor;
      outline-offset: -2px;
    }
  }

  &[data-tone='processing'] {
    color: var(--color-primary);
    background-color: var(--color-primary-transparent-light);
  }
  &[data-tone='warning'] {
    color: var(--color-warning);
    background-color: var(--color-warning-bg);
  }
  &[data-tone='success'] {
    color: var(--hap-color-success-text-active, var(--color-success));
    background-color: var(--color-success-bg);
  }
  &[data-tone='error'] {
    color: var(--hap-color-error-text, var(--color-error));
    background-color: var(--color-error-bg);
  }
`;

const StatusTag = ({ tone, children, reason }) => {
  if (!reason) return <StatusBadge data-tone={tone}>{children}</StatusBadge>;

  return (
    <Tooltip title={reason} placement="bottom" trigger={['hover', 'focus', 'click']}>
      <StatusBadge as="button" type="button" data-tone={tone} onClick={event => event.stopPropagation()}>
        {children}
        <Icon icon="error_outline" aria-hidden="true" />
      </StatusBadge>
    </Tooltip>
  );
};

export default StatusTag;
