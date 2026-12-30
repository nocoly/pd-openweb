import React from 'react';
import { Button, Flex, Modal } from 'ming-ui/antd-components';

const MODAL_STYLES = {
  container: { height: 560, display: 'flex', flexDirection: 'column' },
  body: { flex: 1, minHeight: 0 },
};
const MESSAGE_STYLE = { flex: 1, paddingBlockStart: 92, overflow: 'auto' };
const BUTTON_STYLE = { minWidth: 88 };

export default function ImportFailure({ message, isTemplate, onPrevious, onCancel }) {
  return (
    <Modal
      open
      width={960}
      styles={MODAL_STYLES}
      title={_l('数据导入 - 导入配置')}
      footer={null}
      mask={{ closable: false }}
      onCancel={onCancel}
    >
      <Flex vertical className="h100" gap={24}>
        <Flex vertical align="center" gap={12} style={MESSAGE_STYLE} role="alert">
          <div className="Font18 colorError WordBreak">{message}</div>
          <div className="Font14 textSecondary">
            {isTemplate ? _l('请返回上一步，按模板格式调整文件后重新上传。') : _l('请返回上一步，检查文件后重新上传。')}
          </div>
        </Flex>
        <Flex justify="end" gap={16}>
          <Button type="primary" style={BUTTON_STYLE} onClick={onPrevious}>
            {_l('上一步')}
          </Button>
          <Button disabled style={BUTTON_STYLE}>
            {_l('导入')}
          </Button>
        </Flex>
      </Flex>
    </Modal>
  );
}
