import React, { useRef, useState } from 'react';
import { Button, Flex, Input, Modal } from 'ming-ui/antd-components';

const IPV4_REG = /^((2[0-4]\d|25[0-5]|[01]?\d\d?)\.){3}(2[0-4]\d|25[0-5]|[01]?\d\d?)$/;

function IpWhitelistDialog({ value, onConfirm, onCancel }) {
  const [content, setContent] = useState(() => value.join('\n'));
  const inputRef = useRef(null);

  // 弹窗只确认表单草稿；空数组表示不限制来源，外层保存才写入应用。
  const confirm = () => {
    const ipList = content
      .split('\n')
      .map(ip => ip.trim())
      .filter(Boolean);

    if (ipList.some(ip => !IPV4_REG.test(ip))) {
      alert(_l('请输入正确的 IP 地址'), 2);
      return;
    }

    onConfirm(ipList);
  };

  return (
    <Modal
      open
      title={_l('IP 白名单')}
      onOk={confirm}
      onCancel={onCancel}
      okText={_l('确定')}
      cancelText={_l('取消')}
      afterOpenChange={open => {
        if (open) inputRef.current?.focus({ cursor: 'end' });
      }}
    >
      <Input.TextArea
        ref={inputRef}
        aria-label={_l('IP 白名单')}
        placeholder={_l('请填写 IP 地址，一行一个')}
        autoSize={{ minRows: 6, maxRows: 12 }}
        value={content}
        onChange={event => setContent(event.target.value)}
      />
    </Modal>
  );
}

export default function IpWhitelist({ id, value, onChange, disabled, readOnly }) {
  const [visible, setVisible] = useState(false);

  return (
    <Flex id={id} vertical gap={16}>
      <div className="textSecondary Font12">
        {_l('在白名单内的 IP 来源地址才能发起请求，未设置则所有 IP 来源都可发起请求。')}
      </div>
      {value.map((ip, index) => (
        <div key={`${ip}-${index}`}>{ip}</div>
      ))}
      {!readOnly && (
        <Button type="link" className="inlineAction" disabled={disabled} onClick={() => setVisible(true)}>
          {_l('修改')}
        </Button>
      )}
      {!readOnly && visible && (
        <IpWhitelistDialog
          value={value}
          onConfirm={ipList => {
            onChange(ipList);
            setVisible(false);
          }}
          onCancel={() => setVisible(false)}
        />
      )}
    </Flex>
  );
}
