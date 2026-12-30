import React, { useState } from 'react';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Flex } from 'ming-ui/antd-components';
import useRecordOpenPreference from 'mobile/useRecordOpenPreference';
import { ModalWrap } from './style';

const SettingButton = styled.button`
  width: 100%;
  border: none;
  padding: 16px 0 0;
  background: transparent;
  color: var(--color-text-primary);
  font: inherit;
  text-align: start;
  cursor: pointer;
  &:disabled {
    cursor: default;
  }
`;

const OptionButton = styled(SettingButton)`
  padding: 16px 24px;
  &:disabled {
    opacity: 0.5;
  }
  .recordModeDescription {
    padding-block-start: 6px;
    color: var(--color-text-tertiary);
    font-size: 13px;
    line-height: 20px;
  }
`;

const CloseButton = styled.button`
  border: none;
  padding: 0;
  cursor: pointer;
`;

export default function RecordEditPreference() {
  const { mode, loading, saving, options, retry, save } = useRecordOpenPreference();
  const [open, setOpen] = useState(false);

  const handleChange = async key => {
    if (await save(key)) setOpen(false);
  };

  return (
    <>
      <SettingButton
        type="button"
        disabled={loading || saving}
        aria-busy={loading || saving}
        onClick={() => {
          setOpen(true);
          retry();
        }}
      >
        <Flex align="center" justify="space-between" gap={8}>
          <span className="textTertiary">{_l('打开记录方式')}</span>
          <Flex align="center" gap={8}>
            <span>
              {loading ? _l('加载中...') : options.find(option => option.key === mode)?.text || _l('加载失败')}
            </span>
            <Icon icon="arrow-right-border" className="textTertiary" />
          </Flex>
        </Flex>
      </SettingButton>
      <ModalWrap
        visible={open}
        getContainer={null}
        className="appMoreActionWrap mobileModal minFull topRadius"
        onClose={() => setOpen(false)}
        closeOnMaskClick
      >
        <Flex align="center" justify="space-between" className="header">
          <span className="Font13 textTertiary">{_l('打开记录方式')}</span>
          <CloseButton type="button" className="closeIcon" aria-label={_l('关闭')} onClick={() => setOpen(false)}>
            <Icon icon="close" className="Font17 textTertiary Bold" />
          </CloseButton>
        </Flex>
        {options.map(option => (
          <OptionButton
            type="button"
            key={option.key}
            disabled={loading || saving || mode === null}
            aria-pressed={option.key === mode}
            aria-busy={saving}
            onClick={() => handleChange(option.key)}
          >
            <Flex align="center" justify="space-between" gap={12}>
              <div>
                <div className="Bold Font15">{option.text}</div>
                <div className="recordModeDescription">{option.description}</div>
              </div>
              {option.key === mode && <Icon icon="done" className="colorPrimary Font24" />}
            </Flex>
          </OptionButton>
        ))}
      </ModalWrap>
    </>
  );
}
