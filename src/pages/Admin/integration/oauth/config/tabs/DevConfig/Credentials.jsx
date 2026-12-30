import React, { useState } from 'react';
import cx from 'classnames';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Button, Flex, Modal } from 'ming-ui/antd-components';
import CopyButton from './CopyButton';

const FIELDS = [
  { key: 'clientId', label: 'client_id' },
  { key: 'clientSecret', label: 'client_secret' },
];

const Content = styled(Flex)`
  .credentialLabel {
    width: 106px;
    flex-shrink: 0;
  }
`;

export default function Credentials({ clientId, clientSecret, onRegenerate, saving, regenerating }) {
  const [visible, setVisible] = useState({ clientId: false, clientSecret: false });
  const [modal, contextHolder] = Modal.useModal();
  const values = { clientId, clientSecret };

  // 密钥独立更新，保持抽屉和开发配置草稿，行为与 MDPlatform 一致。
  const regenerate = () => {
    modal.confirm({
      width: 480,
      icon: null,
      title: _l('重新生成密钥'),
      content: _l('重新生成密钥后，之前的密钥将失效，请妥善保管。'),
      okButtonProps: { danger: true },
      onOk: () => onRegenerate(),
    });
  };

  return (
    <Content vertical gap={16}>
      {contextHolder}
      {FIELDS.map(({ key, label }) => (
        <Flex key={key} align="center" gap={8}>
          <span className="credentialLabel">{`${label}：`}</span>
          <span className={cx('ellipsis minWidth0', { flex: visible[key] })}>
            {visible[key] ? values[key] : '*************'}
          </span>
          <Button
            type="text"
            size="small"
            aria-label={visible[key] ? _l('隐藏 %0', label) : _l('查看 %0', label)}
            icon={<Icon icon={visible[key] ? 'visibility_off' : 'eye'} className="Font16 textSecondary" />}
            onClick={() => setVisible(prev => ({ ...prev, [key]: !prev[key] }))}
          />
          <CopyButton value={values[key]} label={label} />
        </Flex>
      ))}
      {onRegenerate && (
        <Button type="link" className="inlineAction" loading={regenerating} disabled={saving} onClick={regenerate}>
          {_l('重新生成')}
        </Button>
      )}
    </Content>
  );
}
