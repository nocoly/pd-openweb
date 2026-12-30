import React from 'react';
import { bool, func, string } from 'prop-types';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { PopupWrapper } from 'ming-ui/antd-mobile-components';

const RuleItem = styled.button`
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 18px;
  border: 0;
  background: var(--color-background-primary);
  color: var(--color-text-primary);
  font-size: 16px;
  text-align: left;
`;

export default function FilterRule({ visible, nullItemName, onClose, onSelectEmpty, onSelectValue }) {
  return (
    <PopupWrapper
      visible={visible}
      title={_l('筛选规则')}
      headerType="withIcon"
      headerTitleAlign="left"
      onClose={onClose}
    >
      <RuleItem type="button" onClick={onSelectEmpty}>
        <span>{nullItemName || _l('为空')}</span>
        <Icon icon="arrow-right-border" className="textTertiary" />
      </RuleItem>
      <RuleItem type="button" onClick={onSelectValue}>
        <span>{_l('是')}</span>
        <Icon icon="arrow-right-border" className="textTertiary" />
      </RuleItem>
    </PopupWrapper>
  );
}

FilterRule.propTypes = {
  visible: bool,
  nullItemName: string,
  onClose: func,
  onSelectEmpty: func,
  onSelectValue: func,
};
